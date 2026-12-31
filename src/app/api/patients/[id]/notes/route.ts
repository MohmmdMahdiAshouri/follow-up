import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { logActivity } from "@/server/audit";

const noteSchema = z.object({
  content: z.string().min(2, "متن یادداشت الزامی است"),
  isPinned: z.boolean().default(false),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "edit", { writable: true });
    const { id: patientId } = await context.params;
    const body = noteSchema.parse(await req.json());
    const db = getDb();
    const exists = db.prepare("SELECT id FROM patients WHERE id = ? AND clinic_id = ?").get(patientId, clinicId);
    if (!exists) return fail("NOT_FOUND", "بیمار یافت نشد.", 404);

    const id = newId("note");
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO patient_notes (id, clinic_id, patient_id, content, is_pinned, created_by_id, created_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, clinicId, patientId, body.content, body.isPinned ? 1 : 0, user.id, user.fullName, now);

    logActivity({
      clinicId,
      entityType: "patient",
      entityId: patientId,
      patientId,
      eventType: "note_added",
      title: "ثبت یادداشت داخلی",
      description: body.content.slice(0, 90),
      actorId: user.id,
      actorName: user.fullName,
    });

    return ok(
      { id, clinicId, patientId, content: body.content, isPinned: body.isPinned, createdById: user.id, createdByName: user.fullName, createdAt: now },
      undefined,
      201,
    );
  } catch (err) {
    return handleError(err);
  }
}
