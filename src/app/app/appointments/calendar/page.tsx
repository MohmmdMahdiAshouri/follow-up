"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/skeletons";
import { apiGet } from "@/lib/api-client";
import { formatClinicDate, todayIsoDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { Appointment } from "@/types/domain";

export default function AppointmentCalendarPage() {
  const { locale, calendar } = useAppStore();
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [anchor, setAnchor] = useState(todayIsoDate());
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void apiGet<Appointment[]>("/api/appointments?pageSize=100")
      .then((res) => setItems(res.data))
      .finally(() => setLoading(false));
  }, []);

  const shiftDays = (days: number) => {
    const d = new Date(`${anchor}T12:00:00`);
    d.setDate(d.getDate() + days);
    setAnchor(d.toISOString().slice(0, 10));
  };

  const dayList = (() => {
    const base = new Date(`${anchor}T12:00:00`);
    const count = view === "day" ? 1 : view === "week" ? 7 : 28;
    const startOffset = view === "month" ? -10 : 0;
    return Array.from({ length: count }, (_, i) => {
      const d = new Date(base.getTime());
      d.setDate(d.getDate() + startOffset + i);
      return d.toISOString().slice(0, 10);
    });
  })();

  return (
    <div className="space-y-4">
      <PageHeader
        title="تقویم نوبت‌دهی"
        description="نمایش روزانه، هفتگی و ماهانه نوبت‌ها با نمایش هشدار تداخل زمانی."
        breadcrumbs={[
          { label: "داشبورد", href: "/app/dashboard" },
          { label: "نوبت‌ها", href: "/app/appointments" },
          { label: "تقویم" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={view} onValueChange={(v) => setView(v as "day" | "week" | "month")}>
              <TabsList>
                <TabsTrigger value="day">روزانه</TabsTrigger>
                <TabsTrigger value="week">هفتگی</TabsTrigger>
                <TabsTrigger value="month">ماهانه</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant="outline" size="icon-sm" onClick={() => shiftDays(view === "day" ? -1 : -7)} aria-label="قبلی">
              <ChevronRight className="h-4 w-4 ltr:rotate-180" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAnchor(todayIsoDate())}>امروز</Button>
            <Button variant="outline" size="icon-sm" onClick={() => shiftDays(view === "day" ? 1 : 7)} aria-label="بعدی">
              <ChevronLeft className="h-4 w-4 ltr:rotate-180" />
            </Button>
          </div>
        }
      />

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : (
        <div
          className={
            view === "day"
              ? "grid grid-cols-1 gap-3"
              : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
          }
        >
          {dayList.map((iso) => {
            const dayApts = items.filter((a) => a.date === iso);
            const isToday = iso === todayIsoDate();
            return (
              <Card key={iso} className={`min-h-36 p-3 space-y-2 ${isToday ? "border-primary" : ""}`}>
                <div className="flex items-center justify-between border-b border-border pb-1.5 text-xs">
                  <span className={`font-semibold cf-nums ${isToday ? "text-primary" : "text-foreground"}`}>
                    {formatClinicDate(iso, { locale, calendar, pattern: "MM/dd" })}
                  </span>
                  <span className="text-[11px] text-muted-foreground cf-nums">{dayApts.length} نوبت</span>
                </div>
                <div className="space-y-1.5">
                  {dayApts.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-muted-foreground">—</p>
                  ) : (
                    dayApts.map((apt) => (
                      <Link
                        key={apt.id}
                        href={`/app/appointments/${apt.id}`}
                        className="block rounded-md border border-border bg-background p-2 text-xs hover:border-primary/50"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-semibold text-primary cf-nums" dir="ltr">{apt.startTime}</span>
                          {apt.hasConflict && <AlertTriangle className="h-3.5 w-3.5 text-warning" />}
                        </div>
                        <p className="mt-0.5 truncate font-medium text-foreground">{apt.patientName}</p>
                        <div className="mt-1">
                          <StatusBadge domain="appointment" value={apt.status} />
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
