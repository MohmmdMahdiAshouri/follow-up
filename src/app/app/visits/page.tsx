"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { CardGridSkeleton } from "@/components/skeletons";
import { apiGet } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { Visit } from "@/types/domain";

export default function VisitsPage() {
  const { locale, calendar } = useAppStore();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiGet<Visit[]>("/api/visits?pageSize=50")
      .then((res) => setVisits(res.data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader
        title="ویزیت‌ها و سوابق خدمت"
        description="ویزیت‌ها مستقل از نوبت‌ها ثبت می‌شوند و هر ویزیت می‌تواند شامل چندین رکورد خدمت با فیلدهای اختصاصی باشد."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "ویزیت‌ها" }]}
        actions={
          <Button size="sm" asChild>
            <Link href="/app/visits/new">
              <Plus className="h-3.5 w-3.5" />
              ثبت ویزیت جدید
            </Link>
          </Button>
        }
      />

      {loading ? (
        <CardGridSkeleton count={6} />
      ) : visits.length === 0 ? (
        <EmptyState icon={<Stethoscope className="h-5 w-5" />} title="ویزیتی ثبت نشده است" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visits.map((v) => (
            <Link key={v.id} href={`/app/visits/${v.id}`}>
              <Card className="h-full p-4 space-y-3 transition-colors hover:border-primary/50">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{v.patientName}</p>
                    <p className="text-xs text-muted-foreground cf-nums">{formatClinicDate(v.visitedAt, { locale, calendar, withTime: true })}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline">{v.visitType === "quick" ? "ثبت سریع" : "ثبت کامل"}</Badge>
                    <StatusBadge domain="dataSource" value={v.dataSource} />
                  </div>
                </div>
                {v.chiefComplaint && <p className="text-xs font-medium text-foreground">{v.chiefComplaint}</p>}
                {v.summary && <p className="text-xs text-muted-foreground line-clamp-2">{v.summary}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {v.records.map((r) => (
                    <Badge key={r.id} variant={r.status === "completed" ? "success" : "warning"} className="text-[11px]">
                      {r.serviceName} ({r.status === "completed" ? "تکمیل" : r.status === "in_progress" ? "در حال انجام" : r.status})
                    </Badge>
                  ))}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
