"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/skeletons";
import { apiGet, apiPost } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { AutomationExecution } from "@/types/domain";

export default function AutomationHistoryPage() {
  const { locale, calendar } = useAppStore();
  const [items, setItems] = useState<AutomationExecution[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<AutomationExecution[]>("/api/automation/history");
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (id: string) => {
    await apiPost(`/api/automation/history/${id}/retry`);
    toast.success("تلاش مجدد با موفقیت انجام شد (Sandbox)");
    void load();
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="تاریخچه اجرای اتوماسیون"
        description="نمایش نتیجه هر اقدام، دلیل خطا، کلید پیشگیری از تکرار و امکان تلاش مجدد شبیه‌سازی‌شده."
        breadcrumbs={[{ label: "اتوماسیون", href: "/app/automation" }, { label: "تاریخچه اجرا" }]}
      />
      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : (
        <div className="space-y-3">
          {items.map((ex) => (
            <Card key={ex.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">{ex.ruleName}</p>
                  <p className="text-xs text-muted-foreground cf-nums">
                    بیمار: {ex.patientName ?? "—"} | {formatClinicDate(ex.executedAt, { locale, calendar, withTime: true })} | تلاش: {ex.retryCount}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge domain="automation" value={ex.status} />
                  {(ex.status === "failed" || ex.status === "partial_failure") && (
                    <Button size="sm" variant="outline" onClick={() => void retry(ex.id)}>
                      <RotateCcw className="h-3.5 w-3.5" /> تلاش مجدد
                    </Button>
                  )}
                </div>
              </div>
              {ex.failureReason && <p className="text-xs text-destructive">{ex.failureReason}</p>}
              <div className="grid gap-1.5 sm:grid-cols-3 text-xs">
                {ex.actionResults.map((ar, idx) => (
                  <div key={idx} className="rounded border border-border bg-muted/25 p-2">
                    <span className="font-semibold">{ar.type}</span>: {ar.detail}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
