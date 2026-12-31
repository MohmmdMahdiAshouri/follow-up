import { getDb, safeJsonParse } from "@/db/connection";
import { handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { createDefaultClinicSettings } from "@/mock";
import type { ClinicSettings } from "@/types/domain";

export async function GET() {
  try {
    const { user, clinicId } = await requireClinicPermission("settings", "view");
    const db = getDb();
    const row = db.prepare("SELECT settings_json FROM clinic_settings WHERE clinic_id = ?").get(clinicId) as { settings_json: string } | undefined;
    const settings = row ? safeJsonParse<ClinicSettings>(row.settings_json, createDefaultClinicSettings(clinicId)) : createDefaultClinicSettings(clinicId);
    return ok({ clinic: user.clinic, settings });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("settings", "edit", { writable: true });
    const raw = await req.json();
    const db = getDb();
    const now = new Date().toISOString();

    if (raw.clinicProfile) {
      const p = raw.clinicProfile as Record<string, string>;
      db.prepare(`
        UPDATE clinics SET name = COALESCE(?, name), name_en = COALESCE(?, name_en), type = COALESCE(?, type),
          phone = COALESCE(?, phone), email = COALESCE(?, email), address = COALESCE(?, address),
          city = COALESCE(?, city), time_zone = COALESCE(?, time_zone),
          default_locale = COALESCE(?, default_locale), default_calendar = COALESCE(?, default_calendar),
          currency = COALESCE(?, currency), updated_at = ?
        WHERE id = ?
      `).run(
        p.name ?? null, p.nameEn ?? null, p.type ?? null, p.phone ?? null, p.email ?? null,
        p.address ?? null, p.city ?? null, p.timeZone ?? null, p.defaultLocale ?? null,
        p.defaultCalendar ?? null, p.currency ?? null, now, clinicId,
      );
    }

    if (raw.settings) {
      const row = db.prepare("SELECT settings_json FROM clinic_settings WHERE clinic_id = ?").get(clinicId) as { settings_json: string } | undefined;
      const current = row ? safeJsonParse<ClinicSettings>(row.settings_json, createDefaultClinicSettings(clinicId)) : createDefaultClinicSettings(clinicId);
      const merged: ClinicSettings = { ...current, ...(raw.settings as Partial<ClinicSettings>), clinicId, updatedAt: now };
      db.prepare(`
        INSERT INTO clinic_settings (clinic_id, settings_json, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(clinic_id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at
      `).run(clinicId, JSON.stringify(merged), now);
    }

    logAudit({
      clinicId,
      user,
      action: "settings.update",
      category: "settings",
      entityType: "clinic_settings",
      entityId: clinicId,
      summary: "به‌روزرسانی تنظیمات کلینیک",
    });

    const row = db.prepare("SELECT settings_json FROM clinic_settings WHERE clinic_id = ?").get(clinicId) as { settings_json: string } | undefined;
    return ok({ settings: row ? safeJsonParse(row.settings_json, createDefaultClinicSettings(clinicId)) : createDefaultClinicSettings(clinicId) });
  } catch (err) {
    return handleError(err);
  }
}
