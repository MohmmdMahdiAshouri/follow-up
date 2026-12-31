import { z } from "zod";
import { getDb } from "@/db/connection";
import { minutesToTime, timeToMinutes } from "@/lib/utils";
import { handleError, newId, ok, paginationMeta, parsePagination, requireClinicPermission } from "@/server/api-helpers";
import { logActivity } from "@/server/audit";
import { triggerAutomations } from "@/server/automation-engine";
import { mapAppointment } from "@/server/mappers";

const createAptSchema = z.object({
  patientId: z.string().min(1, "انتخاب بیمار الزامی است"),
  serviceIds: z.array(z.string()).min(1, "حداقل یک خدمت انتخاب کنید"),
  specialistId: z.string().optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ نامعتبر است"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "ساعت شروع نامعتبر است"),
  durationMinutes: z.number().int().min(10).max(480).default(30),
  room: z.string().optional().nullable(),
  status: z.enum(["scheduled", "confirmed"]).default("scheduled"),
  notes: z.string().optional().nullable(),
});

function detectConflicts(clinicId: string, date: string, startTime: string, endTime: string, specialistId: string | null, room: string | null, excludeId?: string) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, start_time, end_time, specialist_id, room, p.full_name as patient_name
       FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id
       WHERE a.clinic_id = ? AND a.date = ? AND a.status IN ('scheduled','confirmed') AND a.id != ?`,
    )
    .all(clinicId, date, excludeId ?? "") as Array<Record<string, unknown>>;

  const s = timeToMinutes(startTime);
  const e = timeToMinutes(endTime);
  const conflicts: string[] = [];

  for (const r of rows) {
    const rs = timeToMinutes(String(r.start_time));
    const re = timeToMinutes(String(r.end_time));
    if (s < re && rs < e) {
      if (specialistId && String(r.specialist_id ?? "") === specialistId) {
        conflicts.push(`تداخل زمانی پزشک با نوبت ${r.patient_name ?? ""} (${r.start_time}-${r.end_time})`);
      }
      if (room && String(r.room ?? "") === room) {
        conflicts.push(`تداخل اتاق «${room}» با نوبت ${r.patient_name ?? ""} (${r.start_time}-${r.end_time})`);
      }
    }
  }
  return conflicts;
}

export async function GET(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("appointments", "view");
    const url = new URL(req.url);
    const { page, pageSize, offset, search } = parsePagination(url.searchParams);
    const status = url.searchParams.get("status") ?? "";
    const date = url.searchParams.get("date") ?? "";
    const fromDate = url.searchParams.get("fromDate") ?? "";
    const toDate = url.searchParams.get("toDate") ?? "";
    const specialistId = url.searchParams.get("specialistId") ?? "";

    const where: string[] = ["a.clinic_id = ?"];
    const params: (string | number)[] = [clinicId];
    if (search) {
      where.push("(p.full_name LIKE ? OR p.phone LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }
    if (status && status !== "all") { where.push("a.status = ?"); params.push(status); }
    if (date) { where.push("a.date = ?"); params.push(date); }
    if (fromDate) { where.push("a.date >= ?"); params.push(fromDate); }
    if (toDate) { where.push("a.date <= ?"); params.push(toDate); }
    if (specialistId && specialistId !== "all") { where.push("a.specialist_id = ?"); params.push(specialistId); }
    if (user.roleKey === "doctor") { where.push("a.specialist_id = ?"); params.push(user.id); }

    const db = getDb();
    const whereSql = where.join(" AND ");
    const total = (db.prepare(`SELECT COUNT(*) as cnt FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id WHERE ${whereSql}`).get(...params) as { cnt: number }).cnt;
    const rows = db
      .prepare(
        `SELECT a.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as specialist_name
         FROM appointments a
         LEFT JOIN patients p ON p.id = a.patient_id
         LEFT JOIN users u ON u.id = a.specialist_id
         WHERE ${whereSql}
         ORDER BY a.date DESC, a.start_time ASC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, pageSize, offset) as Record<string, unknown>[];

    const srvRows = db.prepare("SELECT id, name FROM services WHERE clinic_id = ?").all(clinicId) as Array<{ id: string; name: string }>;
    const srvMap = new Map(srvRows.map((s) => [s.id, s.name]));

    const items = rows.map((r) => {
      const apt = mapAppointment(r);
      apt.serviceNames = apt.serviceIds.map((id) => srvMap.get(id) ?? id);
      apt.hasConflict =
        apt.status === "scheduled" || apt.status === "confirmed"
          ? detectConflicts(clinicId, apt.date, apt.startTime, apt.endTime, apt.specialistId ?? null, apt.room ?? null, apt.id).length > 0
          : false;
      return apt;
    });

    return ok(items, paginationMeta(total, page, pageSize));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("appointments", "create", { writable: true });
    const body = createAptSchema.parse(await req.json());
    const endTime = minutesToTime(timeToMinutes(body.startTime) + body.durationMinutes);
    const conflicts = detectConflicts(clinicId, body.date, body.startTime, endTime, body.specialistId ?? null, body.room ?? null);

    const db = getDb();
    const now = new Date().toISOString();
    const id = newId("apt");
    db.prepare(`
      INSERT INTO appointments (id, clinic_id, patient_id, service_ids_json, specialist_id, date, start_time, end_time, duration_minutes, room, status, notes, data_source, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)
    `).run(
      id, clinicId, body.patientId, JSON.stringify(body.serviceIds), body.specialistId || null,
      body.date, body.startTime, endTime, body.durationMinutes, body.room || null,
      body.status, body.notes || null, user.id, now, now,
    );

    logActivity({
      clinicId,
      entityType: "appointment",
      entityId: id,
      patientId: body.patientId,
      eventType: "appointment_booked",
      title: "ثبت نوبت جدید",
      description: `نوبت تاریخ ${body.date} ساعت ${body.startTime} ثبت شد.`,
      actorId: user.id,
      actorName: user.fullName,
    });

    const firstSrv = db.prepare("SELECT name FROM services WHERE id = ?").get(body.serviceIds[0]) as { name: string } | undefined;
    triggerAutomations({
      clinicId,
      trigger: "appointment_booked",
      entityType: "appointment",
      entityId: id,
      patientId: body.patientId,
      facts: {
        appointment_status: body.status,
        service_id: body.serviceIds[0],
        service_name: firstSrv?.name ?? "",
        appointment_date: body.date,
        appointment_time: body.startTime,
      },
    });

    const row = db
      .prepare("SELECT a.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as specialist_name FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id LEFT JOIN users u ON u.id = a.specialist_id WHERE a.id = ?")
      .get(id) as Record<string, unknown>;

    return ok({ appointment: mapAppointment(row), conflicts }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
