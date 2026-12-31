import { z } from "zod";
import { getDb } from "@/db/connection";
import { createSession, getSession, hashPassword } from "@/server/auth";
import { fail, handleError, newId, ok } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { createDefaultClinicSettings } from "@/mock";
import { buildFullClinicPermissions } from "@/lib/permissions";
import { addDaysIso } from "@/lib/date";

const registerSchema = z.object({
  fullName: z.string().min(2, "نام و نام خانوادگی الزامی است"),
  clinicName: z.string().min(2, "نام کلینیک الزامی است"),
  clinicType: z.enum(["dental", "beauty", "medical", "physiotherapy", "other"]).default("dental"),
  email: z.string().email("ایمیل معتبر وارد کنید"),
  phone: z.string().min(10, "شماره موبایل معتبر وارد کنید"),
  password: z.string().min(8, "رمز عبور حداقل ۸ کاراکتر باشد"),
});

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await req.json());
    const db = getDb();
    const existing = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(body.email.trim().toLowerCase());
    if (existing) {
      return fail("EMAIL_EXISTS", "این ایمیل قبلاً ثبت شده است.", 409, { email: ["این ایمیل قبلاً ثبت شده است."] });
    }

    const now = new Date().toISOString();
    const clinicId = newId("clinic");
    const roleId = newId("role");
    const userId = newId("user");
    const verifyCode = "123456"; // Demo verification code shown explicitly in sandbox UI

    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(`
        INSERT INTO clinics (id, name, name_en, type, status, phone, email, address, city, time_zone, default_locale, default_calendar, currency, onboarding_completed, onboarding_step, created_at, updated_at)
        VALUES (?, ?, '', ?, 'setup_incomplete', ?, ?, '', '', 'Asia/Tehran', 'fa', 'jalali', 'IRT', 0, 2, ?, ?)
      `).run(clinicId, body.clinicName, body.clinicType, body.phone, body.email.toLowerCase(), now, now);

      db.prepare(`
        INSERT INTO roles (id, clinic_id, key, name, name_en, description, is_system, permissions_json, created_at, updated_at)
        VALUES (?, ?, 'clinic_owner', 'مالک کلینیک', 'Clinic Owner', 'دسترسی کامل کلینیک', 1, ?, ?, ?)
      `).run(roleId, clinicId, JSON.stringify(buildFullClinicPermissions()), now, now);

      db.prepare(`
        INSERT INTO users (id, clinic_id, email, password_hash, full_name, phone, role_key, role_id, is_active, is_verified, is_also_doctor, preferred_locale, preferred_calendar, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'clinic_owner', ?, 1, 0, 0, 'fa', 'jalali', ?)
      `).run(userId, clinicId, body.email.trim().toLowerCase(), hashPassword(body.password), body.fullName, body.phone, roleId, now);

      const settings = createDefaultClinicSettings(clinicId);
      db.prepare("INSERT INTO clinic_settings (clinic_id, settings_json, updated_at) VALUES (?, ?, ?)").run(
        clinicId,
        JSON.stringify(settings),
        now,
      );

      db.prepare(`
        INSERT INTO onboarding_progress (clinic_id, current_step, completed_steps_json, skipped_steps_json, updated_at)
        VALUES (?, 2, '[1]', '[]', ?)
      `).run(clinicId, now);

      db.prepare(`
        INSERT INTO sms_providers (id, clinic_id, provider_key, provider_name, api_key_placeholder, sender_number, is_configured, connection_status, updated_at)
        VALUES (?, ?, 'sandbox', 'شبیه‌ساز داخلی (Sandbox)', 'demo_sandbox', '', 0, 'disconnected', ?)
      `).run(newId("prov"), clinicId, now);

      const defaultPlan = db.prepare("SELECT id, trial_days FROM plans WHERE key = 'growth' LIMIT 1").get() as
        | { id: string; trial_days: number }
        | undefined;
      if (defaultPlan) {
        db.prepare(`
          INSERT INTO subscriptions (id, clinic_id, plan_id, billing_period, status, starts_at, expires_at, grace_period_days, is_sample_data, created_at, updated_at)
          VALUES (?, ?, ?, 'monthly', 'trial', ?, ?, 7, 1, ?, ?)
        `).run(newId("sub"), clinicId, defaultPlan.id, now, addDaysIso(now, defaultPlan.trial_days || 14), now, now);
      }

      db.prepare(`
        INSERT INTO verification_codes (id, email, purpose, code, expires_at, created_at)
        VALUES (?, ?, 'email_verify', ?, ?, ?)
      `).run(newId("ver"), body.email.trim().toLowerCase(), verifyCode, addDaysIso(now, 1), now);

      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    await createSession(userId);
    const user = await getSession();
    logAudit({
      clinicId,
      user,
      action: "auth.register",
      category: "auth",
      entityType: "clinic",
      entityId: clinicId,
      summary: `ثبت‌نام کلینیک جدید «${body.clinicName}»`,
      severity: "info",
    });

    return ok({ user, demoVerificationCode: verifyCode }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
