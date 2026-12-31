import { getDb } from "@/db/connection";
import { handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { mapAuditLog } from "@/server/mappers";

export async function GET(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("staff", "view");
    const url = new URL(req.url);
    const severity = url.searchParams.get("severity") ?? "";
    const where = ["clinic_id = ?"];
    const params: string[] = [clinicId];
    if (severity && severity !== "all") { where.push("severity = ?"); params.push(severity); }
    const rows = getDb()
      .prepare(`SELECT * FROM audit_logs WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT 100`)
      .all(...params) as Record<string, unknown>[];
    return ok(rows.map(mapAuditLog));
  } catch (err) {
    return handleError(err);
  }
}
