import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { hashPassword } from "@/server/auth";
import { addDaysIso } from "@/lib/date";

const inviteSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().default(""),
  roleId: z.string().min(1),
  createDirectAccount: z.boolean().optional(),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("staff", "view");
    const db = getDb();
    const staff = db
      .prepare(
        `SELECT u.id, u.clinic_id as clinicId, u.email, u.full_name as fullName, u.phone,
                u.role_key as roleKey, u.role_id as roleId, r.name as roleName,
                u.is_active as isActive, u.is_verified as isVerified, u.is_also_doctor as isAlsoDoctor,
                u.specialty, u.last_login_at as lastLoginAt, u.created_at as createdAt
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.clinic_id = ? ORDER BY u.created_at ASC`,
      )
      .all(clinicId) as Array<Record<string, unknown>>;

    const invitations = db
      .prepare(
        `SELECT i.id, i.clinic_id as clinicId, i.email, i.full_name as fullName, i.phone,
                i.role_id as roleId, r.name as roleName, i.status, i.invited_by_id as invitedById,
                u.full_name as invitedByName, i.expires_at as expiresAt, i.created_at as createdAt
         FROM staff_invitations i
         LEFT JOIN roles r ON r.id = i.role_id
         LEFT JOIN users u ON u.id = i.invited_by_id
         WHERE i.clinic_id = ? ORDER BY i.created_at DESC`,
      )
      .all(clinicId);

    return ok({
      staff: staff.map((s) => ({
        ...s,
        isActive: Number(s.isActive) === 1,
        isVerified: Number(s.isVerified) === 1,
        isAlsoDoctor: Number(s.isAlsoDoctor) === 1,
      })),
      invitations,
    });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("staff", "manage", { writable: true });
    const body = inviteSchema.parse(await req.json());
    const db = getDb();
    const role = db.prepare("SELECT id, key, name FROM roles WHERE id = ? AND (clinic_id = ? OR clinic_id IS NULL)").get(body.roleId, clinicId) as
      | { id: string; key: string; name: string }
      | undefined;
    if (!role) return fail("NOT_FOUND", "نقش انتخاب‌شده یافت نشد.", 404);

    const now = new Date().toISOString();
    const invId = newId("inv");
    db.prepare(`
      INSERT INTO staff_invitations (id, clinic_id, email, full_name, phone, role_id, status, invited_by_id, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
    `).run(invId, clinicId, body.email.toLowerCase(), body.fullName, body.phone, body.roleId, user.id, addDaysIso(now, 14), now);

    if (body.createDirectAccount) {
      const exists = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(body.email.toLowerCase());
      if (!exists) {
        db.prepare(`
          INSERT INTO users (id, clinic_id, email, password_hash, full_name, phone, role_key, role_id, is_active, is_verified, is_also_doctor, preferred_locale, preferred_calendar, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 'fa', 'jalali', ?)
        `).run(newId("user"), clinicId, body.email.toLowerCase(), hashPassword("ClinicFlow@1404"), body.fullName, body.phone, role.key, role.id, role.key === "doctor" ? 1 : 0, now);
      }
    }

    logAudit({
      clinicId,
      user,
      action: "staff.invite",
      category: "staff",
      entityType: "invitation",
      entityId: invId,
      summary: `دعوت ${body.fullName} (${body.email}) با نقش ${role.name}`,
      severity: "sensitive",
    });

    return ok({ id: invId, status: "pending" }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("staff", "manage", { writable: true });
    const raw = await req.json();
    const db = getDb();
    if (raw.invitationId && raw.status) {
      db.prepare("UPDATE staff_invitations SET status = ? WHERE id = ? AND clinic_id = ?").run(String(raw.status), String(raw.invitationId), clinicId);
      return ok({ updated: true });
    }
    if (raw.userId) {
      if (raw.isActive !== undefined) {
        db.prepare("UPDATE users SET is_active = ? WHERE id = ? AND clinic_id = ?").run(raw.isActive ? 1 : 0, String(raw.userId), clinicId);
      }
      if (raw.roleId) {
        const r = db.prepare("SELECT key FROM roles WHERE id = ?").get(String(raw.roleId)) as { key: string } | undefined;
        if (r) {
          db.prepare("UPDATE users SET role_id = ?, role_key = ? WHERE id = ? AND clinic_id = ?").run(String(raw.roleId), r.key, String(raw.userId), clinicId);
        }
      }
      logAudit({
        clinicId,
        user,
        action: "staff.update",
        category: "staff",
        entityType: "user",
        entityId: String(raw.userId),
        summary: `به‌روزرسانی وضعیت/نقش کاربر (${raw.userId})`,
        severity: "sensitive",
      });
      return ok({ updated: true });
    }
    return fail("INVALID_REQUEST", "درخواست نامعتبر است.", 400);
  } catch (err) {
    return handleError(err);
  }
}
