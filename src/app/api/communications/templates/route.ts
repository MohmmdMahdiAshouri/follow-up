import { z } from "zod";
import { getDb } from "@/db/connection";
import { extractTemplateVariables } from "@/lib/utils";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapTemplate } from "@/server/mappers";

const tplSchema = z.object({
  name: z.string().min(2),
  category: z.string().default("general"),
  channel: z.enum(["sms", "internal_notification", "phone_call"]).default("sms"),
  body: z.string().min(5),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("follow_ups", "view");
    const db = getDb();
    const rows = db.prepare("SELECT * FROM message_templates WHERE clinic_id = ? ORDER BY updated_at DESC").all(clinicId) as Record<string, unknown>[];
    return ok(rows.map(mapTemplate));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("settings", "edit", { writable: true });
    const body = tplSchema.parse(await req.json());
    const db = getDb();
    const id = newId("tpl");
    const now = new Date().toISOString();
    const vars = extractTemplateVariables(body.body);
    db.prepare(`
      INSERT INTO message_templates (id, clinic_id, name, category, channel, body, variables_json, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, clinicId, body.name, body.category, body.channel, body.body, JSON.stringify(vars), body.isActive ? 1 : 0, now, now);
    const created = db.prepare("SELECT * FROM message_templates WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ template: mapTemplate(created) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("settings", "edit", { writable: true });
    const raw = await req.json();
    const id = String(raw.id ?? "");
    const db = getDb();
    const existing = db.prepare("SELECT id FROM message_templates WHERE id = ? AND clinic_id = ?").get(id, clinicId);
    if (!existing) return fail("NOT_FOUND", "قالب یافت نشد.", 404);
    const body = tplSchema.partial().parse(raw);
    const sets = ["updated_at = ?"];
    const params: (string | number)[] = [new Date().toISOString()];
    if (body.name !== undefined) { sets.push("name = ?"); params.push(body.name); }
    if (body.category !== undefined) { sets.push("category = ?"); params.push(body.category); }
    if (body.body !== undefined) {
      sets.push("body = ?", "variables_json = ?");
      params.push(body.body, JSON.stringify(extractTemplateVariables(body.body)));
    }
    if (body.isActive !== undefined) { sets.push("is_active = ?"); params.push(body.isActive ? 1 : 0); }
    params.push(id, clinicId);
    db.prepare(`UPDATE message_templates SET ${sets.join(", ")} WHERE id = ? AND clinic_id = ?`).run(...params);
    const updated = db.prepare("SELECT * FROM message_templates WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ template: mapTemplate(updated) });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("settings", "edit", { writable: true });
    const url = new URL(req.url);
    const id = url.searchParams.get("id") ?? "";
    getDb().prepare("DELETE FROM message_templates WHERE id = ? AND clinic_id = ?").run(id, clinicId);
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
