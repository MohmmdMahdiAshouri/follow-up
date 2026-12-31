import { z } from "zod";
import { getDb } from "@/db/connection";
import { isSensitivePermission } from "@/lib/permissions";
import { handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { mapRole } from "@/server/mappers";

const roleSchema = z.object({
  name: z.string().min(2),
  nameEn: z.string().default(""),
  description: z.string().default(""),
  permissions: z.array(
    z.object({
      category: z.string(),
      action: z.string(),
      scope: z.enum(["own", "assigned", "team", "clinic_wide"]),
    }),
  ),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("staff", "view");
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id AND u.clinic_id = ?) as user_count
         FROM roles r WHERE r.clinic_id = ? AND r.key != 'super_admin' ORDER BY r.is_system DESC, r.created_at ASC`,
      )
      .all(clinicId, clinicId) as Record<string, unknown>[];
    return ok(rows.map(mapRole));
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("staff", "manage", { writable: true });
    const raw = await req.json();
    const db = getDb();
    const now = new Date().toISOString();

    if (raw.copyFromRoleId) {
      const src = db.prepare("SELECT * FROM roles WHERE id = ? AND clinic_id = ?").get(String(raw.copyFromRoleId), clinicId) as Record<string, unknown> | undefined;
      if (src) {
        const id = newId("role");
        db.prepare(`
          INSERT INTO roles (id, clinic_id, key, name, name_en, description, is_system, permissions_json, created_at, updated_at)
          VALUES (?, ?, 'custom', ?, ?, ?, 0, ?, ?, ?)
        `).run(id, clinicId, `${src.name} (کپی)`, `${src.name_en} Copy`, String(src.description), String(src.permissions_json), now, now);
        const created = db.prepare("SELECT * FROM roles WHERE id = ?").get(id) as Record<string, unknown>;
        return ok({ role: mapRole(created) }, undefined, 201);
      }
    }

    const body = roleSchema.parse(raw);
    const id = newId("role");
    const perms = body.permissions.map((p) => ({
      ...p,
      sensitive: isSensitivePermission(p.category as Parameters<typeof isSensitivePermission>[0], p.action as Parameters<typeof isSensitivePermission>[1]),
    }));
    db.prepare(`
      INSERT INTO roles (id, clinic_id, key, name, name_en, description, is_system, permissions_json, created_at, updated_at)
      VALUES (?, ?, 'custom', ?, ?, ?, 0, ?, ?, ?)
    `).run(id, clinicId, body.name, body.nameEn, body.description, JSON.stringify(perms), now, now);

    logAudit({
      clinicId,
      user,
      action: "role.create",
      category: "staff",
      entityType: "role",
      entityId: id,
      summary: `ایجاد نقش سفارشی «${body.name}» با ${perms.length} مجوز`,
      severity: "sensitive",
    });

    const created = db.prepare("SELECT * FROM roles WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ role: mapRole(created) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
