import { z } from "zod";
import { getDb } from "@/db/connection";
import { extractTemplateVariables, renderTemplatePreview } from "@/lib/utils";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { logActivity } from "@/server/audit";
import { mapCommunication } from "@/server/mappers";
import { TEMPLATE_VARIABLE_KEYS } from "@/mock";

const sendSchema = z.object({
  patientId: z.string().min(1),
  channel: z.enum(["sms", "phone_call", "internal_notification"]),
  direction: z.enum(["outbound", "inbound"]).default("outbound"),
  content: z.string().min(2, "متن پیام یا شرح تماس الزامی است"),
  templateId: z.string().nullable().optional(),
  relatedFollowUpId: z.string().nullable().optional(),
  contactOutcome: z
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
  simulateFailure: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("patients", "view");
    const url = new URL(req.url);
    const channel = url.searchParams.get("channel") ?? "";
    const status = url.searchParams.get("status") ?? "";
    const db = getDb();

    const where = ["c.clinic_id = ?"];
    const params: string[] = [clinicId];
    if (channel && channel !== "all") { where.push("c.channel = ?"); params.push(channel); }
    if (status && status !== "all") { where.push("c.delivery_status = ?"); params.push(status); }

    const rows = db
      .prepare(
        `SELECT c.*, p.full_name as patient_name, u.full_name as employee_name
         FROM communications c
         LEFT JOIN patients p ON p.id = c.patient_id
         LEFT JOIN users u ON u.id = c.employee_id
         WHERE ${where.join(" AND ")}
         ORDER BY c.created_at DESC LIMIT 100`,
      )
      .all(...params) as Record<string, unknown>[];

    return ok(rows.map(mapCommunication));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("follow_ups", "edit", { writable: true });
    const body = sendSchema.parse(await req.json());
    const db = getDb();

    const patient = db.prepare("SELECT full_name FROM patients WHERE id = ? AND clinic_id = ?").get(body.patientId, clinicId) as
      | { full_name: string }
      | undefined;
    if (!patient) return fail("NOT_FOUND", "بیمار یافت نشد.", 404);

    // Validate template variables before simulated SMS send
    if (body.channel === "sms") {
      const vars = extractTemplateVariables(body.content);
      const invalid = vars.filter((v) => !(TEMPLATE_VARIABLE_KEYS as readonly string[]).includes(v));
      if (invalid.length > 0) {
        return fail("INVALID_VARIABLES", `متغیرهای نامعتبر در متن پیام: ${invalid.join(", ")}`, 422);
      }
    }

    const clinic = db.prepare("SELECT name, phone FROM clinics WHERE id = ?").get(clinicId) as { name: string; phone: string };
    const rendered = renderTemplatePreview(body.content, {
      patient_name: patient.full_name,
      clinic_name: clinic.name,
      clinic_phone: clinic.phone,
      appointment_date: "۱۴۰۵/۱۰/۱۲",
      appointment_time: "۱۶:۰۰",
      service_name: "ویزیت",
      doctor_name: "پزشک معالج",
    });

    const id = newId("comm");
    const now = new Date().toISOString();
    const deliveryStatus =
      body.channel === "phone_call"
        ? "logged"
        : body.channel === "internal_notification"
          ? "read"
          : body.simulateFailure
            ? "failed"
            : "sent";

    db.prepare(`
      INSERT INTO communications (id, clinic_id, patient_id, channel, direction, content, delivery_status, contact_outcome, related_follow_up_id, template_id, employee_id, provider_name, failure_reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, clinicId, body.patientId, body.channel, body.direction, rendered,
      deliveryStatus, body.contactOutcome ?? null, body.relatedFollowUpId ?? null,
      body.templateId ?? null, user.id, body.channel === "sms" ? "Sandbox" : null,
      body.simulateFailure ? "خطای شبیه‌سازی‌شده در درگاه پیامک" : null, now,
    );

    logActivity({
      clinicId,
      entityType: "patient",
      entityId: body.patientId,
      patientId: body.patientId,
      eventType: body.channel === "phone_call" ? "call_logged" : "sms_simulated",
      title: body.channel === "phone_call" ? "ثبت تماس تلفنی" : "ارسال شبیه‌سازی‌شده پیامک",
      description: rendered.slice(0, 100),
      actorId: user.id,
      actorName: user.fullName,
    });

    const row = db
      .prepare("SELECT c.*, p.full_name as patient_name, u.full_name as employee_name FROM communications c LEFT JOIN patients p ON p.id = c.patient_id LEFT JOIN users u ON u.id = c.employee_id WHERE c.id = ?")
      .get(id) as Record<string, unknown>;
    return ok({ communication: mapCommunication(row) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
