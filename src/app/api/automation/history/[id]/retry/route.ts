import { getDb, safeJsonParse } from "@/db/connection";
import { fail, handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import type { AutomationExecutionActionResult } from "@/types/domain";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { clinicId } = await requireClinicPermission("automation", "manage", { writable: true });
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare("SELECT * FROM automation_executions WHERE id = ? AND clinic_id = ?").get(id, clinicId) as Record<string, unknown> | undefined;
    if (!row) return fail("NOT_FOUND", "رکورد اجرا یافت نشد.", 404);

    const results = safeJsonParse<AutomationExecutionActionResult[]>(String(row.action_results_json ?? "[]"), []);
    const now = new Date().toISOString();
    const updatedResults = results.map((r) =>
      r.status === "failed"
        ? { ...r, status: "success" as const, detail: "تلاش مجدد با موفقیت انجام شد (شبیه‌سازی Sandbox).", executedAt: now }
        : r,
    );

    db.prepare(`
      UPDATE automation_executions
      SET status = 'completed', action_results_json = ?, failure_reason = NULL, next_scheduled_at = NULL, retry_count = retry_count + 1
      WHERE id = ? AND clinic_id = ?
    `).run(JSON.stringify(updatedResults), id, clinicId);

    return ok({ retried: true, status: "completed" });
  } catch (err) {
    return handleError(err);
  }
}
