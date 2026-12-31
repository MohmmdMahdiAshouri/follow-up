import { z } from "zod";
import { getDb } from "@/db/connection";
import { handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapAutomationRule } from "@/server/mappers";

const ruleSchema = z.object({
  name: z.string().min(2, "نام قانون الزامی است"),
  description: z.string().default(""),
  trigger: z.enum([
    "patient_created",
    "service_completed",
    "appointment_booked",
    "appointment_cancelled",
    "appointment_no_show",
    "follow_up_completed",
    "patient_inactive",
  ]),
  conditionGroup: z.object({
    logic: z.enum(["AND", "OR"]),
    conditions: z.array(
      z.object({
        id: z.string(),
        field: z.enum([
          "patient_status",
          "service_id",
          "appointment_status",
          "follow_up_status",
          "assigned_staff_id",
          "patient_tags",
          "days_since_last_visit",
        ]),
        operator: z.enum(["equals", "not_equals", "greater_than", "less_than", "contains", "is_empty", "is_not_empty"]),
        value: z.string(),
      }),
    ),
  }),
  delayConfig: z.object({
    unit: z.enum(["immediately", "minutes", "hours", "days", "specific_datetime"]),
    value: z.number().int().min(0).default(0),
    specificDateTime: z.string().nullable().optional(),
    respectWorkingHours: z.boolean().default(true),
  }),
  actions: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(["create_follow_up", "send_sms", "assign_staff", "internal_notification", "add_patient_tag", "update_patient_status"]),
        order: z.number().int(),
        delayMinutes: z.number().int().min(0).default(0),
        targetTemplateId: z.string().nullable().optional(),
        assigneeId: z.string().nullable().optional(),
        title: z.string().nullable().optional(),
        message: z.string().nullable().optional(),
        followUpCategory: z.string().nullable().optional(),
        priority: z.string().nullable().optional(),
        tag: z.string().nullable().optional(),
        patientStatus: z.string().nullable().optional(),
      }),
    )
    .min(1, "حداقل یک اکشن اضافه کنید"),
  status: z.enum(["draft", "active", "paused", "archived"]).default("draft"),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("automation", "view");
    const db = getDb();
    const rows = db.prepare("SELECT * FROM automation_rules WHERE clinic_id = ? ORDER BY updated_at DESC").all(clinicId) as Record<string, unknown>[];
    return ok(rows.map(mapAutomationRule));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("automation", "manage", { writable: true });
    const body = ruleSchema.parse(await req.json());
    const db = getDb();
    const id = newId("rule");
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO automation_rules (id, clinic_id, name, description, trigger_event, condition_group_json, delay_config_json, actions_json, status, execution_count, failure_count, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)
    `).run(
      id, clinicId, body.name, body.description, body.trigger,
      JSON.stringify(body.conditionGroup), JSON.stringify(body.delayConfig), JSON.stringify(body.actions),
      body.status, user.id, now, now,
    );
    const created = db.prepare("SELECT * FROM automation_rules WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ rule: mapAutomationRule(created) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
