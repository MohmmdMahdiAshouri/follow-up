"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { AuditLog } from "@/types/domain";

export default function AuditLogsPage() {
  const { locale, calendar } = useAppStore();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiGet<AuditLog[]>("/api/audit-logs")
      .then((res) => setLogs(res.data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="گزارش رخدادها و ممیزی (Audit Logs)" breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "گزارش رخدادها" }]} />
      {loading ? <TableSkeleton rows={6} cols={5} /> : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader><TableRow><TableHead>کاربر</TableHead><TableHead>عملیات</TableHead><TableHead>شرح</TableHead><TableHead>سطح</TableHead><TableHead>زمان</TableHead></TableRow></TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-xs font-medium">{l.userName}</TableCell>
                  <TableCell className="font-mono text-[11px]" dir="ltr">{l.action}</TableCell>
                  <TableCell className="text-xs">{l.summary}</TableCell>
                  <TableCell><Badge variant={l.severity === "sensitive" ? "destructive" : l.severity === "warning" ? "warning" : "muted"}>{l.severity}</Badge></TableCell>
                  <TableCell className="text-xs cf-nums">{formatClinicDate(l.createdAt, { locale, calendar, withTime: true })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
