import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapServiceCategory } from "@/server/mappers";

const createSchema = z.object({
  name: z.string().min(2),
  nameEn: z.string().default(""),
  description: z.string().default(""),
  sortOrder: z.number().int().default(0),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("services", "view");
    const db = getDb();
    const rows = db.prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM services s WHERE s.category_id = c.id) as service_count
       FROM service_categories c WHERE c.clinic_id = ? ORDER BY c.sort_order ASC`,
    ).all(clinicId) as Record<string, unknown>[];
    return ok(rows.map(mapServiceCategory));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("services", "manage", { writable: true });
    const body = createSchema.parse(await req.json());
    const db = getDb();
    const id = newId("cat");
    const now = new Date().toISOString();
    db.prepare("INSERT INTO service_categories (id, clinic_id, name, name_en, description, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      id, clinicId, body.name, body.nameEn, body.description, body.sortOrder, now,
    );
    return ok({ category: { id, clinicId, ...body, serviceCount: 0, createdAt: now } }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("services", "manage", { writable: true });
    const url = new URL(req.url);
    const id = url.searchParams.get("id") ?? "";
    const db = getDb();
    const used = (db.prepare("SELECT COUNT(*) as cnt FROM services WHERE clinic_id = ? AND category_id = ?").get(clinicId, id) as { cnt: number }).cnt;
    if (used > 0) return fail("IN_USE", "ابتدا خدمات متصل به این دسته‌بندی را منتقل کنید.", 409);
    db.prepare("DELETE FROM service_categories WHERE id = ? AND clinic_id = ?").run(id, clinicId);
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
