import { getDb } from "@/db/connection";
import { todayIsoDate } from "@/lib/date";
import { mapAppointment, mapAutomationExecution, mapFollowUp, mapImportJob, mapPatient } from "@/server/mappers";
import type { DashboardKpi, DashboardPayload, SessionUser } from "@/types/domain";

const SUCCESS_OUTCOMES = new Set(["successfully_contacted", "appointment_booked", "treatment_accepted"]);

export function computeDashboardPayload(
  user: SessionUser,
  filters: { rangeDays?: number; staffId?: string; source?: string; status?: string },
): DashboardPayload {
  const db = getDb();
  const clinicId = user.clinicId!;
  const now = new Date();
  const rangeDays = filters.rangeDays ?? 30;
  const cutoffIso = new Date(now.getTime() - rangeDays * 86400_000).toISOString();
  const today = todayIsoDate();

  const patientParams: (string | number)[] = [clinicId];
  let patientWhere = "clinic_id = ? AND status != 'archived'";
  if (filters.staffId && filters.staffId !== "all") {
    patientWhere += " AND assigned_staff_id = ?";
    patientParams.push(filters.staffId);
  }
  if (filters.source && filters.source !== "all") {
    patientWhere += " AND data_source = ?";
    patientParams.push(filters.source);
  }
  if (user.roleKey === "doctor") {
    patientWhere += " AND (assigned_staff_id = ? OR id IN (SELECT patient_id FROM appointments WHERE specialist_id = ?))";
    patientParams.push(user.id, user.id);
  }

  const allPatients = db
    .prepare(`SELECT * FROM patients WHERE ${patientWhere} ORDER BY created_at DESC`)
    .all(...patientParams) as Record<string, unknown>[];

  const totalPatients = allPatients.length;
  const newPatients = allPatients.filter((p) => String(p.created_at) >= cutoffIso).length;

  const fuRows = db
    .prepare(
      `SELECT f.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as assigned_to_name, s.name as related_service_name
       FROM follow_ups f
       LEFT JOIN patients p ON p.id = f.patient_id
       LEFT JOIN users u ON u.id = f.assigned_to_id
       LEFT JOIN services s ON s.id = f.related_service_id
       WHERE f.clinic_id = ?
       ORDER BY f.due_date ASC`,
    )
    .all(clinicId) as Record<string, unknown>[];

  const scopedFuRows =
    user.roleKey === "receptionist" || user.roleKey === "doctor"
      ? fuRows.filter((r) => String(r.assigned_to_id ?? "") === user.id)
      : filters.staffId && filters.staffId !== "all"
        ? fuRows.filter((r) => String(r.assigned_to_id ?? "") === filters.staffId)
        : fuRows;

  const filteredFuRows =
    filters.status && filters.status !== "all"
      ? scopedFuRows.filter((r) => String(r.status) === filters.status)
      : scopedFuRows;

  const followUps = filteredFuRows.map(mapFollowUp);
  const pendingFollowUps = followUps.filter((f) => f.status === "pending" || f.status === "in_progress").length;
  const overdueFollowUps = followUps.filter((f) => f.isOverdue).length;
  const completedFollowUps = followUps.filter((f) => f.status === "completed").length;

  // Contact success rate: successful communication outcomes / recorded contact attempts
  const recordedAttempts = followUps.filter((f) => f.outcome && f.outcome !== "not_applicable");
  const successfulContacts = recordedAttempts.filter((f) => f.outcome && SUCCESS_OUTCOMES.has(f.outcome)).length;
  const contactSuccessRate = recordedAttempts.length > 0 ? Math.round((successfulContacts / recordedAttempts.length) * 100) : 0;

  // Appointment conversion: eligible follow-ups resulting in appointments
  const appointmentConverted = followUps.filter((f) => f.outcome === "appointment_booked").length;
  const appointmentConversionRate = recordedAttempts.length > 0 ? Math.round((appointmentConverted / recordedAttempts.length) * 100) : 0;

  // Reactivated patients
  const reactivatedTargets = followUps.filter((f) => f.category === "patient_reactivation");
  const reactivatedCount = reactivatedTargets.filter((f) => f.outcome === "appointment_booked" || f.outcome === "treatment_accepted").length;
  const reactivationRate = reactivatedTargets.length > 0 ? Math.round((reactivatedCount / reactivatedTargets.length) * 100) : 0;

  const aptRows = db
    .prepare(
      `SELECT a.*, p.full_name as patient_name, p.phone as patient_phone, u.full_name as specialist_name
       FROM appointments a
       LEFT JOIN patients p ON p.id = a.patient_id
       LEFT JOIN users u ON u.id = a.specialist_id
       WHERE a.clinic_id = ? AND a.date >= ?
       ORDER BY a.date ASC, a.start_time ASC`,
    )
    .all(clinicId, today) as Record<string, unknown>[];

  const todayAppointments = aptRows
    .filter((a) => String(a.date) === today && (user.roleKey !== "doctor" || String(a.specialist_id) === user.id))
    .map(mapAppointment);

  const staffRows = db
    .prepare("SELECT id, full_name, role_key FROM users WHERE clinic_id = ? AND is_active = 1")
    .all(clinicId) as Array<{ id: string; full_name: string; role_key: string }>;

  const staffWorkload = staffRows.map((s) => {
    const owned = fuRows.filter((f) => String(f.assigned_to_id) === s.id).map(mapFollowUp);
    const attempts = owned.filter((f) => f.outcome && f.outcome !== "not_applicable");
    const successes = attempts.filter((f) => f.outcome && SUCCESS_OUTCOMES.has(f.outcome)).length;
    return {
      staffId: s.id,
      name: s.full_name,
      pending: owned.filter((f) => f.status === "pending" || f.status === "in_progress").length,
      overdue: owned.filter((f) => f.isOverdue).length,
      completed: owned.filter((f) => f.status === "completed").length,
      contactSuccessRate: attempts.length > 0 ? Math.round((successes / attempts.length) * 100) : 0,
    };
  });

  const failedExecRows = db
    .prepare(
      `SELECT e.*, p.full_name as patient_name
       FROM automation_executions e
       LEFT JOIN patients p ON p.id = e.patient_id
       WHERE e.clinic_id = ? AND e.status IN ('failed','partial_failure')
       ORDER BY e.executed_at DESC LIMIT 5`,
    )
    .all(clinicId) as Record<string, unknown>[];

  const recentImportRows = db
    .prepare(
      `SELECT j.*, u.full_name as created_by_name
       FROM import_jobs j
       LEFT JOIN users u ON u.id = j.created_by_id
       WHERE j.clinic_id = ?
       ORDER BY j.created_at DESC LIMIT 4`,
    )
    .all(clinicId) as Record<string, unknown>[];

  const sourcesRaw = db
    .prepare("SELECT DISTINCT data_source FROM patients WHERE clinic_id = ?")
    .all(clinicId) as Array<{ data_source: string }>;

  const kpis: DashboardKpi[] =
    user.roleKey === "receptionist"
      ? [
          { key: "my_pending", label: "وظایف پیگیری من", labelEn: "My Pending Tasks", value: pendingFollowUps, format: "number", hint: "پیگیری‌های باز ارجاع‌شده به شما", href: "/app/follow-ups/my-tasks", tone: "info" },
          { key: "my_overdue", label: "معوقه‌های من", labelEn: "My Overdue", value: overdueFollowUps, format: "number", hint: "سررسید گذشته و نیازمند تماس فوری", href: "/app/follow-ups/overdue", tone: "destructive" },
          { key: "today_calls", label: "پیگیری‌های امروز", labelEn: "Today's Tasks", value: followUps.filter((f) => f.dueDate.slice(0, 10) === today).length, format: "number", hint: "تماس‌ها و یادآوری‌های امروز", href: "/app/follow-ups/today", tone: "warning" },
          { key: "contact_rate", label: "نرخ تماس موفق", labelEn: "Contact Success Rate", value: contactSuccessRate, format: "percent", hint: "تماس‌های موفق ÷ کل تلاش‌های ثبت‌شده", href: "/app/reports", tone: "success" },
        ]
      : user.roleKey === "doctor"
        ? [
            { key: "today_apts", label: "نوبت‌های امروز من", labelEn: "My Schedule Today", value: todayAppointments.length, format: "number", hint: "ویزیت‌های ثبت‌شده امروز", href: "/app/appointments/calendar", tone: "info" },
            { key: "my_patients", label: "بیماران تحت نظر", labelEn: "My Patients", value: totalPatients, format: "number", hint: "پرونده‌های فعال مرتبط با شما", href: "/app/patients", tone: "default" },
            { key: "my_follow_ups", label: "پیگیری‌های ارجاع‌شده", labelEn: "Assigned Follow-ups", value: pendingFollowUps, format: "number", hint: "پیگیری‌های بالینی باز", href: "/app/follow-ups/my-tasks", tone: "warning" },
            { key: "pending_clinical", label: "رکوردهای نیازمند تایید", labelEn: "Pending Clinical Review", value: (db.prepare("SELECT COUNT(*) as cnt FROM service_records WHERE clinic_id = ? AND provider_id = ? AND status IN ('planned','in_progress')").get(clinicId, user.id) as { cnt: number }).cnt, format: "number", hint: "درمان‌های ناتمام یا در حال انجام", href: "/app/visits", tone: "destructive" },
          ]
        : [
            { key: "total_patients", label: "کل بیماران فعال", labelEn: "Total Patients", value: totalPatients, format: "number", hint: "پرونده‌های غیربایگانی‌شده", href: "/app/patients", tone: "default" },
            { key: "new_patients", label: `بیماران جدید (${rangeDays} روز)`, labelEn: "New Patients", value: newPatients, format: "number", hint: "ثبت‌شده در بازه انتخابی", href: "/app/patients", tone: "info" },
            { key: "pending_fu", label: "پیگیری‌های در انتظار", labelEn: "Pending Follow-ups", value: pendingFollowUps, format: "number", hint: "باز و در حال پیگیری", href: "/app/follow-ups", tone: "warning" },
            { key: "overdue_fu", label: "پیگیری‌های معوق", labelEn: "Overdue Follow-ups", value: overdueFollowUps, format: "number", hint: "سررسید گذشته و بدون تکمیل", href: "/app/follow-ups/overdue", tone: "destructive" },
            { key: "completed_fu", label: "پیگیری‌های تکمیل‌شده", labelEn: "Completed Follow-ups", value: completedFollowUps, format: "number", hint: "وظایف بسته‌شده با وضعیت انجام‌شده", href: "/app/follow-ups", tone: "success" },
            { key: "reactivated", label: "نرخ احیای بیمار", labelEn: "Reactivation Rate", value: reactivationRate, format: "percent", hint: `${reactivatedCount} از ${reactivatedTargets.length} هدف احیا (برآورد عملیاتی)`, href: "/app/reports", tone: "success", isEstimate: true },
            { key: "contact_rate", label: "نرخ تماس موفق", labelEn: "Contact Success Rate", value: contactSuccessRate, format: "percent", hint: "تماس‌های موفق ÷ تلاش‌های ثبت‌شده", href: "/app/reports", tone: "info" },
            { key: "apt_conversion", label: "تبدیل به نوبت", labelEn: "Appointment Conversion", value: appointmentConversionRate, format: "percent", hint: "پیگیری‌های منجر به ثبت نوبت", href: "/app/reports", tone: "default" },
          ];

  const followUpBreakdown = [
    { status: "pending", label: "در انتظار", count: followUps.filter((f) => f.status === "pending" && !f.isOverdue).length, fill: "var(--chart-3)" },
    { status: "overdue", label: "معوق", count: overdueFollowUps, fill: "var(--chart-5)" },
    { status: "in_progress", label: "در حال پیگیری", count: followUps.filter((f) => f.status === "in_progress").length, fill: "var(--chart-1)" },
    { status: "completed", label: "تکمیل‌شده", count: completedFollowUps, fill: "var(--chart-2)" },
  ];

  // Deterministic 7-bucket operational trend anchored on clinic records
  const trendSeries = Array.from({ length: 7 }, (_, i) => {
    const dayDate = new Date(now.getTime() - (6 - i) * 86400_000);
    const iso = dayDate.toISOString().slice(0, 10);
    const patCount = allPatients.filter((p) => String(p.created_at).slice(0, 10) === iso).length;
    const fuDone = followUps.filter((f) => f.completedAt?.slice(0, 10) === iso).length;
    const aptCount = (db.prepare("SELECT COUNT(*) as cnt FROM appointments WHERE clinic_id = ? AND date = ?").get(clinicId, iso) as { cnt: number }).cnt;
    const reactCount = followUps.filter((f) => f.category === "patient_reactivation" && f.completedAt?.slice(0, 10) === iso).length;
    return {
      date: iso,
      newPatients: patCount,
      completedFollowUps: fuDone,
      appointments: aptCount,
      reactivated: reactCount,
    };
  });

  const clinicRow = db.prepare("SELECT onboarding_completed FROM clinics WHERE id = ?").get(clinicId) as { onboarding_completed: number } | undefined;
  const provRow = db.prepare("SELECT is_configured FROM sms_providers WHERE clinic_id = ?").get(clinicId) as { is_configured: number } | undefined;
  const serviceCount = (db.prepare("SELECT COUNT(*) as cnt FROM services WHERE clinic_id = ?").get(clinicId) as { cnt: number }).cnt;
  const staffCount = staffRows.length;
  const ruleCount = (db.prepare("SELECT COUNT(*) as cnt FROM automation_rules WHERE clinic_id = ? AND status = 'active'").get(clinicId) as { cnt: number }).cnt;

  const setupChecklist = [
    { key: "profile", label: "تکمیل مشخصات و ساعات کاری کلینیک", done: Boolean(clinicRow?.onboarding_completed), href: "/app/settings/profile" },
    { key: "services", label: "تعریف حداقل یک خدمت در کاتالوگ", done: serviceCount > 0, href: "/app/services" },
    { key: "staff", label: "دعوت یا ثبت اعضای تیم کلینیک", done: staffCount > 1, href: "/app/staff" },
    { key: "automation", label: "فعال‌سازی اولین قانون اتوماسیون", done: ruleCount > 0, href: "/app/automation" },
    { key: "sms", label: "تنظیم درگاه پیامک (اختیاری)", done: Boolean(provRow?.is_configured), href: "/app/communications/providers" },
    { key: "import", label: "ورود داده‌های قبلی از اکسل/CSV (اختیاری)", done: recentImportRows.length > 0, href: "/app/import" },
  ];

  return {
    roleKey: user.roleKey,
    lastUpdatedAt: now.toISOString(),
    dataSources: sourcesRaw.map((s) => s.data_source),
    setupChecklist,
    kpis,
    trendSeries,
    followUpBreakdown,
    staffWorkload,
    todayAppointments,
    urgentFollowUps: followUps.filter((f) => f.isOverdue || f.priority === "urgent" || f.dueDate.slice(0, 10) === today).slice(0, 6),
    recentAutomationFailures: failedExecRows.map(mapAutomationExecution),
    recentImports: recentImportRows.map(mapImportJob),
    recentPatients: allPatients.slice(0, 5).map(mapPatient),
  };
}
