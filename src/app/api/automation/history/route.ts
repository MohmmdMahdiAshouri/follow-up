import { getDb } from "@/db/connection";
import { handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapAutomationExecution } from "@/server/mappers";

export async function GET(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("automation", "view");
    const url = new URL(req.url);
    const status = url.searchParams.get("status") ?? "";
    const db = getDb();
    const where = ["e.clinic_id = ?"];
    const params: string[] = [clinicId];
    if (status && status !== "all") { where.push("e.status = ?"); params.push(status); }

    const rows = db
      .prepare(
        `SELECT e.*, p.full_name as patient_name
         FROM automation_executions e LEFT JOIN patients p ON p.id = e.patient_id
         WHERE ${where.join(" AND ")}
         ORDER BY e.executed_at DESC LIMIT 100`,
      )
      .all(...params) as Record<string, unknown>[];

    return ok(rows.map(mapAutomationExecution));
  } catch (err) {
    return handleError(err);
  }
}
