import { z } from "zod";
import { getDb } from "@/db/connection";
import { todayIsoDate } from "@/lib/date";
import { handleError, newId, ok, paginationMeta, parsePagination, requireClinicPermission } from "@/server/api-helpers";
import { logActivity, pushNotification } from "@/server/audit";
import { mapFollowUp } from "@/server/mappers";

const createSchema = z.object({
  patientId: z.string().min(1, "انتخاب بیمار الزامی است"),
  title: z.string().min(2, "عنوان پیگیری الزامی است"),
  description: z.string().default(""),
  category: z.enum([
    "lead_follow_up",
    "appointment_reminder",
    "no_show_recovery",
    "unscheduled_treatment",
    "post_service_follow_up",
    "recall_recare",
    "patient_reactivation",
  ]),
  dueDate: z.string().min(8, "تاریخ سررسید الزامی است"),
  assignedToId: z.string().optional().nullable(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  relatedServiceId: z.string().optional().nullable(),
  relatedAppointmentId: z.string().optional().nullable(),
  internalNotes: z.string().optional().nullable(),
});

export async function GET(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("follow_ups", "view");
    const url = new URL(req.url);
    const { page, pageSize, offset, search } = parsePagination(url.searchParams);
    const view = url.searchParams.get("view") ?? "all"; // all | my | today | overdue
    const status = url.searchParams.get("status") ?? "";
    const category = url.searchParams.get("category") ?? "";
    const assignedToId = url.searchParams.get("assignedToId") ?? "";

    const where: string[] = ["f.clinic_id = ?"];
    const params: (string | number)[] = [clinicId];
    if (search) {
      where.push("(f.title LIKE ? OR p.full_name LIKE ? OR p.phone LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (view === "my") {
      where.push("f.assigned_to_id = ?");
      params.push(user.id);
    } else if (view === "today") {
      where.push("substr(f.due_date, 1, 10) = ?");
      params.push(todayIsoDate());
    } else if (view === "overdue") {
      where.push("f.status IN ('pending','in_progress') AND f.due_date < ?");
      params.push(new Date().toISOString());
    }
    if (status && status !== "all") { where.push("f.status = ?"); params.push(status); }
    if (category && category !== "all") { where.push("f.category = ?"); params.push(category); }
    if (assignedToId && assignedToId !== "all") { where.push("f.assigned_to_id = ?"); params.push(assignedToId); }
    if (user.roleKey === "receptionist" && view === "all") {
      where.push("f.assigned_to_id = ?");
      params.push(user.id);
    }

    const db = getDb();
    const whereSql = where.join(" AND ");
    const total = (db.prepare(`SELECT COUNT(*) as cnt FROM follow_ups f LEFT JOIN patients p ON p.id = f.patient_id WHERE ${whereSql}`).get(...params) as { cnt: number }).cnt;
    const rows = db
      .prepare(
        `SELECT f.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as assigned_to_name, s.name as related_service_name, c.full_name as created_by_name
         FROM follow_ups f
         LEFT JOIN patients p ON p.id = f.patient_id
         LEFT JOIN users u ON u.id = f.assigned_to_id
         LEFT JOIN services s ON s.id = f.related_service_id
         LEFT JOIN users c ON c.id = f.created_by_id
         WHERE ${whereSql}
         ORDER BY f.due_date ASC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, pageSize, offset) as Record<string, unknown>[];

    return ok(rows.map(mapFollowUp), paginationMeta(total, page, pageSize));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("follow_ups", "create", { writable: true });
    const body = createSchema.parse(await req.json());
    const db = getDb();
    const id = newId("fu");
    const now = new Date().toISOString();
    const dueIso = body.dueDate.includes("T") ? body.dueDate : `${body.dueDate}T12:00:00.000Z`;
    const assignee = body.assignedToId || user.id;

    db.prepare(`
      INSERT INTO follow_ups (id, clinic_id, patient_id, title, description, category, due_date, assigned_to_id, priority, status, source, related_service_id, related_appointment_id, internal_notes, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'manual', ?, ?, ?, ?, ?, ?)
    `).run(
      id, clinicId, body.patientId, body.title, body.description, body.category, dueIso,
      assignee, body.priority, body.relatedServiceId || null, body.relatedAppointmentId || null,
      body.internalNotes || null, user.id, now, now,
    );

    db.prepare("UPDATE patients SET next_follow_up_at = ?, updated_at = ? WHERE id = ? AND clinic_id = ?").run(
      dueIso, now, body.patientId, clinicId,
    );

    if (assignee && assignee !== user.id) {
      pushNotification({
        clinicId,
        userId: assignee,
        type: "follow_up_assigned",
        title: "پیگیری جدید ارجاع شد",
        message: body.title,
        linkUrl: `/app/follow-ups/${id}`,
      });
    }

    logActivity({
      clinicId,
      entityType: "follow_up",
      entityId: id,
      patientId: body.patientId,
      eventType: "follow_up_created",
      title: "ثبت وظیفه پیگیری جدید",
      description: body.title,
      actorId: user.id,
      actorName: user.fullName,
    });

    const row = db
      .prepare("SELECT f.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as assigned_to_name, s.name as related_service_name FROM follow_ups f LEFT JOIN patients p ON p.id = f.patient_id LEFT JOIN users u ON u.id = f.assigned_to_id LEFT JOIN services s ON s.id = f.related_service_id WHERE f.id = ?")
      .get(id) as Record<string, unknown>;
    return ok({ followUp: mapFollowUp(row) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
