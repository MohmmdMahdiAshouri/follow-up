import { z } from "zod";
import { getDb } from "@/db/connection";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapAutomationRule } from "@/server/mappers";

const patchSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  status: z.enum(["draft", "active", "paused", "archived"]).optional(),
  conditionGroup: z.unknown().optional(),
  delayConfig: z.unknown().optional(),
  actions: z.unknown().optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("automation", "view");
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare("SELECT * FROM automation_rules WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "قانون اتوماسیون یافت نشد.", 404);
    return ok({ rule: mapAutomationRule(row) });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("automation", "manage", { writable: true });
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    const existing = db.prepare("SELECT id FROM automation_rules WHERE id = ? AND clinic_id = ?").get(id, clinicId);
    if (!existing) return fail("NOT_FOUND", "قانون یافت نشد.", 404);

    const sets = ["updated_at = ?"];
    const params: (string | number)[] = [new Date().toISOString()];
    if (body.name !== undefined) { sets.push("name = ?"); params.push(body.name); }
    if (body.description !== undefined) { sets.push("description = ?"); params.push(body.description); }
    if (body.status !== undefined) { sets.push("status = ?"); params.push(body.status); }
    if (body.conditionGroup !== undefined) { sets.push("condition_group_json = ?"); params.push(JSON.stringify(body.conditionGroup)); }
    if (body.delayConfig !== undefined) { sets.push("delay_config_json = ?"); params.push(JSON.stringify(body.delayConfig)); }
    if (body.actions !== undefined) { sets.push("actions_json = ?"); params.push(JSON.stringify(body.actions)); }
    params.push(id, clinicId);
    db.prepare(`UPDATE automation_rules SET ${sets.join(", ")} WHERE id = ? AND clinic_id = ?`).run(...params);
    const updated = db.prepare("SELECT * FROM automation_rules WHERE id = ?").get(id) as Record<string, unknown>;
    return ok({ rule: mapAutomationRule(updated) });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("automation", "manage", { writable: true });
    const { id } = await context.params;
    const db = getDb();
    db.prepare("UPDATE automation_rules SET status = 'archived', updated_at = ? WHERE id = ? AND clinic_id = ?").run(new Date().toISOString(), id, clinicId);
    return ok({ archived: true });
  } catch (err) {
    return handleError(err);
  }
}
