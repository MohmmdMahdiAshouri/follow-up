import { z } from "zod";
import { getDb } from "@/db/connection";
import { handleError, newId, ok, paginationMeta, parsePagination, requireClinicPermission } from "@/server/api-helpers";
import { logActivity } from "@/server/audit";
import { canUser } from "@/server/auth";
import { triggerAutomations } from "@/server/automation-engine";
import { mapServiceRecord, mapVisit } from "@/server/mappers";

const recordSchema = z.object({
  serviceId: z.string().min(1),
  providerId: z.string().optional().nullable(),
  status: z.enum(["planned", "in_progress", "completed", "cancelled"]).default("planned"),
  notes: z.string().optional().nullable(),
  customFieldValues: z
    .array(
      z.object({
        fieldId: z.string(),
        key: z.string(),
        label: z.string(),
        type: z.enum(["text", "textarea", "number", "date", "dropdown", "multi_select", "checkbox"]),
        value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
      }),
    )
    .default([]),
});

const createVisitSchema = z.object({
  patientId: z.string().min(1, "انتخاب بیمار الزامی است"),
  relatedAppointmentId: z.string().optional().nullable(),
  visitType: z.enum(["quick", "full"]).default("quick"),
  visitedAt: z.string().optional(),
  chiefComplaint: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
  records: z.array(recordSchema).min(1, "حداقل یک خدمت ثبت کنید"),
});

export async function GET(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("service_records", "view");
    const url = new URL(req.url);
    const { page, pageSize, offset, search } = parsePagination(url.searchParams);
    const db = getDb();
    const where = ["v.clinic_id = ?"];
    const params: (string | number)[] = [clinicId];
    if (search) {
      where.push("(p.full_name LIKE ? OR p.phone LIKE ? OR v.chief_complaint LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const whereSql = where.join(" AND ");
    const total = (db.prepare(`SELECT COUNT(*) as cnt FROM visits v LEFT JOIN patients p ON p.id = v.patient_id WHERE ${whereSql}`).get(...params) as { cnt: number }).cnt;
    const rows = db
      .prepare(
        `SELECT v.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as created_by_name
         FROM visits v
         LEFT JOIN patients p ON p.id = v.patient_id
         LEFT JOIN users u ON u.id = v.created_by_id
         WHERE ${whereSql}
         ORDER BY v.visited_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, pageSize, offset) as Record<string, unknown>[];

    const srStmt = db.prepare(
      `SELECT sr.*, s.name as service_name, u.full_name as provider_name
       FROM service_records sr
       LEFT JOIN services s ON s.id = sr.service_id
       LEFT JOIN users u ON u.id = sr.provider_id
       WHERE sr.visit_id = ? ORDER BY sr.created_at ASC`,
    );

    const items = rows.map((r) => {
      const records = (srStmt.all(String(r.id)) as Record<string, unknown>[]).map(mapServiceRecord);
      return mapVisit(r, records);
    });
    return ok(items, paginationMeta(total, page, pageSize));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("service_records", "create", { writable: true });
    const body = createVisitSchema.parse(await req.json());
    const db = getDb();
    const canApproveClinical = canUser(user, "service_records", "approve");
    const now = new Date().toISOString();
    const visitedAt = body.visitedAt || now;
    const visitId = newId("vis");

    // Spec rule: Receptionist cannot clinically approve service completion by default.
    const normalizedRecords = body.records.map((r) => ({
      ...r,
      status: r.status === "completed" && !canApproveClinical ? "in_progress" : r.status,
      isApproved: r.status === "completed" && canApproveClinical,
    }));

    const visitStatus = normalizedRecords.every((r) => r.status === "completed") ? "completed" : "open";

    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(`
        INSERT INTO visits (id, clinic_id, patient_id, related_appointment_id, visit_type, visited_at, chief_complaint, summary, status, data_source, created_by_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        visitId, clinicId, body.patientId, body.relatedAppointmentId || null, body.visitType,
        visitedAt, body.chiefComplaint || null, body.summary || null, visitStatus,
        body.visitType === "quick" ? "quick_visit" : "manual", user.id, now, now,
      );

      for (const r of normalizedRecords) {
        const srId = newId("sr");
        db.prepare(`
          INSERT INTO service_records (id, clinic_id, visit_id, patient_id, service_id, provider_id, related_appointment_id, performed_at, status, custom_field_values_json, notes, is_clinical_approved, data_source, created_by_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          srId, clinicId, visitId, body.patientId, r.serviceId, r.providerId || null,
          body.relatedAppointmentId || null, visitedAt, r.status, JSON.stringify(r.customFieldValues),
          r.notes || null, r.isApproved ? 1 : 0, body.visitType === "quick" ? "quick_visit" : "manual",
          user.id, now, now,
        );

        // Update patient's last_visit_at
        db.prepare("UPDATE patients SET last_visit_at = ?, updated_at = ? WHERE id = ? AND clinic_id = ?").run(
          visitedAt,
          now,
          body.patientId,
          clinicId,
        );

        // Spec rule: Only a valid Completed Service Record triggers Service Completed automation!
        if (r.status === "completed") {
          const srv = db.prepare("SELECT name FROM services WHERE id = ?").get(r.serviceId) as { name: string } | undefined;
          triggerAutomations({
            clinicId,
            trigger: "service_completed",
            entityType: "service_record",
            entityId: srId,
            patientId: body.patientId,
            facts: { service_id: r.serviceId, service_name: srv?.name ?? "" },
          });
        }
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    logActivity({
      clinicId,
      entityType: "visit",
      entityId: visitId,
      patientId: body.patientId,
      eventType: "visit_recorded",
      title: body.visitType === "quick" ? "ثبت سریع ویزیت" : "ثبت کامل ویزیت",
      description: `${normalizedRecords.length} خدمت در این ویزیت ثبت شد.`,
      actorId: user.id,
      actorName: user.fullName,
    });

    const vRow = db
      .prepare("SELECT v.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as created_by_name FROM visits v LEFT JOIN patients p ON p.id = v.patient_id LEFT JOIN users u ON u.id = v.created_by_id WHERE v.id = ?")
      .get(visitId) as Record<string, unknown>;
    const srRows = db
      .prepare("SELECT sr.*, s.name as service_name, u.full_name as provider_name FROM service_records sr LEFT JOIN services s ON s.id = sr.service_id LEFT JOIN users u ON u.id = sr.provider_id WHERE sr.visit_id = ?")
      .all(visitId) as Record<string, unknown>[];

    return ok(
      {
        visit: mapVisit(vRow, srRows.map(mapServiceRecord)),
        approvalNotice: !canApproveClinical && body.records.some((r) => r.status === "completed")
          ? "با توجه به نقش شما، خدمت به‌عنوان «در حال انجام» ثبت شد و نیازمند تایید بالینی پزشک است."
          : null,
      },
      undefined,
      201,
    );
  } catch (err) {
    return handleError(err);
  }
}
