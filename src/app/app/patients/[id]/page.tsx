"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ListPlus, MessageSquarePlus, PhoneCall, Pin, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ActivityTimeline } from "@/components/shared/activity-timeline";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, apiPost, ApiClientError } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type {
  ActivityEvent,
  Appointment,
  CommunicationLog,
  FollowUp,
  Patient,
  PatientNote,
  ServiceRecord,
} from "@/types/domain";

interface PatientDetailPayload {
  patient: Patient;
  appointments: Appointment[];
  serviceRecords: ServiceRecord[];
  followUps: FollowUp[];
  communications: CommunicationLog[];
  notes: PatientNote[];
  activities: ActivityEvent[];
}

export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { locale, calendar } = useAppStore();
  const [data, setData] = useState<PatientDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [commText, setCommText] = useState("");
  const [commChannel, setCommChannel] = useState<"phone_call" | "sms">("phone_call");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<PatientDetailPayload>(`/api/patients/${id}`);
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    try {
      await apiPost(`/api/patients/${id}/notes`, { content: noteText.trim(), isPinned: false });
      setNoteText("");
      toast.success("یادداشت ثبت شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت یادداشت");
    }
  };

  const logComm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commText.trim()) return;
    try {
      await apiPost("/api/communications", {
        patientId: id,
        channel: commChannel,
        direction: "outbound",
        content: commText.trim(),
        contactOutcome: commChannel === "phone_call" ? "successfully_contacted" : null,
      });
      setCommText("");
      toast.success(commChannel === "sms" ? "پیامک شبیه‌سازی‌شده ثبت شد" : "تماس تلفنی ثبت شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت ارتباط");
    }
  };

  const updateStatus = async (status: Patient["status"]) => {
    try {
      await apiPatch(`/api/patients/${id}`, { status });
      toast.success("وضعیت بیمار به‌روزرسانی شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تغییر وضعیت");
    }
  };

  if (loading || !data) return <ProfileSkeleton />;
  const { patient } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={patient.fullName}
        description={`${patient.phone} — منبع: ${patient.leadSource}`}
        breadcrumbs={[
          { label: "داشبورد", href: "/app/dashboard" },
          { label: "بیماران", href: "/app/patients" },
          { label: patient.fullName },
        ]}
        actions={
          <>
            <select
              value={patient.status}
              onChange={(e) => void updateStatus(e.target.value as Patient["status"])}
              aria-label="تغییر وضعیت بیمار"
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
            >
              <option value="lead">سرنخ</option>
              <option value="active">فعال</option>
              <option value="follow_up_required">نیازمند پیگیری</option>
              <option value="inactive">غیرفعال</option>
              <option value="archived">بایگانی</option>
            </select>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/app/visits/new?patientId=${patient.id}`}>
                <ListPlus className="h-3.5 w-3.5" />
                ثبت ویزیت
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href={`/app/appointments?newFor=${patient.id}`}>
                <CalendarPlus className="h-3.5 w-3.5" />
                نوبت جدید
              </Link>
            </Button>
          </>
        }
      />

      {/* Profile summary strip */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge domain="patient" value={patient.status} />
          <StatusBadge domain="dataSource" value={patient.dataSource} />
          {patient.tags.map((t) => (
            <Badge key={t} variant="secondary">{t}</Badge>
          ))}
          <span className="ms-auto text-xs text-muted-foreground">
            کارشناس مسئول: <strong className="text-foreground">{patient.assignedStaffName ?? "—"}</strong>
          </span>
        </div>
      </Card>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">نمای کلی</TabsTrigger>
          <TabsTrigger value="services">سوابق خدمت ({data.serviceRecords.length})</TabsTrigger>
          <TabsTrigger value="appointments">نوبت‌ها ({data.appointments.length})</TabsTrigger>
          <TabsTrigger value="followups">پیگیری‌ها ({data.followUps.length})</TabsTrigger>
          <TabsTrigger value="communications">ارتباطات ({data.communications.length})</TabsTrigger>
          <TabsTrigger value="notes">یادداشت‌ها ({data.notes.length})</TabsTrigger>
          <TabsTrigger value="timeline">خط زمانی ({data.activities.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>اطلاعات پرونده</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
              <div><p className="text-muted-foreground">شماره موبایل</p><p className="mt-0.5 font-mono font-semibold text-foreground" dir="ltr">{patient.phone}</p></div>
              <div><p className="text-muted-foreground">منبع جذب</p><p className="mt-0.5 font-semibold text-foreground">{patient.leadSource}</p></div>
              <div><p className="text-muted-foreground">آخرین مراجعه</p><p className="mt-0.5 font-semibold cf-nums">{formatClinicDate(patient.lastVisitAt, { locale, calendar, withTime: true })}</p></div>
              <div><p className="text-muted-foreground">سررسید پیگیری بعدی</p><p className="mt-0.5 font-semibold cf-nums">{formatClinicDate(patient.nextFollowUpAt, { locale, calendar })}</p></div>
              <div><p className="text-muted-foreground">تاریخ ثبت پرونده</p><p className="mt-0.5 font-semibold cf-nums">{formatClinicDate(patient.createdAt, { locale, calendar })}</p></div>
              <div><p className="text-muted-foreground">نشانی</p><p className="mt-0.5 text-foreground">{patient.address ?? "—"}</p></div>
              {patient.internalNotes && (
                <div className="sm:col-span-2 rounded-md bg-muted/40 p-3">
                  <p className="text-muted-foreground mb-1">یادداشت اولیه:</p>
                  <p className="text-foreground leading-relaxed">{patient.internalNotes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>ثبت سریع تماس / پیامک</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={logComm} className="space-y-3">
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant={commChannel === "phone_call" ? "default" : "outline"} onClick={() => setCommChannel("phone_call")}>
                    <PhoneCall className="h-3.5 w-3.5" /> تماس
                  </Button>
                  <Button type="button" size="sm" variant={commChannel === "sms" ? "default" : "outline"} onClick={() => setCommChannel("sms")}>
                    <MessageSquarePlus className="h-3.5 w-3.5" /> پیامک (دمو)
                  </Button>
                </div>
                <Textarea
                  rows={3}
                  value={commText}
                  onChange={(e) => setCommText(e.target.value)}
                  placeholder={commChannel === "phone_call" ? "خلاصه مکالمه تلفنی..." : "متن پیامک آزمایشی..."}
                />
                <Button type="submit" size="sm" className="w-full">
                  <Send className="h-3.5 w-3.5" />
                  ثبت در تاریخچه
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="services" className="space-y-3">
          {data.serviceRecords.length === 0 ? (
            <EmptyState title="هنوز سابقه خدمتی ثبت نشده است" />
          ) : (
            data.serviceRecords.map((sr) => (
              <Card key={sr.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{sr.serviceName}</p>
                    <p className="text-xs text-muted-foreground">{sr.providerName ?? "—"} — {formatClinicDate(sr.performedAt, { locale, calendar, withTime: true })}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge domain="dataSource" value={sr.dataSource} />
                    <StatusBadge domain="serviceRecord" value={sr.status} />
                  </div>
                </div>
                {sr.customFieldValues.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {sr.customFieldValues.map((cf) => (
                      <Badge key={cf.fieldId} variant="outline" className="text-[11px]">
                        {cf.label}: {Array.isArray(cf.value) ? cf.value.join("، ") : typeof cf.value === "boolean" ? (cf.value ? "بله" : "خیر") : String(cf.value)}
                      </Badge>
                    ))}
                  </div>
                )}
                {sr.notes && <p className="text-xs text-muted-foreground">{sr.notes}</p>}
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="appointments" className="space-y-3">
          {data.appointments.length === 0 ? (
            <EmptyState title="نوبتی ثبت نشده است" />
          ) : (
            data.appointments.map((apt) => (
              <Link key={apt.id} href={`/app/appointments/${apt.id}`} className="block rounded-lg border border-border bg-card p-4 hover:bg-muted/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground cf-nums">{formatClinicDate(apt.date, { locale, calendar })} — <span dir="ltr">{apt.startTime}</span></p>
                    <p className="text-xs text-muted-foreground">{apt.specialistName ?? "—"} | {apt.room ?? "اتاق نامشخص"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {apt.dataSource !== "manual" && <StatusBadge domain="dataSource" value={apt.dataSource} />}
                    <StatusBadge domain="appointment" value={apt.status} />
                  </div>
                </div>
              </Link>
            ))
          )}
        </TabsContent>

        <TabsContent value="followups" className="space-y-3">
          {data.followUps.length === 0 ? (
            <EmptyState title="پیگیری ثبت نشده است" />
          ) : (
            data.followUps.map((fu) => (
              <Link key={fu.id} href={`/app/follow-ups/${fu.id}`} className="block rounded-lg border border-border bg-card p-4 hover:bg-muted/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{fu.title}</p>
                    <p className="text-xs text-muted-foreground">{fu.assignedToName ?? "—"} — سررسید: {formatClinicDate(fu.dueDate, { locale, calendar })}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {fu.outcome && <StatusBadge domain="outcome" value={fu.outcome} />}
                    <StatusBadge domain="followUp" value={fu.status} isOverdue={fu.isOverdue} />
                  </div>
                </div>
              </Link>
            ))
          )}
        </TabsContent>

        <TabsContent value="communications" className="space-y-3">
          {data.communications.length === 0 ? (
            <EmptyState title="ارتباطی ثبت نشده است" />
          ) : (
            data.communications.map((c) => (
              <Card key={c.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{c.channel === "sms" ? "پیامک" : "تماس تلفنی"}</Badge>
                    <StatusBadge domain="sms" value={c.deliveryStatus} />
                    {c.contactOutcome && <StatusBadge domain="outcome" value={c.contactOutcome} />}
                  </div>
                  <time className="text-xs text-muted-foreground cf-nums">{formatClinicDate(c.createdAt, { locale, calendar, withTime: true })}</time>
                </div>
                <p className="text-xs leading-relaxed text-foreground">{c.content}</p>
                {c.failureReason && <p className="text-xs text-destructive">{c.failureReason}</p>}
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="notes" className="space-y-4">
          <Card className="p-4">
            <form onSubmit={addNote} className="space-y-2.5">
              <Textarea rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="ثبت یادداشت داخلی برای تیم کلینیک..." />
              <div className="flex justify-end">
                <Button type="submit" size="sm">افزودن یادداشت</Button>
              </div>
            </form>
          </Card>
          <div className="space-y-2.5">
            {data.notes.length === 0 ? (
              <EmptyState title="یادداشتی ثبت نشده است" />
            ) : (
              data.notes.map((n) => (
                <Card key={n.id} className="p-3.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      {n.isPinned && <Pin className="h-3 w-3 text-primary" />}
                      {n.createdByName}
                    </span>
                    <time className="cf-nums">{formatClinicDate(n.createdAt, { locale, calendar, withTime: true })}</time>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-foreground">{n.content}</p>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="timeline">
          <ActivityTimeline events={data.activities} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
