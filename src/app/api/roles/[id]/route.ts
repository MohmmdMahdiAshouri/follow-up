import { z } from "zod";
import { getDb } from "@/db/connection";
import { isSensitivePermission } from "@/lib/permissions";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";
import { mapRole } from "@/server/mappers";

const patchSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  permissions: z
    .array(z.object({ category: z.string(), action: z.string(), scope: z.enum(["own", "assigned", "team", "clinic_wide"]) }))
    .optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("staff", "view");
    const { id } = await context.params;
    const row = getDb().prepare("SELECT * FROM roles WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "نقش یافت نشد.", 404);
    return ok({ role: mapRole(row) });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, clinicId } = await requireClinicPermission("staff", "manage", { writable: true });
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const existing = db.prepare("SELECT * FROM roles WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!existing) return fail("NOT_FOUND", "نقش یافت نشد.", 404);
    if (String(existing.key) === "clinic_owner") {
      return fail("FORBIDDEN", "دسترسی کامل مالک کلینیک قابل محدود کردن نیست.", 403);
    }

    const sets = ["updated_at = ?"];
    const params: (string | number)[] = [new Date().toISOString()];
    if (body.name !== undefined) { sets.push("name = ?"); params.push(body.name); }
    if (body.description !== undefined) { sets.push("description = ?"); params.push(body.description); }
    if (body.permissions !== undefined) {
      const perms = body.permissions.map((p) => ({
        ...p,
        sensitive: isSensitivePermission(p.category as Parameters<typeof isSensitivePermission>[0], p.action as Parameters<typeof isSensitivePermission>[1]),
      }));
      sets.push("permissions_json = ?");
      params.push(JSON.stringify(perms));
    }
    params.push(id, clinicId);
    db.prepare(`UPDATE roles SET ${sets.join(", ")} WHERE id = ? AND clinic_id = ?`).run(...params);

    logAudit({
      clinicId,
      user,
      action: "role.update",
      category: "staff",
      entityType: "role",
      entityId: id,
      summary: `ویرایش دسترسی‌های نقش «${existing.name}»`,
      severity: "sensitive",
    });

    const updated = db.prepare("SELECT * FROM roles WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ role: mapRole(updated) });
  } catch (err) {
    return handleError(err);
  }
}
