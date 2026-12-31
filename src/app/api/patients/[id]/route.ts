import { z } from "zod";
import { getDb } from "@/db/connection";
import { normalizeIranPhone } from "@/lib/utils";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { logActivity, logAudit } from "@/server/audit";
import {
  mapActivity,
  mapAppointment,
  mapCommunication,
  mapFollowUp,
  mapPatient,
  mapServiceRecord,
} from "@/server/mappers";

const updateSchema = z.object({
  fullName: z.string().min(2).optional(),
  phone: z.string().min(10).optional(),
  nationalCode: z.string().optional().nullable(),
  birthDate: z.string().optional().nullable(),
  gender: z.enum(["female", "male", "other"]).optional().nullable(),
  email: z.string().email().optional().or(z.literal("")).nullable(),
  address: z.string().optional().nullable(),
  status: z.enum(["lead", "active", "follow_up_required", "inactive", "archived"]).optional(),
  leadSource: z.string().optional(),
  assignedStaffId: z.string().optional().nullable(),
  tags: z.array(z.string()).optional(),
  internalNotes: z.string().optional().nullable(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("patients", "view");
    const { id } = await context.params;
    const db = getDb();

    const row = db
      .prepare(
        `SELECT p.*, u.full_name as assigned_staff_name
         FROM patients p LEFT JOIN users u ON u.id = p.assigned_staff_id
         WHERE p.id = ? AND p.clinic_id = ?`,
      )
      .get(id, clinicId) as Record<string, unknown> | undefined;

    if (!row) return fail("NOT_FOUND", "بیمار یافت نشد.", 404);

    const appointments = (
      db.prepare(
        `SELECT a.*, u.full_name as specialist_name FROM appointments a LEFT JOIN users u ON u.id = a.specialist_id WHERE a.clinic_id = ? AND a.patient_id = ? ORDER BY a.date DESC, a.start_time DESC`,
      ).all(clinicId, id) as Record<string, unknown>[]
    ).map(mapAppointment);

    const serviceRecords = (
      db.prepare(
        `SELECT sr.*, s.name as service_name, u.full_name as provider_name, c.full_name as created_by_name
         FROM service_records sr
         LEFT JOIN services s ON s.id = sr.service_id
         LEFT JOIN users u ON u.id = sr.provider_id
         LEFT JOIN users c ON c.id = sr.created_by_id
         WHERE sr.clinic_id = ? AND sr.patient_id = ?
         ORDER BY sr.performed_at DESC`,
      ).all(clinicId, id) as Record<string, unknown>[]
    ).map(mapServiceRecord);

    const followUps = (
      db.prepare(
        `SELECT f.*, u.full_name as assigned_to_name, s.name as related_service_name
         FROM follow_ups f
         LEFT JOIN users u ON u.id = f.assigned_to_id
         LEFT JOIN services s ON s.id = f.related_service_id
         WHERE f.clinic_id = ? AND f.patient_id = ?
         ORDER BY f.due_date DESC`,
      ).all(clinicId, id) as Record<string, unknown>[]
    ).map(mapFollowUp);

    const communications = (
      db.prepare(
        `SELECT c.*, u.full_name as employee_name
         FROM communications c LEFT JOIN users u ON u.id = c.employee_id
         WHERE c.clinic_id = ? AND c.patient_id = ?
         ORDER BY c.created_at DESC`,
      ).all(clinicId, id) as Record<string, unknown>[]
    ).map(mapCommunication);

    const notes = db
      .prepare("SELECT id, clinic_id as clinicId, patient_id as patientId, content, is_pinned as isPinned, created_by_id as createdById, created_by_name as createdByName, created_at as createdAt FROM patient_notes WHERE clinic_id = ? AND patient_id = ? ORDER BY is_pinned DESC, created_at DESC")
      .all(clinicId, id) as Array<Record<string, unknown>>;

    const activities = (
      db.prepare("SELECT * FROM activities WHERE clinic_id = ? AND patient_id = ? ORDER BY created_at DESC LIMIT 50").all(clinicId, id) as Record<string, unknown>[]
    ).map(mapActivity);

    return ok({
      patient: mapPatient(row),
      appointments,
      serviceRecords,
      followUps,
      communications,
      notes: notes.map((n) => ({ ...n, isPinned: Number(n.isPinned) === 1 })),
      activities,
    });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "edit", { writable: true });
    const { id } = await context.params;
    const body = updateSchema.parse(await req.json());
    const db = getDb();

    const existing = db.prepare("SELECT * FROM patients WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!existing) return fail("NOT_FOUND", "بیمار یافت نشد.", 404);

    const now = new Date().toISOString();
    const sets: string[] = ["updated_at = ?"];
    const params: (string | number | null)[] = [now];

    if (body.fullName !== undefined) { sets.push("full_name = ?"); params.push(body.fullName); }
    if (body.phone !== undefined) { sets.push("phone = ?"); params.push(normalizeIranPhone(body.phone)); }
    if (body.nationalCode !== undefined) { sets.push("national_code = ?"); params.push(body.nationalCode); }
    if (body.birthDate !== undefined) { sets.push("birth_date = ?"); params.push(body.birthDate); }
    if (body.gender !== undefined) { sets.push("gender = ?"); params.push(body.gender); }
    if (body.email !== undefined) { sets.push("email = ?"); params.push(body.email || null); }
    if (body.address !== undefined) { sets.push("address = ?"); params.push(body.address); }
    if (body.status !== undefined) { sets.push("status = ?"); params.push(body.status); }
    if (body.leadSource !== undefined) { sets.push("lead_source = ?"); params.push(body.leadSource); }
    if (body.assignedStaffId !== undefined) { sets.push("assigned_staff_id = ?"); params.push(body.assignedStaffId || null); }
    if (body.tags !== undefined) { sets.push("tags_json = ?"); params.push(JSON.stringify(body.tags)); }
    if (body.internalNotes !== undefined) { sets.push("internal_notes = ?"); params.push(body.internalNotes); }

    params.push(id, clinicId);
    db.prepare(`UPDATE patients SET ${sets.join(", ")} WHERE id = ? AND clinic_id = ?`).run(...params);

    logActivity({
      clinicId,
      entityType: "patient",
      entityId: id,
      patientId: id,
      eventType: "patient_updated",
      title: "ویرایش اطلاعات پرونده",
      description: "اطلاعات بیمار به‌روزرسانی شد.",
      actorId: user.id,
      actorName: user.fullName,
    });

    const updated = db
      .prepare("SELECT p.*, u.full_name as assigned_staff_name FROM patients p LEFT JOIN users u ON u.id = p.assigned_staff_id WHERE p.id = ?")
      .get(id) as Record<string, unknown>;
    return ok({ patient: mapPatient(updated) });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "delete", { writable: true });
    const { id } = await context.params;
    const db = getDb();
    const res = db.prepare("UPDATE patients SET status = 'archived', updated_at = ? WHERE id = ? AND clinic_id = ?").run(new Date().toISOString(), id, clinicId);
    if (res.changes === 0) return fail("NOT_FOUND", "بیمار یافت نشد.", 404);
    logAudit({
      clinicId,
      user,
      action: "patient.archive",
      category: "patients",
      entityType: "patient",
      entityId: id,
      summary: `بایگانی پرونده بیمار (${id})`,
      severity: "sensitive",
    });
    return ok({ archived: true });
  } catch (err) {
    return handleError(err);
  }
}
