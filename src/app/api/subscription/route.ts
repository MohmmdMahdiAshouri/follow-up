import { z } from "zod";
import { getDb } from "@/db/connection";
import { addDaysIso } from "@/lib/date";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { mapInvoice, mapPayment, mapPlan, mapSubscription } from "@/server/mappers";

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("subscription", "view");
    const db = getDb();
    const plans = (db.prepare("SELECT * FROM plans WHERE is_active = 1 ORDER BY monthly_price_toman ASC").all() as Record<string, unknown>[]).map(mapPlan);
    const subRow = db.prepare("SELECT s.*, p.name as plan_name FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.clinic_id = ?").get(clinicId) as Record<string, unknown> | undefined;
    const subscription = subRow ? mapSubscription(subRow) : null;

    if (subscription) {
      const plan = plans.find((p) => p.id === subscription.planId);
      subscription.limits = plan?.limits;
      subscription.usage = {
        staffMembers: (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE clinic_id = ? AND is_active = 1").get(clinicId) as { cnt: number }).cnt,
        activePatients: (db.prepare("SELECT COUNT(*) as cnt FROM patients WHERE clinic_id = ? AND status != 'archived'").get(clinicId) as { cnt: number }).cnt,
        monthlySms: (db.prepare("SELECT COUNT(*) as cnt FROM communications WHERE clinic_id = ? AND channel = 'sms'").get(clinicId) as { cnt: number }).cnt,
        automationRules: (db.prepare("SELECT COUNT(*) as cnt FROM automation_rules WHERE clinic_id = ? AND status != 'archived'").get(clinicId) as { cnt: number }).cnt,
        monthlyAutomationRuns: (db.prepare("SELECT COUNT(*) as cnt FROM automation_executions WHERE clinic_id = ?").get(clinicId) as { cnt: number }).cnt,
        customFields: (db.prepare("SELECT COUNT(*) as cnt FROM service_custom_fields WHERE clinic_id = ?").get(clinicId) as { cnt: number }).cnt,
        storageMb: 42,
      };
    }

    const payments = (db.prepare("SELECT py.*, p.name as plan_name FROM payments py JOIN plans p ON p.id = py.plan_id WHERE py.clinic_id = ? ORDER BY py.created_at DESC").all(clinicId) as Record<string, unknown>[]).map(mapPayment);
    const invoices = (db.prepare("SELECT * FROM invoices WHERE clinic_id = ? ORDER BY issued_at DESC").all(clinicId) as Record<string, unknown>[]).map(mapInvoice);

    return ok({ subscription, plans, payments, invoices });
  } catch (err) {
    return handleError(err);
  }
}

const checkoutSchema = z.object({
  planId: z.string().min(1),
  billingPeriod: z.enum(["monthly", "yearly"]).default("monthly"),
  method: z.enum(["online_simulated", "manual_bank_transfer"]),
  referenceCode: z.string().optional(),
  receiptNote: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("subscription", "manage");
    const body = checkoutSchema.parse(await req.json());
    const db = getDb();
    const planRow = db.prepare("SELECT * FROM plans WHERE id = ?").get(body.planId) as Record<string, unknown> | undefined;
    if (!planRow) return fail("NOT_FOUND", "پلن انتخاب‌شده یافت نشد.", 404);
    const plan = mapPlan(planRow);

    const sub = db.prepare("SELECT id FROM subscriptions WHERE clinic_id = ?").get(clinicId) as { id: string } | undefined;
    if (!sub) return fail("NOT_FOUND", "اشتراک یافت نشد.", 404);

    const amount = body.billingPeriod === "yearly" ? plan.yearlyPriceToman : plan.monthlyPriceToman;
    const now = new Date().toISOString();
    const payId = newId("pay");
    const invNum = `CF-1405-${Math.floor(100 + Math.random() * 899)}`;
    const isSimulated = body.method === "online_simulated";
    const refCode = body.referenceCode?.trim() || (isSimulated ? `SIM-${Date.now().toString().slice(-6)}` : `TRF-${Date.now().toString().slice(-6)}`);

    db.prepare(`
      INSERT INTO payments (id, clinic_id, subscription_id, plan_id, amount_toman, method, status, reference_code, receipt_note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      payId, clinicId, sub.id, plan.id, amount, body.method,
      isSimulated ? "simulated_completed" : "pending_review",
      refCode,
      body.receiptNote || (isSimulated ? "تراکنش آزمایشی شبیه‌سازی‌شده (بدون پرداخت واقعی)" : "فیش انتقال بانکی جهت بررسی مدیر پلتفرم"),
      now,
    );

    db.prepare(`
      INSERT INTO invoices (id, clinic_id, invoice_number, payment_id, plan_name, billing_period, amount_toman, status, issued_at, due_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId("invb"), clinicId, invNum, payId, plan.name, body.billingPeriod, amount,
      isSimulated ? "paid_sample" : "pending", now, addDaysIso(now, 3),
    );

    if (isSimulated) {
      const expiresAt = addDaysIso(now, body.billingPeriod === "yearly" ? 365 : 30);
      db.prepare(`
        UPDATE subscriptions SET plan_id = ?, billing_period = ?, status = 'active', starts_at = ?, expires_at = ?, renews_at = ?, grace_ends_at = NULL, updated_at = ?
        WHERE id = ?
      `).run(plan.id, body.billingPeriod, now, expiresAt, expiresAt, now, sub.id);
    }

    logAudit({
      clinicId,
      user,
      action: isSimulated ? "subscription.simulated_checkout" : "subscription.manual_payment_submitted",
      category: "subscription",
      entityType: "payment",
      entityId: payId,
      summary: isSimulated
        ? `تمدید آزمایشی شبیه‌سازی‌شده پلن ${plan.name} (پرداخت واقعی نیست)`
        : `ثبت درخواست پرداخت دستی برای پلن ${plan.name} (کد پیگیری: ${refCode})`,
      severity: "sensitive",
    });

    return ok({
      paymentId: payId,
      status: isSimulated ? "simulated_completed" : "pending_review",
      message: isSimulated
        ? "شبیه‌سازی پرداخت با موفقیت ثبت شد (این یک تراکنش واقعی بانکی نیست)."
        : "درخواست پرداخت دستی ثبت شد و پس از بررسی مدیر پلتفرم فعال خواهد شد.",
    }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
