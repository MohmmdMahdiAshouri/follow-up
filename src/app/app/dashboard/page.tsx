"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpLeft,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  RefreshCw,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DashboardPageSkeleton } from "@/components/skeletons";
import { apiGet } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { getDictionary } from "@/lib/i18n";
import { formatNumber } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { DashboardPayload } from "@/types/domain";

const TONE_BORDER: Record<string, string> = {
  default: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  info: "text-info",
};

export default function DashboardPage() {
  const { user, locale, calendar } = useAppStore();
  const dict = getDictionary(locale);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [rangeDays, setRangeDays] = useState("30");
  const [source, setSource] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<DashboardPayload>(
        `/api/dashboard?rangeDays=${rangeDays}&source=${source}`,
      );
      if ((res.data as unknown as { redirect?: string }).redirect) {
        return;
      }
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [rangeDays, source]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading || !data) {
    return <DashboardPageSkeleton />;
  }

  const completedSetupCount = data.setupChecklist.filter((i) => i.done).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          user?.roleKey === "receptionist"
            ? locale === "fa" ? "میز کار پذیرش و پیگیری" : "Receptionist Workspace"
            : user?.roleKey === "doctor"
              ? locale === "fa" ? "میز کار پزشک" : "Doctor Workspace"
              : locale === "fa" ? "داشبورد مدیریت کلینیک" : "Clinic Dashboard"
        }
        description={
          locale === "fa"
            ? `آخرین به‌روزرسانی: ${formatClinicDate(data.lastUpdatedAt, { locale, calendar, withTime: true })} — منابع داده: ${data.dataSources.join("، ") || "دستی"}`
            : `Last updated: ${formatClinicDate(data.lastUpdatedAt, { locale, calendar, withTime: true })}`
        }
        breadcrumbs={[{ label: dict.nav.dashboard }]}
        actions={
          <>
            <select
              aria-label="بازه زمانی"
              value={rangeDays}
              onChange={(e) => setRangeDays(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs text-foreground"
            >
              <option value="7">{locale === "fa" ? "۷ روز گذشته" : "Last 7 days"}</option>
              <option value="30">{locale === "fa" ? "۳۰ روز گذشته" : "Last 30 days"}</option>
              <option value="90">{locale === "fa" ? "۹۰ روز گذشته" : "Last 90 days"}</option>
            </select>
            <select
              aria-label="منبع داده"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs text-foreground"
            >
              <option value="all">{locale === "fa" ? "همه منابع داده" : "All sources"}</option>
              <option value="manual">{dict.status.dataSource.manual}</option>
              <option value="quick_visit">{dict.status.dataSource.quick_visit}</option>
              <option value="excel_import">{dict.status.dataSource.excel_import}</option>
              <option value="csv_import">{dict.status.dataSource.csv_import}</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" asChild>
              <Link href="/app/patients/new">
                <UserPlus className="h-3.5 w-3.5" />
                {locale === "fa" ? "بیمار جدید" : "New Patient"}
              </Link>
            </Button>
          </>
        }
      />

      {/* Clickable KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.kpis.map((kpi) => (
          <Link
            key={kpi.key}
            href={kpi.href}
            className="group rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-surface-elevated"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                {locale === "fa" ? kpi.label : kpi.labelEn}
              </p>
              <ArrowUpLeft className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-x-0.5 ltr:rotate-90" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={`text-2xl font-bold cf-nums ${TONE_BORDER[kpi.tone ?? "default"]}`}>
                {formatNumber(kpi.value, locale)}
                {kpi.format === "percent" ? (locale === "fa" ? "٪" : "%") : ""}
              </span>
              {kpi.isEstimate && <Badge variant="muted" className="text-[10px]">برآورد</Badge>}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{kpi.hint}</p>
          </Link>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-primary" />
                {locale === "fa" ? "روند فعالیت‌های عملیاتی (۷ روز اخیر)" : "Operational Activity (7 Days)"}
              </CardTitle>
              <CardDescription>
                {locale === "fa" ? "نوبت‌ها، پیگیری‌های تکمیل‌شده و بیماران جدید" : "Appointments, completed follow-ups, and new patients"}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trendSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    tickFormatter={(v: string) => formatClinicDate(v, { locale, calendar, pattern: "MM/dd" })}
                  />
                  <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      color: "var(--popover-foreground)",
                      fontSize: 12,
                      borderRadius: 8,
                    }}
                  />
                  <Area type="monotone" dataKey="appointments" name="نوبت‌ها" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.18} strokeWidth={2} />
                  <Area type="monotone" dataKey="completedFollowUps" name="پیگیری انجام‌شده" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.18} strokeWidth={2} />
                  <Area type="monotone" dataKey="newPatients" name="بیمار جدید" stroke="var(--chart-3)" fill="var(--chart-3)" fillOpacity={0.14} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{locale === "fa" ? "توزیع وضعیت پیگیری‌ها" : "Follow-up Breakdown"}</CardTitle>
            <CardDescription>{locale === "fa" ? "معوق بر اساس سررسید محاسبه می‌شود" : "Overdue is computed from due date"}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.followUpBreakdown} layout="vertical" margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                  <YAxis type="category" dataKey="label" width={90} tick={{ fill: "var(--foreground)", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      color: "var(--popover-foreground)",
                      fontSize: 12,
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="count" name="تعداد" radius={[0, 4, 4, 0]}>
                    {data.followUpBreakdown.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Operational Queues */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-warning" />
              {locale === "fa" ? "صف پیگیری‌های فوری و معوق" : "Urgent & Overdue Follow-ups"}
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/app/follow-ups/overdue">{locale === "fa" ? "مشاهده همه" : "View all"}</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {data.urgentFollowUps.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">پیگیری فوری یا معوقی وجود ندارد.</p>
            ) : (
              data.urgentFollowUps.map((fu) => (
                <Link
                  key={fu.id}
                  href={`/app/follow-ups/${fu.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium text-foreground">{fu.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {fu.patientName} — {fu.assignedToName ?? "بدون مسئول"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground cf-nums">
                      {formatClinicDate(fu.dueDate, { locale, calendar })}
                    </span>
                    <StatusBadge domain="followUp" value={fu.status} isOverdue={fu.isOverdue} />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Setup Checklist */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{locale === "fa" ? "چک‌لیست راه‌اندازی کلینیک" : "Setup Checklist"}</CardTitle>
              <Badge variant="success" className="cf-nums">
                {formatNumber(completedSetupCount, locale)}/{formatNumber(data.setupChecklist.length, locale)}
              </Badge>
            </div>
            <CardDescription>{locale === "fa" ? "اتصال پیامک و ایمپورت اختیاری هستند." : "SMS and import are optional."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.setupChecklist.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="flex items-center gap-2 rounded-md border border-border p-2.5 text-xs transition-colors hover:bg-muted/50"
              >
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className={item.done ? "text-muted-foreground line-through" : "text-foreground font-medium"}>
                  {item.label}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Today's Appointments + Automation Failures */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-primary" />
              {locale === "fa" ? "نوبت‌های امروز" : "Today's Appointments"}
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/app/appointments/calendar">{dict.nav.calendar}</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {data.todayAppointments.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">نوبتی برای امروز ثبت نشده است.</p>
            ) : (
              data.todayAppointments.map((apt) => (
                <Link
                  key={apt.id}
                  href={`/app/appointments/${apt.id}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{apt.patientName}</p>
                    <p className="text-xs text-muted-foreground">{apt.specialistName ?? "—"} — {apt.room ?? "اتاق نامشخص"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-foreground cf-nums" dir="ltr">{apt.startTime}</span>
                    <StatusBadge domain="appointment" value={apt.status} />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-destructive" />
              {locale === "fa" ? "خطاهای اخیر اتوماسیون" : "Recent Automation Failures"}
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/app/automation/history">{dict.nav.automationHistory}</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {data.recentAutomationFailures.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">همه اتوماسیون‌ها بدون خطا اجرا شده‌اند.</p>
            ) : (
              data.recentAutomationFailures.map((ex) => (
                <Link
                  key={ex.id}
                  href="/app/automation/history"
                  className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{ex.ruleName}</p>
                    <p className="truncate text-xs text-muted-foreground">{ex.patientName ?? "—"} — {ex.failureReason ?? ""}</p>
                  </div>
                  <StatusBadge domain="automation" value={ex.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
