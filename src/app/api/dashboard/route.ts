import { handleError, ok, requireApiAuth } from "@/server/api-helpers";
import { computeDashboardPayload } from "@/server/kpi";

export async function GET(req: Request) {
  try {
    const user = await requireApiAuth();
    if (!user.clinicId) {
      return ok({ redirect: "/platform/dashboard" });
    }
    const url = new URL(req.url);
    const rangeDays = Number(url.searchParams.get("rangeDays") ?? 30) || 30;
    const staffId = url.searchParams.get("staffId") ?? "all";
    const source = url.searchParams.get("source") ?? "all";
    const status = url.searchParams.get("status") ?? "all";

    const payload = computeDashboardPayload(user, { rangeDays, staffId, source, status });
    return ok(payload);
  } catch (err) {
    return handleError(err);
  }
}
