import { getDb } from "@/db/connection";
import { buildCsvDownload } from "@/lib/utils";
import { handleError, requireClinicPermission } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";

export async function GET() {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "view");
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT p.full_name, p.phone, p.status, p.lead_source, p.data_source, p.last_visit_at, p.next_follow_up_at, p.created_at, u.full_name as staff
         FROM patients p LEFT JOIN users u ON u.id = p.assigned_staff_id
         WHERE p.clinic_id = ? ORDER BY p.created_at DESC`,
      )
      .all(clinicId) as Array<Record<string, unknown>>;

    const csv = buildCsvDownload(
      ["نام بیمار", "موبایل", "وضعیت", "منبع جذب", "منبع داده", "کارشناس مسئول", "آخرین مراجعه", "پیگیری بعدی", "تاریخ ثبت"],
      rows.map((r) => [r.full_name, r.phone, r.status, r.lead_source, r.data_source, r.staff ?? "", r.last_visit_at ?? "", r.next_follow_up_at ?? "", r.created_at]),
    );

    logAudit({
      clinicId,
      user,
      action: "patients.export",
      category: "patients",
      entityType: "patient",
      summary: `دریافت خروجی CSV از ${rows.length} پرونده بیمار`,
      severity: "sensitive",
    });

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="clinicflow-patients.csv"`,
      },
    });
  } catch (err) {
    return handleError(err);
  }
}
