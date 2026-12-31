import { getDb } from "@/db/connection";
import { handleError, ok, requireClinicPermission } from "@/server/api-helpers";
import { computeDashboardPayload } from "@/server/kpi";

export async function GET(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("reports", "view");
    const url = new URL(req.url);
    const rangeDays = Number(url.searchParams.get("rangeDays") ?? 30) || 30;
    const staffId = url.searchParams.get("staffId") ?? "all";
    const source = url.searchParams.get("source") ?? "all";

    const dashboard = computeDashboardPayload(user, { rangeDays, staffId, source });
    const db = getDb();

    const patientByStatus = db
      .prepare("SELECT status, COUNT(*) as count FROM patients WHERE clinic_id = ? GROUP BY status")
      .all(clinicId) as Array<{ status: string; count: number }>;

    const serviceUsage = db
      .prepare(
        `SELECT s.name as serviceName, COUNT(sr.id) as totalRecords,
                SUM(CASE WHEN sr.status = 'completed' THEN 1 ELSE 0 END) as completedRecords
         FROM services s LEFT JOIN service_records sr ON sr.service_id = s.id
         WHERE s.clinic_id = ?
         GROUP BY s.id ORDER BY totalRecords DESC`,
      )
      .all(clinicId) as Array<{ serviceName: string; totalRecords: number; completedRecords: number }>;

    const commByStatus = db
      .prepare("SELECT channel, delivery_status as status, COUNT(*) as count FROM communications WHERE clinic_id = ? GROUP BY channel, delivery_status")
      .all(clinicId) as Array<{ channel: string; status: string; count: number }>;

    const followUpByCategory = db
      .prepare("SELECT category, COUNT(*) as count FROM follow_ups WHERE clinic_id = ? GROUP BY category")
      .all(clinicId) as Array<{ category: string; count: number }>;

    return ok({
      summary: dashboard.kpis,
      trendSeries: dashboard.trendSeries,
      staffWorkload: dashboard.staffWorkload,
      patientByStatus,
      serviceUsage,
      commByStatus,
      followUpByCategory,
      lastUpdatedAt: dashboard.lastUpdatedAt,
      dataNote: "درآمد واقعی کلینیک در نسخه MVP محاسبه نمی‌شود (ماژول حسابداری/صندوق وجود ندارد). شاخص‌های نرخ احیا و تبدیل بر اساس سوابق عملیاتی ثبت‌شده محاسبه شده‌اند.",
    });
  } catch (err) {
    return handleError(err);
  }
}
