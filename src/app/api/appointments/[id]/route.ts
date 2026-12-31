import { z } from "zod";
import { getDb } from "@/db/connection";
import { minutesToTime, timeToMinutes } from "@/lib/utils";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { logActivity } from "@/server/audit";
import { triggerAutomations } from "@/server/automation-engine";
import { mapActivity, mapAppointment } from "@/server/mappers";

const patchSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  durationMinutes: z.number().int().min(10).max(480).optional(),
  specialistId: z.string().optional().nullable(),
  room: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  status: z.enum(["scheduled", "confirmed", "completed", "cancelled", "no_show"]).optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("appointments", "view");
    const { id } = await context.params;
    const db = getDb();
    const row = db
      .prepare("SELECT a.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as specialist_name FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id LEFT JOIN users u ON u.id = a.specialist_id WHERE a.id = ? AND a.clinic_id = ?")
      .get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "نوبت یافت نشد.", 404);

    const apt = mapAppointment(row);
    const srvRows = db.prepare("SELECT id, name FROM services WHERE clinic_id = ?").all(clinicId) as Array<{ id: string; name: string }>;
    const srvMap = new Map(srvRows.map((s) => [s.id, s.name]));
    apt.serviceNames = apt.serviceIds.map((sid) => srvMap.get(sid) ?? sid);

    const activities = (
      db.prepare("SELECT * FROM activities WHERE clinic_id = ? AND entity_type = 'appointment' AND entity_id = ? ORDER BY created_at DESC").all(clinicId, id) as Record<string, unknown>[]
    ).map(mapActivity);

    return ok({ appointment: apt, activities });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("appointments", "edit", { writable: true });
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const existing = db.prepare("SELECT * FROM appointments WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!existing) return fail("NOT_FOUND", "نوبت یافت نشد.", 404);

    const nextDate = body.date ?? String(existing.date);
    const nextStart = body.startTime ?? String(existing.start_time);
    const nextDur = body.durationMinutes ?? Number(existing.duration_minutes);
    const nextEnd = minutesToTime(timeToMinutes(nextStart) + nextDur);
    const nextStatus = body.status ?? String(existing.status);
    const wasRescheduled =
      (body.date && body.date !== String(existing.date)) ||
      (body.startTime && body.startTime !== String(existing.start_time));

    db.prepare(`
      UPDATE appointments
      SET date = ?, start_time = ?, end_time = ?, duration_minutes = ?, specialist_id = ?, room = ?, notes = ?, status = ?, updated_at = ?
      WHERE id = ? AND clinic_id = ?
    `).run(
      nextDate,
      nextStart,
      nextEnd,
      nextDur,
      body.specialistId !== undefined ? body.specialistId || null : (existing.specialist_id ? String(existing.specialist_id) : null),
      body.room !== undefined ? body.room || null : (existing.room ? String(existing.room) : null),
      body.notes !== undefined ? body.notes || null : (existing.notes ? String(existing.notes) : null),
      nextStatus,
      new Date().toISOString(),
      id,
      clinicId,
    );

    if (wasRescheduled) {
      // Spec requirement: Rescheduled is recorded as an activity event, NOT a permanent status!
      logActivity({
        clinicId,
        entityType: "appointment",
        entityId: id,
        patientId: String(existing.patient_id),
        eventType: "appointment_rescheduled",
        title: "جابه‌جایی زمان نوبت",
        description: `از ${existing.date} (${existing.start_time}) به ${nextDate} (${nextStart}) منتقل شد.`,
        actorId: user.id,
        actorName: user.fullName,
      });
    }

    if (body.status && body.status !== String(existing.status)) {
      logActivity({
        clinicId,
        entityType: "appointment",
        entityId: id,
        patientId: String(existing.patient_id),
        eventType: `appointment_${body.status}`,
        title: `تغییر وضعیت نوبت به ${body.status}`,
        description: `وضعیت نوبت توسط ${user.fullName} تغییر کرد.`,
        actorId: user.id,
        actorName: user.fullName,
      });

      if (body.status === "cancelled") {
        triggerAutomations({
          clinicId,
          trigger: "appointment_cancelled",
          entityType: "appointment",
          entityId: id,
          patientId: String(existing.patient_id),
          facts: { appointment_status: "cancelled" },
        });
      } else if (body.status === "no_show") {
        triggerAutomations({
          clinicId,
          trigger: "appointment_no_show",
          entityType: "appointment",
          entityId: id,
          patientId: String(existing.patient_id),
          facts: { appointment_status: "no_show" },
        });
      }
    }

    const updated = db
      .prepare("SELECT a.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as specialist_name FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id LEFT JOIN users u ON u.id = a.specialist_id WHERE a.id = ?")
      .get(id) as Record<string, unknown>;
    return ok({ appointment: mapAppointment(updated) });
  } catch (err) {
    return handleError(err);
  }
}
