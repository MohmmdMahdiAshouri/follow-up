"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { History, Pause, Play, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { CardGridSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";
import type { AutomationRule } from "@/types/domain";

export default function AutomationListPage() {
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<AutomationRule[]>("/api/automation/rules");
      setRules(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStatus = async (rule: AutomationRule) => {
    const next = rule.status === "active" ? "paused" : "active";
    try {
      await apiPatch(`/api/automation/rules/${rule.id}`, { status: next });
      toast.success(next === "active" ? "قانون فعال شد" : "قانون متوقف شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="موتور اتوماسیون پیگیری"
        description="قوانین مرحله‌ای با شروط AND/OR، تاخیر زمانی، رعایت ساعات کاری و زنجیره اکشن‌های خودکار."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "اتوماسیون" }]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/app/automation/history"><History className="h-3.5 w-3.5" /> تاریخچه اجرا</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/app/automation/new"><Plus className="h-3.5 w-3.5" /> قانون جدید</Link>
            </Button>
          </>
        }
      />

      {loading ? (
        <CardGridSkeleton count={4} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rules.map((r) => (
            <Card key={r.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link href={`/app/automation/${r.id}`} className="hover:text-primary">
                      <CardTitle className="text-sm">{r.name}</CardTitle>
                    </Link>
                    <CardDescription className="mt-1">{r.description}</CardDescription>
                  </div>
                  <StatusBadge domain="automation" value={r.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="info">رویداد: {dict.triggers[r.trigger]}</Badge>
                  <Badge variant="outline">{r.conditionGroup.logic} ({r.conditionGroup.conditions.length} شرط)</Badge>
                  <Badge variant="secondary">{r.actions.length} اکشن</Badge>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="text-muted-foreground cf-nums">
                    اجرا: {r.executionCount} | خطا: <strong className={r.failureCount > 0 ? "text-destructive" : "text-foreground"}>{r.failureCount}</strong>
                  </span>
                  <div className="flex gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => void toggleStatus(r)}>
                      {r.status === "active" ? <><Pause className="h-3.5 w-3.5" /> توقف</> : <><Play className="h-3.5 w-3.5" /> فعال‌سازی</>}
                    </Button>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/app/automation/${r.id}`}>مشاهده</Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
