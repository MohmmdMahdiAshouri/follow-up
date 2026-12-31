import { z } from "zod";
import { getDb } from "@/db/connection";
import { handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapCustomField, mapService, mapServiceCategory } from "@/server/mappers";

const createServiceSchema = z.object({
  categoryId: z.string().min(1, "انتخاب دسته‌بندی الزامی است"),
  name: z.string().min(2, "نام خدمت الزامی است"),
  nameEn: z.string().default(""),
  description: z.string().default(""),
  defaultDurationMinutes: z.number().int().min(5).max(480).default(30),
  defaultPrice: z.number().int().min(0).optional().nullable(),
  assignedSpecialistIds: z.array(z.string()).default([]),
  requiresAppointment: z.boolean().default(true),
  requiresSpecialist: z.boolean().default(true),
  followUpEnabled: z.boolean().default(true),
  defaultFollowUpDays: z.number().int().min(1).max(730).optional().nullable(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("services", "view");
    const db = getDb();
    const categories = (
      db.prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM services s WHERE s.category_id = c.id) as service_count
         FROM service_categories c WHERE c.clinic_id = ? ORDER BY c.sort_order ASC, c.created_at ASC`,
      ).all(clinicId) as Record<string, unknown>[]
    ).map(mapServiceCategory);

    const services = (
      db.prepare(
        `SELECT s.*, c.name as category_name,
                (SELECT COUNT(*) FROM service_custom_fields f WHERE f.service_id = s.id AND f.is_active = 1) as custom_field_count
         FROM services s LEFT JOIN service_categories c ON c.id = s.category_id
         WHERE s.clinic_id = ? ORDER BY s.created_at ASC`,
      ).all(clinicId) as Record<string, unknown>[]
    ).map(mapService);

    const staff = db.prepare("SELECT id, full_name FROM users WHERE clinic_id = ?").all(clinicId) as Array<{ id: string; full_name: string }>;
    const staffMap = new Map(staff.map((u) => [u.id, u.full_name]));
    for (const s of services) {
      s.assignedSpecialistNames = s.assignedSpecialistIds.map((id) => staffMap.get(id) ?? id);
    }

    const customFields = (
      db.prepare("SELECT * FROM service_custom_fields WHERE clinic_id = ? ORDER BY sort_order ASC").all(clinicId) as Record<string, unknown>[]
    ).map(mapCustomField);

    return ok({ services, categories, customFields });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("services", "manage", { writable: true });
    const body = createServiceSchema.parse(await req.json());
    const db = getDb();
    const id = newId("srv");
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO services (id, clinic_id, category_id, name, name_en, description, default_duration_minutes, default_price, assigned_specialist_ids_json, requires_appointment, requires_specialist, follow_up_enabled, default_follow_up_days, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, clinicId, body.categoryId, body.name, body.nameEn, body.description,
      body.defaultDurationMinutes, body.defaultPrice ?? null, JSON.stringify(body.assignedSpecialistIds),
      body.requiresAppointment ? 1 : 0, body.requiresSpecialist ? 1 : 0,
      body.followUpEnabled ? 1 : 0, body.defaultFollowUpDays ?? null, body.status, now, now,
    );
    const row = db.prepare("SELECT s.*, c.name as category_name FROM services s LEFT JOIN service_categories c ON c.id = s.category_id WHERE s.id = ?").get(id) as Record<string, unknown>;
    return ok({ service: mapService(row) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
