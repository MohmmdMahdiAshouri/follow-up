"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { Visit } from "@/types/domain";

export default function VisitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { locale, calendar } = useAppStore();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{ visit: Visit }>(`/api/visits/${id}`);
      setVisit(res.data.visit);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const approveRecord = async (recordId: string) => {
    try {
      await apiPatch(`/api/visits/${id}`, { recordId, status: "completed" });
      toast.success("خدمت تایید بالینی شد و اتوماسیون‌های مرتبط اجرا گردید.");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تایید بالینی (نیازمند دسترسی پزشک/مالک)");
    }
  };

  if (loading || !visit) return <ProfileSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`ویزیت ${visit.patientName}`}
        description={`${formatClinicDate(visit.visitedAt, { locale, calendar, withTime: true })} — ${visit.visitType === "quick" ? "ثبت سریع" : "ثبت کامل"}`}
        breadcrumbs={[
          { label: "داشبورد", href: "/app/dashboard" },
          { label: "ویزیت‌ها", href: "/app/visits" },
          { label: visit.patientName ?? id },
        ]}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={`/app/patients/${visit.patientId}`}>مشاهده پرونده بیمار</Link>
          </Button>
        }
      />

      {visit.summary && (
        <Card className="p-4 text-xs leading-relaxed text-foreground">
          <p className="font-semibold mb-1">{visit.chiefComplaint || "خلاصه ویزیت"}</p>
          <p className="text-muted-foreground">{visit.summary}</p>
        </Card>
      )}

      <div className="space-y-3">
        {visit.records.map((r) => (
          <Card key={r.id} className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground">{r.serviceName}</p>
                <p className="text-xs text-muted-foreground">متخصص: {r.providerName ?? "—"}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge domain="serviceRecord" value={r.status} />
                {r.isClinicalApproved && <Badge variant="success">تایید بالینی‌شده</Badge>}
                {r.status !== "completed" && (
                  <Button size="sm" variant="outline" onClick={() => void approveRecord(r.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    تایید تکمیل
                  </Button>
                )}
              </div>
            </div>
            {r.customFieldValues.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {r.customFieldValues.map((cf) => (
                  <Badge key={cf.fieldId} variant="outline" className="text-[11px]">
                    {cf.label}: {Array.isArray(cf.value) ? cf.value.join("، ") : typeof cf.value === "boolean" ? (cf.value ? "بله" : "خیر") : String(cf.value)}
                  </Badge>
                ))}
              </div>
            )}
            {r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
