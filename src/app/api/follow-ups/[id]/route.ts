import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { logActivity, pushNotification } from "@/server/audit";
import { triggerAutomations } from "@/server/automation-engine";
import { mapActivity, mapFollowUp } from "@/server/mappers";

const patchSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
  outcome: z
    .enum([
      "successfully_contacted",
      "no_answer",
      "callback_requested",
      "appointment_booked",
      "treatment_accepted",
      "not_interested",
      "not_applicable",
    ])
    .nullable()
    .optional(),
  assignedToId: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  dueDate: z.string().optional(),
  internalNotes: z.string().nullable().optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("follow_ups", "view");
    const { id } = await context.params;
    const db = getDb();
    const row = db
      .prepare(
        `SELECT f.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as assigned_to_name, s.name as related_service_name, c.full_name as created_by_name
         FROM follow_ups f
         LEFT JOIN patients p ON p.id = f.patient_id
         LEFT JOIN users u ON u.id = f.assigned_to_id
         LEFT JOIN services s ON s.id = f.related_service_id
         LEFT JOIN users c ON c.id = f.created_by_id
         WHERE f.id = ? AND f.clinic_id = ?`,
      )
      .get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "پیگیری یافت نشد.", 404);

    const activities = (
      db.prepare("SELECT * FROM activities WHERE clinic_id = ? AND entity_type = 'follow_up' AND entity_id = ? ORDER BY created_at DESC").all(clinicId, id) as Record<string, unknown>[]
    ).map(mapActivity);

    return ok({ followUp: mapFollowUp(row), activities });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("follow_ups", "edit", { writable: true });
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const existing = db.prepare("SELECT * FROM follow_ups WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!existing) return fail("NOT_FOUND", "پیگیری یافت نشد.", 404);

    const now = new Date().toISOString();
    const nextStatus = body.status ?? String(existing.status);
    const completedAt = nextStatus === "completed" ? (existing.completed_at ? String(existing.completed_at) : now) : null;

    db.prepare(`
      UPDATE follow_ups
      SET status = ?, outcome = ?, assigned_to_id = ?, priority = ?, due_date = ?, internal_notes = ?, completed_at = ?, updated_at = ?
      WHERE id = ? AND clinic_id = ?
    `).run(
      nextStatus,
      body.outcome !== undefined ? body.outcome : (existing.outcome ? String(existing.outcome) : null),
      body.assignedToId !== undefined ? body.assignedToId : (existing.assigned_to_id ? String(existing.assigned_to_id) : null),
      body.priority ?? String(existing.priority),
      body.dueDate ? (body.dueDate.includes("T") ? body.dueDate : `${body.dueDate}T12:00:00.000Z`) : String(existing.due_date),
      body.internalNotes !== undefined ? body.internalNotes : (existing.internal_notes ? String(existing.internal_notes) : null),
      completedAt,
      now,
      id,
      clinicId,
    );

    if (body.assignedToId && body.assignedToId !== String(existing.assigned_to_id ?? "") && body.assignedToId !== user.id) {
      pushNotification({
        clinicId,
        userId: body.assignedToId,
        type: "follow_up_assigned",
        title: "ارجاع مجدد پیگیری",
        message: String(existing.title),
        linkUrl: `/app/follow-ups/${id}`,
      });
    }

    logActivity({
      clinicId,
      entityType: "follow_up",
      entityId: id,
      patientId: String(existing.patient_id),
      eventType: nextStatus === "completed" ? "follow_up_completed" : "follow_up_updated",
      title: nextStatus === "completed" ? "تکمیل پیگیری" : "به‌روزرسانی پیگیری",
      description: `وضعیت: ${nextStatus}${body.outcome ? ` | نتیجه: ${body.outcome}` : ""}`,
      actorId: user.id,
      actorName: user.fullName,
    });

    if (nextStatus === "completed" && String(existing.status) !== "completed") {
      triggerAutomations({
        clinicId,
        trigger: "follow_up_completed",
        entityType: "follow_up",
        entityId: id,
        patientId: String(existing.patient_id),
        facts: { follow_up_status: "completed" },
      });
    }

    const updated = db
      .prepare("SELECT f.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as assigned_to_name, s.name as related_service_name FROM follow_ups f LEFT JOIN patients p ON p.id = f.patient_id LEFT JOIN users u ON u.id = f.assigned_to_id LEFT JOIN services s ON s.id = f.related_service_id WHERE f.id = ?")
      .get(id) as Record<string, unknown>;
    return ok({ followUp: mapFollowUp(updated) });
  } catch (err) {
    return handleError(err);
  }
}
