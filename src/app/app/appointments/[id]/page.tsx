"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ActivityTimeline } from "@/components/shared/activity-timeline";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { ActivityEvent, Appointment } from "@/types/domain";

export default function AppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { locale, calendar } = useAppStore();
  const [apt, setApt] = useState<Appointment | null>(null);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{ appointment: Appointment; activities: ActivityEvent[] }>(`/api/appointments/${id}`);
      setApt(res.data.appointment);
      setActivities(res.data.activities);
      setNewDate(res.data.appointment.date);
      setNewTime(res.data.appointment.startTime);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (status: Appointment["status"]) => {
    try {
      await apiPatch(`/api/appointments/${id}`, { status });
      toast.success("وضعیت نوبت به‌روزرسانی شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تغییر وضعیت");
    }
  };

  const reschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPatch(`/api/appointments/${id}`, { date: newDate, startTime: newTime });
      toast.success("زمان نوبت جابه‌جا شد و در تاریخچه رویدادها ثبت گردید.");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در جابه‌جایی");
    }
  };

  if (loading || !apt) return <ProfileSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`نوبت ${apt.patientName}`}
        description={`${formatClinicDate(apt.date, { locale, calendar })} — ${apt.startTime} تا ${apt.endTime}`}
        breadcrumbs={[
          { label: "داشبورد", href: "/app/dashboard" },
          { label: "نوبت‌ها", href: "/app/appointments" },
          { label: apt.patientName ?? id },
        ]}
        actions={
          <>
            <StatusBadge domain="appointment" value={apt.status} />
            <Button variant="outline" size="sm" asChild>
              <Link href={`/app/visits/new?patientId=${apt.patientId}&appointmentId=${apt.id}`}>ثبت ویزیت از این نوبت</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>جزئیات و تغییر وضعیت</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div><p className="text-muted-foreground">بیمار</p><Link href={`/app/patients/${apt.patientId}`} className="font-semibold text-primary hover:underline">{apt.patientName}</Link></div>
              <div><p className="text-muted-foreground">متخصص</p><p className="font-semibold">{apt.specialistName ?? "—"}</p></div>
              <div><p className="text-muted-foreground">خدمات</p><p className="font-semibold">{apt.serviceNames?.join("، ") || "—"}</p></div>
              <div><p className="text-muted-foreground">اتاق / منبع</p><p className="font-semibold">{apt.room ?? "—"} | {apt.dataSource}</p></div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button size="sm" variant="outline" onClick={() => void updateStatus("confirmed")}>تایید نوبت</Button>
              <Button size="sm" variant="success" onClick={() => void updateStatus("completed")}>انجام‌شده</Button>
              <Button size="sm" variant="warning" onClick={() => void updateStatus("no_show")}>عدم حضور (No-show)</Button>
              <Button size="sm" variant="destructive" onClick={() => void updateStatus("cancelled")}>لغو نوبت</Button>
            </div>

            <form onSubmit={reschedule} className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3 sm:items-end">
              <div className="space-y-1"><Label>تاریخ جدید</Label><Input type="date" dir="ltr" value={newDate} onChange={(e) => setNewDate(e.target.value)} /></div>
              <div className="space-y-1"><Label>ساعت شروع جدید</Label><Input type="time" dir="ltr" value={newTime} onChange={(e) => setNewTime(e.target.value)} /></div>
              <Button type="submit" variant="outline">جابه‌جایی زمان (ثبت رویداد)</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>تاریخچه رویدادهای نوبت</CardTitle></CardHeader>
          <CardContent>
            <ActivityTimeline events={activities} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
