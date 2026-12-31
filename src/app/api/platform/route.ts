import { z } from "zod";
import { getDb, safeJsonParse } from "@/db/connection";
import { addDaysIso } from "@/lib/date";
import { fail, handleError, ok, requireSuperAdmin } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { mapPayment, mapPlan, mapSubscription } from "@/server/mappers";
import type { PlatformSettings } from "@/types/domain";
import { MOCK_PLATFORM_SETTINGS } from "@/mock";

export async function GET() {
  try {
    await requireSuperAdmin();
    const db = getDb();

    const clinics = db
      .prepare(
        `SELECT c.*, s.status as subscription_status, p.name as plan_name, s.expires_at,
                (SELECT COUNT(*) FROM users u WHERE u.clinic_id = c.id) as user_count,
                (SELECT COUNT(*) FROM patients pt WHERE pt.clinic_id = c.id AND pt.status != 'archived') as patient_count
         FROM clinics c
         LEFT JOIN subscriptions s ON s.clinic_id = c.id
         LEFT JOIN plans p ON p.id = s.plan_id
         ORDER BY c.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const users = db
      .prepare(
        `SELECT u.id, u.email, u.full_name as fullName, u.role_key as roleKey, u.is_active as isActive,
                u.clinic_id as clinicId, c.name as clinicName, u.last_login_at as lastLoginAt, u.created_at as createdAt
         FROM users u LEFT JOIN clinics c ON c.id = u.clinic_id
         ORDER BY u.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const plans = (db.prepare("SELECT * FROM plans ORDER BY monthly_price_toman ASC").all() as Record<string, unknown>[]).map(mapPlan);
    const subscriptions = (
      db.prepare("SELECT s.*, c.name as clinic_name, p.name as plan_name, p.monthly_price_toman FROM subscriptions s JOIN clinics c ON c.id = s.clinic_id JOIN plans p ON p.id = s.plan_id ORDER BY s.updated_at DESC").all() as Record<string, unknown>[]
    ).map(mapSubscription);
    const payments = (
      db.prepare("SELECT py.*, c.name as clinic_name, p.name as plan_name, u.full_name as reviewed_by_name FROM payments py JOIN clinics c ON c.id = py.clinic_id JOIN plans p ON p.id = py.plan_id LEFT JOIN users u ON u.id = py.reviewed_by_id ORDER BY py.created_at DESC").all() as Record<string, unknown>[]
    ).map(mapPayment);

    const pRow = db.prepare("SELECT settings_json FROM platform_settings WHERE id = 'default'").get() as { settings_json: string } | undefined;
    const settings = pRow ? safeJsonParse<PlatformSettings>(pRow.settings_json, MOCK_PLATFORM_SETTINGS) : MOCK_PLATFORM_SETTINGS;

    const mrr = subscriptions
      .filter((s) => s.status === "active")
      .reduce((acc, s) => {
        const plan = plans.find((p) => p.id === s.planId);
        return acc + (plan ? (s.billingPeriod === "yearly" ? Math.round(plan.yearlyPriceToman / 12) : plan.monthlyPriceToman) : 0);
      }, 0);

    return ok({
      metrics: {
        totalClinics: clinics.length,
        activeClinics: clinics.filter((c) => c.status === "active").length,
        totalUsers: users.length,
        mrrSampleToman: mrr,
        expiredSubscriptions: subscriptions.filter((s) => s.status === "expired" || s.status === "grace_period").length,
        pendingManualPayments: payments.filter((p) => p.status === "pending_review").length,
      },
      clinics,
      users: users.map((u) => ({ ...u, isActive: Number(u.isActive) === 1 })),
      plans,
      subscriptions,
      payments,
      settings,
    });
  } catch (err) {
    return handleError(err);
  }
}

const actionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("review_payment"),
    paymentId: z.string(),
    decision: z.enum(["approved", "rejected"]),
    reviewNote: z.string().default(""),
  }),
  z.object({
    kind: z.literal("update_clinic_status"),
    clinicId: z.string(),
    status: z.enum(["active", "suspended", "setup_incomplete"]),
  }),
  z.object({
    kind: z.literal("update_plan"),
    planId: z.string(),
    monthlyPriceToman: z.number().int().min(0).optional(),
    yearlyPriceToman: z.number().int().min(0).optional(),
    trialDays: z.number().int().min(0).max(90).optional(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("update_subscription"),
    subscriptionId: z.string(),
    status: z.enum(["trial", "active", "past_due", "grace_period", "expired", "cancelled", "suspended"]),
    gracePeriodDays: z.number().int().min(0).max(60).optional(),
  }),
  z.object({
    kind: z.literal("update_settings"),
    settings: z.record(z.string(), z.unknown()),
  }),
]);

export async function PATCH(req: Request) {
  try {
    const admin = await requireSuperAdmin();
    const body = actionSchema.parse(await req.json());
    const db = getDb();
    const now = new Date().toISOString();

    if (body.kind === "review_payment") {
      const pay = db.prepare("SELECT * FROM payments WHERE id = ?").get(body.paymentId) as Record<string, unknown> | undefined;
      if (!pay) return fail("NOT_FOUND", "پرداخت یافت نشد.", 404);
      db.prepare("UPDATE payments SET status = ?, reviewed_by_id = ?, reviewed_at = ?, review_note = ? WHERE id = ?").run(
        body.decision, admin.id, now, body.reviewNote, body.paymentId,
      );
      if (body.decision === "approved") {
        const sub = db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(String(pay.subscription_id)) as Record<string, unknown> | undefined;
        const days = sub?.billing_period === "yearly" ? 365 : 30;
        const exp = addDaysIso(now, days);
        db.prepare("UPDATE subscriptions SET plan_id = ?, status = 'active', starts_at = ?, expires_at = ?, renews_at = ?, grace_ends_at = NULL, updated_at = ? WHERE id = ?").run(
          String(pay.plan_id), now, exp, exp, now, String(pay.subscription_id),
        );
        db.prepare("UPDATE invoices SET status = 'paid_sample' WHERE payment_id = ?").run(body.paymentId);
      }
      logAudit({
        clinicId: String(pay.clinic_id),
        user: admin,
        action: `platform.payment_${body.decision}`,
        category: "subscription",
        entityType: "payment",
        entityId: body.paymentId,
        summary: `بررسی پرداخت دستی (${body.decision}) توسط مدیر پلتفرم`,
        severity: "sensitive",
      });
    } else if (body.kind === "update_clinic_status") {
      db.prepare("UPDATE clinics SET status = ?, updated_at = ? WHERE id = ?").run(body.status, now, body.clinicId);
    } else if (body.kind === "update_plan") {
      const sets = ["updated_at = ?"];
      const params: (string | number)[] = [now];
      if (body.monthlyPriceToman !== undefined) { sets.push("monthly_price_toman = ?"); params.push(body.monthlyPriceToman); }
      if (body.yearlyPriceToman !== undefined) { sets.push("yearly_price_toman = ?"); params.push(body.yearlyPriceToman); }
      if (body.trialDays !== undefined) { sets.push("trial_days = ?"); params.push(body.trialDays); }
      if (body.isActive !== undefined) { sets.push("is_active = ?"); params.push(body.isActive ? 1 : 0); }
      params.push(body.planId);
      db.prepare(`UPDATE plans SET ${sets.join(", ")} WHERE id = ?`).run(...params);
    } else if (body.kind === "update_subscription") {
      const graceDays = body.gracePeriodDays ?? 7;
      const graceEnds = body.status === "grace_period" ? addDaysIso(now, graceDays) : body.status === "expired" ? now : null;
      db.prepare("UPDATE subscriptions SET status = ?, grace_period_days = ?, grace_ends_at = ?, updated_at = ? WHERE id = ?").run(
        body.status, graceDays, graceEnds, now, body.subscriptionId,
      );
    } else if (body.kind === "update_settings") {
      const pRow = db.prepare("SELECT settings_json FROM platform_settings WHERE id = 'default'").get() as { settings_json: string } | undefined;
      const current = pRow ? safeJsonParse(pRow.settings_json, MOCK_PLATFORM_SETTINGS) : MOCK_PLATFORM_SETTINGS;
      const merged = { ...current, ...body.settings, updatedAt: now };
      db.prepare("UPDATE platform_settings SET settings_json = ?, updated_at = ? WHERE id = 'default'").run(JSON.stringify(merged), now);
    }

    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
