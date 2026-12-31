import { z } from "zod";
import { getDb } from "@/db/connection";
import { normalizeIranPhone } from "@/lib/utils";
import { handleError, newId, ok, paginationMeta, parsePagination, requireClinicPermission } from "@/server/api-helpers";
import { logActivity, logAudit } from "@/server/audit";
import { triggerAutomations } from "@/server/automation-engine";
import { mapPatient } from "@/server/mappers";

const createPatientSchema = z.object({
  fullName: z.string().min(2, "نام بیمار الزامی است"),
  phone: z.string().min(10, "شماره موبایل معتبر وارد کنید"),
  nationalCode: z.string().optional().nullable(),
  birthDate: z.string().optional().nullable(),
  gender: z.enum(["female", "male", "other"]).optional().nullable(),
  email: z.string().email("ایمیل معتبر نیست").optional().or(z.literal("")).nullable(),
  address: z.string().optional().nullable(),
  status: z.enum(["lead", "active", "follow_up_required", "inactive", "archived"]).default("lead"),
  leadSource: z.string().default("مراجعه حضوری"),
  assignedStaffId: z.string().optional().nullable(),
  tags: z.array(z.string()).default([]),
  internalNotes: z.string().optional().nullable(),
  dataSource: z.enum(["manual", "quick_visit", "excel_import", "csv_import"]).default("manual"),
});

export async function GET(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "view");
    const url = new URL(req.url);
    const { page, pageSize, offset, search, sortBy, sortDir } = parsePagination(url.searchParams);
    const status = url.searchParams.get("status") ?? "";
    const staffId = url.searchParams.get("assignedStaffId") ?? "";
    const serviceId = url.searchParams.get("serviceId") ?? "";
    const includeArchived = url.searchParams.get("includeArchived") === "true";

    const params: (string | number)[] = [clinicId];
    const where: string[] = ["p.clinic_id = ?"];

    if (search) {
      where.push("(p.full_name LIKE ? OR p.phone LIKE ?)");
      params.push(`%${search}%`, `%${normalizeIranPhone(search) || search}%`);
    }
    if (status && status !== "all") {
      where.push("p.status = ?");
      params.push(status);
    } else if (!includeArchived) {
      where.push("p.status != 'archived'");
    }
    if (staffId && staffId !== "all") {
      where.push("p.assigned_staff_id = ?");
      params.push(staffId);
    }
    if (serviceId && serviceId !== "all") {
      where.push("p.id IN (SELECT patient_id FROM service_records WHERE clinic_id = ? AND service_id = ?)");
      params.push(clinicId, serviceId);
    }
    if (user.roleKey === "doctor") {
      where.push("(p.assigned_staff_id = ? OR p.id IN (SELECT patient_id FROM appointments WHERE specialist_id = ?))");
      params.push(user.id, user.id);
    }

    const whereSql = where.join(" AND ");
    const sortMap: Record<string, string> = {
      fullName: "p.full_name",
      lastVisitAt: "p.last_visit_at",
      nextFollowUpAt: "p.next_follow_up_at",
      status: "p.status",
      createdAt: "p.created_at",
    };
    const orderCol = sortMap[sortBy] ?? "p.created_at";
    const orderDir = sortDir === "asc" ? "ASC" : "DESC";

    const db = getDb();
    const total = (db.prepare(`SELECT COUNT(*) as cnt FROM patients p WHERE ${whereSql}`).get(...params) as { cnt: number }).cnt;
    const rows = db
      .prepare(
        `SELECT p.*, u.full_name as assigned_staff_name
         FROM patients p
         LEFT JOIN users u ON u.id = p.assigned_staff_id
         WHERE ${whereSql}
         ORDER BY ${orderCol} ${orderDir}
         LIMIT ? OFFSET ?`,
      )
      .all(...params, pageSize, offset) as Record<string, unknown>[];

    return ok(rows.map(mapPatient), paginationMeta(total, page, pageSize));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "create", { writable: true });
    const body = createPatientSchema.parse(await req.json());
    const phone = normalizeIranPhone(body.phone);
    if (phone.length < 10) {
      return handleError(new Error("شماره موبایل معتبر نیست"));
    }

    const db = getDb();
    const dup = db
      .prepare("SELECT id, full_name, phone, status FROM patients WHERE clinic_id = ? AND phone = ? LIMIT 1")
      .get(clinicId, phone) as Record<string, unknown> | undefined;

    const now = new Date().toISOString();
    const id = newId("pat");
    db.prepare(`
      INSERT INTO patients (id, clinic_id, full_name, phone, national_code, birth_date, gender, email, address, status, lead_source, assigned_staff_id, tags_json, internal_notes, data_source, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, clinicId, body.fullName, phone, body.nationalCode ?? null, body.birthDate ?? null,
      body.gender ?? null, body.email || null, body.address ?? null, body.status, body.leadSource,
      body.assignedStaffId || null, JSON.stringify(body.tags), body.internalNotes ?? null,
      body.dataSource, user.id, now, now,
    );

    logActivity({
      clinicId,
      entityType: "patient",
      entityId: id,
      patientId: id,
      eventType: "patient_created",
      title: "ثبت پرونده بیمار جدید",
      description: `پرونده ${body.fullName} (${phone}) با منبع «${body.leadSource}» ثبت شد.`,
      actorId: user.id,
      actorName: user.fullName,
    });

    logAudit({
      clinicId,
      user,
      action: "patient.create",
      category: "patients",
      entityType: "patient",
      entityId: id,
      summary: `ثبت بیمار جدید: ${body.fullName}`,
    });

    const automationsTriggered = triggerAutomations({
      clinicId,
      trigger: "patient_created",
      entityType: "patient",
      entityId: id,
      patientId: id,
      facts: { patient_status: body.status, patient_tags: body.tags, assigned_staff_id: body.assignedStaffId ?? "" },
    });

    const row = db
      .prepare("SELECT p.*, u.full_name as assigned_staff_name FROM patients p LEFT JOIN users u ON u.id = p.assigned_staff_id WHERE p.id = ?")
      .get(id) as Record<string, unknown>;

    return ok(
      { patient: mapPatient(row), duplicateWarning: dup ?? null, automationsTriggered },
      undefined,
      201,
    );
  } catch (err) {
    return handleError(err);
  }
}
