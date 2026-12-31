"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardPageSkeleton } from "@/components/skeletons";
import { apiGet } from "@/lib/api-client";
import { getDictionary } from "@/lib/i18n";
import { formatNumber } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { DashboardKpi } from "@/types/domain";

interface ReportsPayload {
  summary: DashboardKpi[];
  staffWorkload: { staffId: string; name: string; pending: number; overdue: number; completed: number; contactSuccessRate: number }[];
  serviceUsage: { serviceName: string; totalRecords: number; completedRecords: number }[];
  patientByStatus: { status: string; count: number }[];
  followUpByCategory: { category: string; count: number }[];
  dataNote: string;
}

export default function ReportsPage() {
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [rangeDays, setRangeDays] = useState("30");

  useEffect(() => {
    setData(null);
    void apiGet<ReportsPayload>(`/api/reports?rangeDays=${rangeDays}`).then((res) => setData(res.data));
  }, [rangeDays]);

  if (!data) return <DashboardPageSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="گزارش‌ها و تحلیل عملکرد"
        description="تعاریف یکپارچه شاخص‌های کلینیک و عملکرد کارکنان."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "گزارش‌ها" }]}
        actions={
          <select value={rangeDays} onChange={(e) => setRangeDays(e.target.value)} className="h-9 rounded-md border border-input bg-card px-2.5 text-xs">
            <option value="7">۷ روز گذشته</option>
            <option value="30">۳۰ روز گذشته</option>
            <option value="90">۹۰ روز گذشته</option>
          </select>
        }
      />

      <Alert variant="info">
        <Info className="h-4 w-4" />
        <AlertDescription>{data.dataNote}</AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.summary.slice(0, 4).map((kpi) => (
          <Card key={kpi.key} className="p-4">
            <p className="text-xs text-muted-foreground">{kpi.label}</p>
            <p className="mt-2 text-2xl font-bold cf-nums">
              {formatNumber(kpi.value, locale)}{kpi.format === "percent" ? "٪" : ""}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">{kpi.hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>عملکرد تیم در پیگیری‌ها</CardTitle>
            <CardDescription>تعداد پیگیری‌های در انتظار، معوق و تکمیل‌شده به تفکیک کارشناس</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.staffWorkload}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "var(--popover)", borderColor: "var(--border)", fontSize: 12 }} />
                <Bar dataKey="completed" name="تکمیل‌شده" fill="var(--chart-2)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="pending" name="باز" fill="var(--chart-3)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="overdue" name="معوق" fill="var(--chart-5)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>فراوانی خدمات ثبت‌شده</CardTitle>
            <CardDescription>مقایسه کل سوابق خدمت با موارد تکمیل‌شده</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.serviceUsage} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                <YAxis type="category" dataKey="serviceName" width={110} tick={{ fill: "var(--foreground)", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "var(--popover)", borderColor: "var(--border)", fontSize: 12 }} />
                <Bar dataKey="totalRecords" name="کل سوابق" fill="var(--chart-1)" radius={[0, 3, 3, 0]} />
                <Bar dataKey="completedRecords" name="تکمیل‌شده" fill="var(--chart-2)" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>توزیع دسته‌بندی پیگیری‌ها</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.followUpByCategory.map((c) => (
            <div key={c.category} className="rounded-md border border-border p-3 text-xs flex justify-between">
              <span>{dict.status.followUpCategory[c.category as keyof typeof dict.status.followUpCategory] ?? c.category}</span>
              <strong className="cf-nums">{c.count}</strong>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
