import { z } from "zod";
import { getDb } from "@/db/connection";
import { handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapSmsProvider } from "@/server/mappers";

const providerSchema = z.object({
  providerKey: z.enum(["kavenegar", "melipayamak", "farazsms", "ghasedak", "sandbox"]),
  providerName: z.string().min(2),
  apiKeyPlaceholder: z.string().default(""),
  senderNumber: z.string().default(""),
  testConnection: z.boolean().optional(),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("settings", "view");
    const db = getDb();
    let row = db.prepare("SELECT * FROM sms_providers WHERE clinic_id = ?").get(clinicId) as Record<string, unknown> | undefined;
    if (!row) {
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO sms_providers (id, clinic_id, provider_key, provider_name, api_key_placeholder, sender_number, is_configured, connection_status, updated_at)
        VALUES (?, ?, 'sandbox', 'شبیه‌ساز داخلی (Sandbox)', 'demo_sandbox', '10004346', 0, 'disconnected', ?)
      `).run(newId("prov"), clinicId, now);
      row = db.prepare("SELECT * FROM sms_providers WHERE clinic_id = ?").get(clinicId) as Record<string, unknown>;
    }
    return ok({ provider: mapSmsProvider(row) });
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("settings", "edit", { writable: true });
    const body = providerSchema.parse(await req.json());
    const db = getDb();
    const now = new Date().toISOString();
    // Never store raw secret credentials in demo mode — mask them!
    const maskedKey = body.apiKeyPlaceholder
      ? body.apiKeyPlaceholder.length > 8
        ? `${body.apiKeyPlaceholder.slice(0, 4)}••••••••${body.apiKeyPlaceholder.slice(-3)}`
        : "demo_••••_masked"
      : "";
    const status = body.testConnection ? "connected" : maskedKey && body.senderNumber ? "connected" : "disconnected";

    db.prepare(`
      INSERT INTO sms_providers (id, clinic_id, provider_key, provider_name, api_key_placeholder, sender_number, is_configured, connection_status, last_tested_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(clinic_id) DO UPDATE SET
        provider_key = excluded.provider_key,
        provider_name = excluded.provider_name,
        api_key_placeholder = excluded.api_key_placeholder,
        sender_number = excluded.sender_number,
        is_configured = excluded.is_configured,
        connection_status = excluded.connection_status,
        last_tested_at = excluded.last_tested_at,
        updated_at = excluded.updated_at
    `).run(
      newId("prov"), clinicId, body.providerKey, body.providerName, maskedKey,
      body.senderNumber, status === "connected" ? 1 : 0, status,
      body.testConnection ? now : null, now,
    );

    const row = db.prepare("SELECT * FROM sms_providers WHERE clinic_id = ?").get(clinicId) as Record<string, unknown>;
    return ok({
      provider: mapSmsProvider(row),
      testResult: body.testConnection ? { success: true, message: "اتصال آزمایشی شبیه‌سازی‌شده با موفقیت تایید شد." } : null,
    });
  } catch (err) {
    return handleError(err);
  }
}
