import { z } from "zod";
import { getDb, safeJsonParse } from "@/db/connection";
import { handleError, ok, requireApiAuth } from "@/server/api-helpers";

const patchSchema = z.object({
  currentStep: z.number().int().min(1).max(11).optional(),
  completeStep: z.number().int().min(1).max(11).optional(),
  skipStep: z.number().int().min(1).max(11).optional(),
  finish: z.boolean().optional(),
  clinicName: z.string().optional(),
  clinicType: z.enum(["dental", "beauty", "medical", "physiotherapy", "other"]).optional(),
  phone: z.string().optional(),
  city: z.string().optional(),
  address: z.string().optional(),
});

export async function GET() {
  try {
    const user = await requireApiAuth();
    if (!user.clinicId) return ok({ state: null, clinic: null });
    const db = getDb();
    const row = db.prepare("SELECT * FROM onboarding_progress WHERE clinic_id = ?").get(user.clinicId) as Record<string, unknown> | undefined;
    return ok({
      clinic: user.clinic,
      state: row
        ? {
            clinicId: String(row.clinic_id),
            currentStep: Number(row.current_step),
            completedSteps: safeJsonParse<number[]>(String(row.completed_steps_json), []),
            skippedSteps: safeJsonParse<number[]>(String(row.skipped_steps_json), []),
            updatedAt: String(row.updated_at),
          }
        : { clinicId: user.clinicId, currentStep: 1, completedSteps: [], skippedSteps: [], updatedAt: new Date().toISOString() },
    });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireApiAuth();
    if (!user.clinicId) return ok({ updated: false });
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const now = new Date().toISOString();

    const row = db.prepare("SELECT * FROM onboarding_progress WHERE clinic_id = ?").get(user.clinicId) as Record<string, unknown> | undefined;
    const completed = new Set<number>(row ? safeJsonParse<number[]>(String(row.completed_steps_json), []) : []);
    const skipped = new Set<number>(row ? safeJsonParse<number[]>(String(row.skipped_steps_json), []) : []);
    let currentStep = row ? Number(row.current_step) : 1;

    if (body.completeStep) completed.add(body.completeStep);
    if (body.skipStep) skipped.add(body.skipStep);
    if (body.currentStep) currentStep = body.currentStep;

    if (body.clinicName || body.clinicType || body.phone || body.city || body.address) {
      db.prepare(`
        UPDATE clinics SET name = COALESCE(?, name), type = COALESCE(?, type), phone = COALESCE(?, phone),
          city = COALESCE(?, city), address = COALESCE(?, address), updated_at = ?
        WHERE id = ?
      `).run(body.clinicName ?? null, body.clinicType ?? null, body.phone ?? null, body.city ?? null, body.address ?? null, now, user.clinicId);
    }

    if (body.finish) {
      currentStep = 11;
      completed.add(11);
      db.prepare("UPDATE clinics SET onboarding_completed = 1, onboarding_step = 11, status = 'active', updated_at = ? WHERE id = ?").run(now, user.clinicId);
    } else {
      db.prepare("UPDATE clinics SET onboarding_step = ?, updated_at = ? WHERE id = ?").run(currentStep, now, user.clinicId);
    }

    db.prepare(`
      INSERT INTO onboarding_progress (clinic_id, current_step, completed_steps_json, skipped_steps_json, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(clinic_id) DO UPDATE SET
        current_step = excluded.current_step,
        completed_steps_json = excluded.completed_steps_json,
        skipped_steps_json = excluded.skipped_steps_json,
        updated_at = excluded.updated_at
    `).run(user.clinicId, currentStep, JSON.stringify([...completed]), JSON.stringify([...skipped]), now);

    return ok({
      currentStep,
      completedSteps: [...completed],
      skippedSteps: [...skipped],
      finished: Boolean(body.finish),
    });
  } catch (err) {
    return handleError(err);
  }
}
