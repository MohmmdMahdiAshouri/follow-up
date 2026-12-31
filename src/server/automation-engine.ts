import { getDb, safeJsonParse } from "@/db/connection";
import { renderTemplatePreview } from "@/lib/utils";
import { newId } from "@/server/api-helpers";
import { logActivity, pushNotification } from "@/server/audit";
import type {
  AutomationAction,
  AutomationCondition,
  AutomationConditionGroup,
  AutomationExecutionActionResult,
  AutomationTrigger,
} from "@/types/domain";

interface TriggerContext {
  clinicId: string;
  trigger: AutomationTrigger;
  entityType: string;
  entityId: string;
  patientId?: string | null;
  facts: Record<string, string | number | string[] | null | undefined>;
}

function evaluateCondition(cond: AutomationCondition, facts: TriggerContext["facts"]): boolean {
  const raw = facts[cond.field];
  const val = Array.isArray(raw) ? raw.join(",") : String(raw ?? "");
  const expected = String(cond.value ?? "");

  switch (cond.operator) {
    case "equals":
      return val.toLowerCase() === expected.toLowerCase();
    case "not_equals":
      return val.toLowerCase() !== expected.toLowerCase();
    case "greater_than":
      return Number(raw ?? 0) > Number(expected);
    case "less_than":
      return Number(raw ?? 0) < Number(expected);
    case "contains":
      return val.toLowerCase().includes(expected.toLowerCase());
    case "is_empty":
      return val.trim() === "";
    case "is_not_empty":
      return val.trim() !== "";
    default:
      return false;
  }
}

function evaluateGroup(group: AutomationConditionGroup, facts: TriggerContext["facts"]): boolean {
  if (!group.conditions || group.conditions.length === 0) return true;
  if (group.logic === "OR") return group.conditions.some((c) => evaluateCondition(c, facts));
  return group.conditions.every((c) => evaluateCondition(c, facts));
}

export function triggerAutomations(ctx: TriggerContext): number {
  const db = getDb();
  const rules = db
    .prepare(
      `SELECT * FROM automation_rules WHERE clinic_id = ? AND trigger_event = ? AND status = 'active'`,
    )
    .all(ctx.clinicId, ctx.trigger) as Array<Record<string, unknown>>;

  if (rules.length === 0) return 0;

  const clinicRow = db.prepare("SELECT name, phone FROM clinics WHERE id = ?").get(ctx.clinicId) as
    | { name: string; phone: string }
    | undefined;
  const patientRow = ctx.patientId
    ? (db.prepare("SELECT * FROM patients WHERE id = ? AND clinic_id = ?").get(ctx.patientId, ctx.clinicId) as
        | Record<string, unknown>
        | undefined)
    : undefined;

  const enrichedFacts: TriggerContext["facts"] = {
    ...ctx.facts,
    patient_status: patientRow ? String(patientRow.status) : ctx.facts.patient_status,
    assigned_staff_id: patientRow ? String(patientRow.assigned_staff_id ?? "") : ctx.facts.assigned_staff_id,
    patient_tags: patientRow ? safeJsonParse<string[]>(String(patientRow.tags_json ?? "[]"), []) : ctx.facts.patient_tags,
  };

  let executed = 0;

  for (const rule of rules) {
    const ruleId = String(rule.id);
    const ruleName = String(rule.name);
    const idempotencyKey = `${ruleId}:${ctx.trigger}:${ctx.entityId}`;

    // Deduplicate executions
    const dup = db
      .prepare("SELECT id FROM automation_executions WHERE idempotency_key = ?")
      .get(idempotencyKey);
    if (dup) continue;

    const conditionGroup = safeJsonParse<AutomationConditionGroup>(String(rule.condition_group_json), {
      logic: "AND",
      conditions: [],
    });
    if (!evaluateGroup(conditionGroup, enrichedFacts)) continue;

    const actions = safeJsonParse<AutomationAction[]>(String(rule.actions_json), []).sort(
      (a, b) => a.order - b.order,
    );
    const actionResults: AutomationExecutionActionResult[] = [];
    let hasFailure = false;
    let firstFailureReason: string | null = null;
    const nowIso = new Date().toISOString();

    for (const action of actions) {
      const actionTime = new Date().toISOString();
      try {
        if (action.type === "create_follow_up" && ctx.patientId) {
          const due = new Date(Date.now() + (action.delayMinutes || 60) * 60 * 1000).toISOString();
          const fuId = newId("fu");
          db.prepare(`
            INSERT INTO follow_ups (id, clinic_id, patient_id, title, description, category, due_date, assigned_to_id, priority, status, source, automation_rule_id, related_service_id, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'automation', ?, ?, ?, ?)
          `).run(
            fuId,
            ctx.clinicId,
            ctx.patientId,
            action.title || `پیگیری خودکار: ${ruleName}`,
            action.message || `ایجادشده توسط قانون اتوماسیون «${ruleName}»`,
            action.followUpCategory || "post_service_follow_up",
            due,
            action.assigneeId || (patientRow?.assigned_staff_id ? String(patientRow.assigned_staff_id) : null),
            action.priority || "medium",
            ruleId,
            enrichedFacts.service_id ? String(enrichedFacts.service_id) : null,
            actionTime,
            actionTime,
          );
          db.prepare("UPDATE patients SET next_follow_up_at = ?, updated_at = ? WHERE id = ?").run(
            due,
            actionTime,
            ctx.patientId,
          );
          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "success",
            detail: `وظیفه پیگیری ساخته شد (${fuId}).`,
            executedAt: actionTime,
          });
        } else if (action.type === "send_sms" && ctx.patientId) {
          const tpl = action.targetTemplateId
            ? (db
                .prepare("SELECT * FROM message_templates WHERE id = ? AND clinic_id = ?")
                .get(action.targetTemplateId, ctx.clinicId) as Record<string, unknown> | undefined)
            : undefined;
          const body = tpl
            ? renderTemplatePreview(String(tpl.body), {
                patient_name: patientRow ? String(patientRow.full_name) : "بیمار گرامی",
                clinic_name: clinicRow?.name ?? "کلینیک",
                clinic_phone: clinicRow?.phone ?? "",
                service_name: String(enrichedFacts.service_name ?? "خدمات کلینیک"),
                doctor_name: String(enrichedFacts.doctor_name ?? "پزشک معالج"),
                appointment_date: String(enrichedFacts.appointment_date ?? ""),
                appointment_time: String(enrichedFacts.appointment_time ?? ""),
              })
            : action.message || "پیام خودکار کلینیک‌فلو";

          db.prepare(`
            INSERT INTO communications (id, clinic_id, patient_id, channel, direction, content, delivery_status, template_id, provider_name, created_at)
            VALUES (?, ?, ?, 'sms', 'outbound', ?, 'queued', ?, 'Sandbox', ?)
          `).run(newId("comm"), ctx.clinicId, ctx.patientId, body, tpl ? String(tpl.id) : null, actionTime);

          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "success",
            detail: "پیامک شبیه‌سازی‌شده در صف ارسال (Queued) قرار گرفت.",
            executedAt: actionTime,
          });
        } else if (action.type === "add_patient_tag" && ctx.patientId && action.tag) {
          const existingTags = safeJsonParse<string[]>(String(patientRow?.tags_json ?? "[]"), []);
          if (!existingTags.includes(action.tag)) {
            existingTags.push(action.tag);
            db.prepare("UPDATE patients SET tags_json = ?, updated_at = ? WHERE id = ?").run(
              JSON.stringify(existingTags),
              actionTime,
              ctx.patientId,
            );
          }
          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "success",
            detail: `برچسب «${action.tag}» به پرونده افزوده شد.`,
            executedAt: actionTime,
          });
        } else if (action.type === "update_patient_status" && ctx.patientId && action.patientStatus) {
          db.prepare("UPDATE patients SET status = ?, updated_at = ? WHERE id = ?").run(
            action.patientStatus,
            actionTime,
            ctx.patientId,
          );
          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "success",
            detail: `وضعیت بیمار به ${action.patientStatus} تغییر یافت.`,
            executedAt: actionTime,
          });
        } else if (action.type === "assign_staff" && ctx.patientId && action.assigneeId) {
          db.prepare("UPDATE patients SET assigned_staff_id = ?, updated_at = ? WHERE id = ?").run(
            action.assigneeId,
            actionTime,
            ctx.patientId,
          );
          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "success",
            detail: "کارشناس مسئول پرونده به‌روزرسانی شد.",
            executedAt: actionTime,
          });
        } else if (action.type === "internal_notification") {
          const targetUserId =
            action.assigneeId ||
            ((db
              .prepare("SELECT id FROM users WHERE clinic_id = ? AND role_key IN ('clinic_owner','clinic_admin') LIMIT 1")
              .get(ctx.clinicId) as { id?: string } | undefined)?.id ?? null);
          if (targetUserId) {
            pushNotification({
              clinicId: ctx.clinicId,
              userId: targetUserId,
              type: "patient_created",
              title: action.title || `اعلان اتوماسیون: ${ruleName}`,
              message: action.message || "یک قانون اتوماسیون اجرا شد.",
              linkUrl: ctx.patientId ? `/app/patients/${ctx.patientId}` : "/app/automation/history",
            });
          }
          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "success",
            detail: "اعلان داخلی ثبت شد.",
            executedAt: actionTime,
          });
        } else {
          actionResults.push({
            actionId: action.id,
            type: action.type,
            status: "skipped",
            detail: "داده کافی برای اجرای اکشن موجود نبود.",
            executedAt: actionTime,
          });
        }
      } catch (err) {
        hasFailure = true;
        firstFailureReason = err instanceof Error ? err.message : "خطای نامشخص";
        actionResults.push({
          actionId: action.id,
          type: action.type,
          status: "failed",
          detail: firstFailureReason,
          executedAt: actionTime,
        });
      }
    }

    const status = hasFailure
      ? actionResults.some((r) => r.status === "success")
        ? "partial_failure"
        : "failed"
      : "completed";

    db.prepare(`
      INSERT INTO automation_executions (id, clinic_id, rule_id, rule_name, patient_id, trigger_event, entity_type, entity_id, idempotency_key, status, action_results_json, failure_reason, retry_count, executed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      newId("exec"),
      ctx.clinicId,
      ruleId,
      ruleName,
      ctx.patientId ?? null,
      ctx.trigger,
      ctx.entityType,
      ctx.entityId,
      idempotencyKey,
      status,
      JSON.stringify(actionResults),
      firstFailureReason,
      nowIso,
    );

    db.prepare(`
      UPDATE automation_rules
      SET execution_count = execution_count + 1,
          failure_count = failure_count + ?,
          last_run_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(hasFailure ? 1 : 0, nowIso, nowIso, ruleId);

    if (ctx.patientId) {
      logActivity({
        clinicId: ctx.clinicId,
        entityType: "automation",
        entityId: ruleId,
        patientId: ctx.patientId,
        eventType: "automation_executed",
        title: `اجرای قانون «${ruleName}»`,
        description: `${actionResults.length} اقدام در زنجیره اجرا پردازش شد.`,
        actorName: "موتور اتوماسیون",
      });
    }
    executed++;
  }
  return executed;
}
