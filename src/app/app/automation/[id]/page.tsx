"use client";

import { use, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch } from "@/lib/api-client";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";
import type { AutomationRule } from "@/types/domain";

export default function AutomationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);
  const [rule, setRule] = useState<AutomationRule | null>(null);

  useEffect(() => {
    void apiGet<{ rule: AutomationRule }>(`/api/automation/rules/${id}`).then((res) => setRule(res.data.rule));
  }, [id]);

  const setStatus = async (status: AutomationRule["status"]) => {
    await apiPatch(`/api/automation/rules/${id}`, { status });
    toast.success("وضعیت قانون به‌روزرسانی شد");
    const res = await apiGet<{ rule: AutomationRule }>(`/api/automation/rules/${id}`);
    setRule(res.data.rule);
  };

  if (!rule) return <ProfileSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={rule.name}
        description={rule.description}
        breadcrumbs={[{ label: "اتوماسیون", href: "/app/automation" }, { label: rule.name }]}
        actions={
          <>
            <StatusBadge domain="automation" value={rule.status} />
            <Button variant="outline" size="sm" onClick={() => void setStatus(rule.status === "active" ? "paused" : "active")}>
              {rule.status === "active" ? "توقف" : "فعال‌سازی"}
            </Button>
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>رویداد و شروط ({rule.conditionGroup.logic})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            <Badge variant="info">{dict.triggers[rule.trigger]}</Badge>
            {rule.conditionGroup.conditions.map((c) => (
              <div key={c.id} className="rounded border border-border p-2 font-mono" dir="ltr">
                {c.field} {c.operator} &quot;{c.value}&quot;
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>زنجیره اقدامات ({rule.actions.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {rule.actions.map((a) => (
              <div key={a.id} className="rounded border border-border p-2.5">
                <strong>#{a.order} {a.type}</strong> — {a.title || a.tag || a.patientStatus || "ارسال/اعلان"}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
