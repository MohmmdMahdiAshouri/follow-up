import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapCustomField } from "@/server/mappers";

const createSchema = z.object({
  serviceId: z.string().min(1),
  label: z.string().min(2),
  key: z.string().min(2).regex(/^[a-z0-9_]+$/, "کلید باید انگلیسی کوچک با _ باشد"),
  type: z.enum(["text", "textarea", "number", "date", "dropdown", "multi_select", "checkbox"]),
  required: z.boolean().default(false),
  options: z.array(z.string()).default([]),
  placeholder: z.string().optional().nullable(),
  sortOrder: z.number().int().default(0),
});

const patchSchema = z.object({
  id: z.string(),
  label: z.string().min(2).optional(),
  required: z.boolean().optional(),
  isActive: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  sortOrder: z.number().int().optional(),
});

export async function GET(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("services", "view");
    const url = new URL(req.url);
    const serviceId = url.searchParams.get("serviceId");
    const db = getDb();
    const rows = serviceId
      ? db.prepare("SELECT * FROM service_custom_fields WHERE clinic_id = ? AND service_id = ? ORDER BY sort_order ASC").all(clinicId, serviceId)
      : db.prepare("SELECT * FROM service_custom_fields WHERE clinic_id = ? ORDER BY service_id, sort_order ASC").all(clinicId);
    return ok((rows as Record<string, unknown>[]).map(mapCustomField));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("services", "manage", { writable: true });
    const raw = await req.json();
    const db = getDb();
    // Support copy configuration from another service
    if (raw.copyFromServiceId && raw.targetServiceId) {
      const src = db.prepare("SELECT * FROM service_custom_fields WHERE clinic_id = ? AND service_id = ?").all(clinicId, String(raw.copyFromServiceId)) as Record<string, unknown>[];
      const now = new Date().toISOString();
      for (const f of src) {
        db.prepare(`
          INSERT INTO service_custom_fields (id, clinic_id, service_id, label, key, type, required, options_json, placeholder, sort_order, is_active, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          newId("cf"),
          clinicId,
          String(raw.targetServiceId),
          String(f.label),
          String(f.key),
          String(f.type),
          Number(f.required ?? 0),
          String(f.options_json ?? "[]"),
          f.placeholder ? String(f.placeholder) : null,
          Number(f.sort_order ?? 0),
          Number(f.is_active ?? 1),
          now,
        );
      }
      return ok({ copied: src.length }, undefined, 201);
    }

    const body = createSchema.parse(raw);
    const id = newId("cf");
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO service_custom_fields (id, clinic_id, service_id, label, key, type, required, options_json, placeholder, sort_order, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(id, clinicId, body.serviceId, body.label, body.key, body.type, body.required ? 1 : 0, JSON.stringify(body.options), body.placeholder ?? null, body.sortOrder, now);
    const created = db.prepare("SELECT * FROM service_custom_fields WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ field: mapCustomField(created) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("services", "manage", { writable: true });
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const exists = db.prepare("SELECT id FROM service_custom_fields WHERE id = ? AND clinic_id = ?").get(body.id, clinicId);
    if (!exists) return fail("NOT_FOUND", "فیلد یافت نشد.", 404);
    const sets: string[] = [];
    const params: (string | number)[] = [];
    if (body.label !== undefined) { sets.push("label = ?"); params.push(body.label); }
    if (body.required !== undefined) { sets.push("required = ?"); params.push(body.required ? 1 : 0); }
    if (body.isActive !== undefined) { sets.push("is_active = ?"); params.push(body.isActive ? 1 : 0); }
    if (body.options !== undefined) { sets.push("options_json = ?"); params.push(JSON.stringify(body.options)); }
    if (body.sortOrder !== undefined) { sets.push("sort_order = ?"); params.push(body.sortOrder); }
    if (sets.length > 0) {
      params.push(body.id, clinicId);
      db.prepare(`UPDATE service_custom_fields SET ${sets.join(", ")} WHERE id = ? AND clinic_id = ?`).run(...params);
    }
    const row = db.prepare("SELECT * FROM service_custom_fields WHERE id = ?").get(body.id) as Record<string, unknown>;
    return ok({ field: mapCustomField(row) });
  } catch (err) {
    return handleError(err);
  }
}
