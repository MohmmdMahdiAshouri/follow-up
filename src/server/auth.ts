import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, safeJsonParse } from "@/db/connection";
import { hashPasswordSync } from "@/db/seed";
import { hasPermission } from "@/lib/permissions";
import type {
  Clinic,
  PermissionAction,
  PermissionCategory,
  PermissionGrant,
  SessionUser,
  SubscriptionStatus,
  UserRoleKey,
} from "@/types/domain";

export const SESSION_COOKIE_NAME = "cf_session";
const SESSION_TTL_HOURS = 24 * 7;

export function hashPassword(password: string): string {
  return hashPasswordSync(password);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<string> {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 60 * 60 * 1000);
  db.prepare(`
    INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(`sess-${crypto.randomUUID()}`, tokenHash, userId, expiresAt.toISOString(), now.toISOString());

  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now.toISOString(), userId);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.COOKIE_SECURE === "true",
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

function mapClinicRow(row: Record<string, unknown>): Clinic {
  return {
    id: String(row.id),
    name: String(row.name),
    nameEn: String(row.name_en ?? ""),
    type: String(row.type) as Clinic["type"],
    status: String(row.status) as Clinic["status"],
    phone: String(row.phone ?? ""),
    email: String(row.email ?? ""),
    address: String(row.address ?? ""),
    city: String(row.city ?? ""),
    timeZone: String(row.time_zone ?? "Asia/Tehran"),
    defaultLocale: String(row.default_locale ?? "fa") as Clinic["defaultLocale"],
    defaultCalendar: String(row.default_calendar ?? "jalali") as Clinic["defaultCalendar"],
    currency: String(row.currency ?? "IRT") as Clinic["currency"],
    logoUrl: row.logo_url ? String(row.logo_url) : null,
    onboardingCompleted: Number(row.onboarding_completed) === 1,
    onboardingStep: Number(row.onboarding_step ?? 1),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function isSubscriptionReadOnly(
  status: SubscriptionStatus | null,
  graceEndsAt: string | null,
): boolean {
  if (!status) return false;
  if (status === "expired" || status === "cancelled" || status === "suspended") {
    return true;
  }
  if (status === "grace_period" && graceEndsAt && new Date(graceEndsAt).getTime() < Date.now()) {
    return true;
  }
  return false;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.*, r.permissions_json, r.name as role_name, s.expires_at as session_expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE s.token_hash = ? AND u.is_active = 1`,
    )
    .get(tokenHash) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (new Date(String(row.session_expires_at)).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }

  const userId = String(row.id);
  const clinicId = row.clinic_id ? String(row.clinic_id) : null;
  let clinic: Clinic | null = null;
  let subscriptionStatus: SubscriptionStatus | null = null;
  let readOnlyMode = false;

  if (clinicId) {
    const clinicRow = db.prepare("SELECT * FROM clinics WHERE id = ?").get(clinicId) as
      | Record<string, unknown>
      | undefined;
    if (clinicRow) {
      clinic = mapClinicRow(clinicRow);
    }
    const subRow = db
      .prepare("SELECT status, grace_ends_at FROM subscriptions WHERE clinic_id = ?")
      .get(clinicId) as { status?: string; grace_ends_at?: string | null } | undefined;
    if (subRow?.status) {
      subscriptionStatus = subRow.status as SubscriptionStatus;
      readOnlyMode = isSubscriptionReadOnly(subscriptionStatus, subRow.grace_ends_at ?? null);
    }
  }

  const basePermissions = safeJsonParse<PermissionGrant[]>(String(row.permissions_json ?? "[]"), []);
  const overrides = db
    .prepare("SELECT category, action, scope, effect FROM user_permission_overrides WHERE user_id = ?")
    .all(userId) as Array<{ category: PermissionCategory; action: PermissionAction; scope: PermissionGrant["scope"]; effect: "allow" | "deny" }>;

  let merged = [...basePermissions];
  for (const ov of overrides) {
    if (ov.effect === "deny") {
      merged = merged.filter((p) => !(p.category === ov.category && p.action === ov.action));
    } else if (!merged.some((p) => p.category === ov.category && p.action === ov.action)) {
      merged.push({ category: ov.category, action: ov.action, scope: ov.scope });
    }
  }

  return {
    id: userId,
    clinicId,
    email: String(row.email),
    fullName: String(row.full_name),
    phone: String(row.phone ?? ""),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    roleKey: String(row.role_key) as UserRoleKey,
    roleId: String(row.role_id),
    roleName: String(row.role_name ?? row.role_key),
    isActive: Number(row.is_active) === 1,
    isVerified: Number(row.is_verified) === 1,
    isAlsoDoctor: Number(row.is_also_doctor) === 1,
    specialty: row.specialty ? String(row.specialty) : null,
    preferredLocale: (row.preferred_locale === "en" ? "en" : "fa"),
    preferredCalendar: (row.preferred_calendar === "gregorian" ? "gregorian" : "jalali"),
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
    createdAt: String(row.created_at),
    clinic,
    permissions: merged,
    subscriptionStatus,
    isReadOnlyMode: readOnlyMode && String(row.role_key) !== "super_admin",
  };
}

export function canUser(
  user: SessionUser,
  category: PermissionCategory,
  action: PermissionAction,
): boolean {
  return hasPermission(user.permissions, user.roleKey, category, action);
}

export function ensureClinicId(user: SessionUser): string {
  if (user.clinicId) return user.clinicId;
  throw new Error("NO_CLINIC_CONTEXT");
}
