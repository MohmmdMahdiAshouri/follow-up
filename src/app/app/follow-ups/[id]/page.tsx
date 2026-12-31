"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ActivityTimeline } from "@/components/shared/activity-timeline";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";
import type { ActivityEvent, FollowUp, FollowUpOutcome, FollowUpStatus } from "@/types/domain";

export default function FollowUpDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { locale, calendar } = useAppStore();
  const dict = getDictionary(locale);
  const [fu, setFu] = useState<FollowUp | null>(null);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [staff, setStaff] = useState<{ id: string; fullName: string }[]>([]);
  const [status, setStatus] = useState<FollowUpStatus>("pending");
  const [outcome, setOutcome] = useState<string>("");
  const [assignedToId, setAssignedToId] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const [res, sRes] = await Promise.all([
      apiGet<{ followUp: FollowUp; activities: ActivityEvent[] }>(`/api/follow-ups/${id}`),
      apiGet<{ staff: { id: string; fullName: string }[] }>("/api/staff"),
    ]);
    setFu(res.data.followUp);
    setActivities(res.data.activities);
    setStaff(sRes.data.staff);
    setStatus(res.data.followUp.status);
    setOutcome(res.data.followUp.outcome ?? "");
    setAssignedToId(res.data.followUp.assignedToId ?? "");
    setNotes(res.data.followUp.internalNotes ?? "");
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPatch(`/api/follow-ups/${id}`, {
        status,
        outcome: outcome ? (outcome as FollowUpOutcome) : null,
        assignedToId: assignedToId || null,
        internalNotes: notes,
      });
      toast.success("تغییرات پیگیری ذخیره شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ذخیره");
    }
  };

  if (!fu) return <ProfileSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={fu.title}
        description={`بیمار: ${fu.patientName} — سررسید: ${formatClinicDate(fu.dueDate, { locale, calendar, withTime: true })}`}
        breadcrumbs={[
          { label: "پیگیری‌ها", href: "/app/follow-ups" },
          { label: fu.title },
        ]}
        actions={
          <>
            <StatusBadge domain="followUp" value={fu.status} isOverdue={fu.isOverdue} />
            <Button variant="outline" size="sm" asChild>
              <Link href={`/app/patients/${fu.patientId}`}>پرونده بیمار</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>مدیریت وظیفه و نتیجه ارتباط</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              {fu.description && <p className="rounded-md bg-muted/40 p-3 text-xs leading-relaxed text-foreground">{fu.description}</p>}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>وضعیت وظیفه (Status)</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value as FollowUpStatus)}>
                    <option value="pending">در انتظار</option>
                    <option value="in_progress">در حال پیگیری</option>
                    <option value="completed">انجام‌شده</option>
                    <option value="cancelled">لغو‌شده</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>نتیجه تماس (Outcome)</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                    <option value="">ثبت نشده</option>
                    {Object.entries(dict.status.outcome).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>ارجاع به کارشناس</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}>
                    <option value="">بدون مسئول</option>
                    {staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>یادداشت‌های داخلی</Label>
                <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <Button type="submit">ذخیره تغییرات</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>تاریخچه پیگیری</CardTitle></CardHeader>
          <CardContent>
            <ActivityTimeline events={activities} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
