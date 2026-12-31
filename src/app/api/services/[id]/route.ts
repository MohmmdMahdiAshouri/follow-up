import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapCustomField, mapService } from "@/server/mappers";

const patchSchema = z.object({
  categoryId: z.string().optional(),
  name: z.string().min(2).optional(),
  nameEn: z.string().optional(),
  description: z.string().optional(),
  defaultDurationMinutes: z.number().int().min(5).max(480).optional(),
  defaultPrice: z.number().int().min(0).optional().nullable(),
  assignedSpecialistIds: z.array(z.string()).optional(),
  requiresAppointment: z.boolean().optional(),
  requiresSpecialist: z.boolean().optional(),
  followUpEnabled: z.boolean().optional(),
  defaultFollowUpDays: z.number().int().min(1).max(730).optional().nullable(),
  status: z.enum(["active", "inactive"]).optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("services", "view");
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare("SELECT s.*, c.name as category_name FROM services s LEFT JOIN service_categories c ON c.id = s.category_id WHERE s.id = ? AND s.clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "خدمت یافت نشد.", 404);
    const customFields = (db.prepare("SELECT * FROM service_custom_fields WHERE clinic_id = ? AND service_id = ? ORDER BY sort_order ASC").all(clinicId, id) as Record<string, unknown>[]).map(mapCustomField);
    return ok({ service: mapService(row), customFields });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("services", "manage", { writable: true });
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const existing = db.prepare("SELECT * FROM services WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!existing) return fail("NOT_FOUND", "خدمت یافت نشد.", 404);

    const sets = ["updated_at = ?"];
    const params: (string | number | null)[] = [new Date().toISOString()];
    if (body.categoryId !== undefined) { sets.push("category_id = ?"); params.push(body.categoryId); }
    if (body.name !== undefined) { sets.push("name = ?"); params.push(body.name); }
    if (body.nameEn !== undefined) { sets.push("name_en = ?"); params.push(body.nameEn); }
    if (body.description !== undefined) { sets.push("description = ?"); params.push(body.description); }
    if (body.defaultDurationMinutes !== undefined) { sets.push("default_duration_minutes = ?"); params.push(body.defaultDurationMinutes); }
    if (body.defaultPrice !== undefined) { sets.push("default_price = ?"); params.push(body.defaultPrice); }
    if (body.assignedSpecialistIds !== undefined) { sets.push("assigned_specialist_ids_json = ?"); params.push(JSON.stringify(body.assignedSpecialistIds)); }
    if (body.requiresAppointment !== undefined) { sets.push("requires_appointment = ?"); params.push(body.requiresAppointment ? 1 : 0); }
    if (body.requiresSpecialist !== undefined) { sets.push("requires_specialist = ?"); params.push(body.requiresSpecialist ? 1 : 0); }
    if (body.followUpEnabled !== undefined) { sets.push("follow_up_enabled = ?"); params.push(body.followUpEnabled ? 1 : 0); }
    if (body.defaultFollowUpDays !== undefined) { sets.push("default_follow_up_days = ?"); params.push(body.defaultFollowUpDays); }
    if (body.status !== undefined) { sets.push("status = ?"); params.push(body.status); }

    params.push(id, clinicId);
    db.prepare(`UPDATE services SET ${sets.join(", ")} WHERE id = ? AND clinic_id = ?`).run(...params);
    const updated = db.prepare("SELECT s.*, c.name as category_name FROM services s LEFT JOIN service_categories c ON c.id = s.category_id WHERE s.id = ?").get(id) as Record<string, unknown>;
    return ok({ service: mapService(updated) });
  } catch (err) {
    return handleError(err);
  }
}
