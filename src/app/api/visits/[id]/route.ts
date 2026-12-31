import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { triggerAutomations } from "@/server/automation-engine";
import { mapServiceRecord, mapVisit } from "@/server/mappers";

const patchRecordSchema = z.object({
  recordId: z.string(),
  status: z.enum(["planned", "in_progress", "completed", "cancelled"]),
  notes: z.string().optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("service_records", "view");
    const { id } = await context.params;
    const db = getDb();
    const row = db
      .prepare("SELECT v.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as created_by_name FROM visits v LEFT JOIN patients p ON p.id = v.patient_id LEFT JOIN users u ON u.id = v.created_by_id WHERE v.id = ? AND v.clinic_id = ?")
      .get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "ویزیت یافت نشد.", 404);

    const records = (
      db.prepare("SELECT sr.*, s.name as service_name, u.full_name as provider_name FROM service_records sr LEFT JOIN services s ON s.id = sr.service_id LEFT JOIN users u ON u.id = sr.provider_id WHERE sr.visit_id = ? ORDER BY sr.created_at ASC").all(id) as Record<string, unknown>[]
    ).map(mapServiceRecord);

    return ok({ visit: mapVisit(row, records) });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("service_records", "approve", { writable: true });
    const { id } = await context.params;
    const body = patchRecordSchema.parse(await req.json());
    const db = getDb();

    const rec = db
      .prepare("SELECT sr.*, s.name as service_name FROM service_records sr LEFT JOIN services s ON s.id = sr.service_id WHERE sr.id = ? AND sr.visit_id = ? AND sr.clinic_id = ?")
      .get(body.recordId, id, clinicId) as Record<string, unknown> | undefined;
    if (!rec) return fail("NOT_FOUND", "رکورد خدمت یافت نشد.", 404);

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE service_records
      SET status = ?, is_clinical_approved = ?, notes = COALESCE(?, notes), updated_at = ?
      WHERE id = ? AND clinic_id = ?
    `).run(body.status, body.status === "completed" ? 1 : 0, body.notes ?? null, now, body.recordId, clinicId);

    const openCnt = (db.prepare("SELECT COUNT(*) as cnt FROM service_records WHERE visit_id = ? AND status IN ('planned','in_progress')").get(id) as { cnt: number }).cnt;
    db.prepare("UPDATE visits SET status = ?, updated_at = ? WHERE id = ?").run(openCnt === 0 ? "completed" : "open", now, id);

    if (body.status === "completed") {
      logAudit({
        clinicId,
        user,
        action: "service_record.approve",
        category: "service_records",
        entityType: "service_record",
        entityId: body.recordId,
        summary: `تایید بالینی تکمیل خدمت «${rec.service_name ?? ""}»`,
        severity: "sensitive",
      });
      triggerAutomations({
        clinicId,
        trigger: "service_completed",
        entityType: "service_record",
        entityId: body.recordId,
        patientId: String(rec.patient_id),
        facts: { service_id: String(rec.service_id), service_name: String(rec.service_name ?? "") },
      });
    }

    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
