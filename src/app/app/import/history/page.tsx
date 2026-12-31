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
import type { ImportJob } from "@/types/domain";

export default function ImportHistoryPage() {
  const { locale, calendar } = useAppStore();
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiGet<{ jobs: ImportJob[] }>("/api/imports")
      .then((res) => setJobs(res.data.jobs))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="تاریخچه ایمپورت" breadcrumbs={[{ label: "ورود اطلاعات", href: "/app/import" }, { label: "تاریخچه" }]} />
      {loading ? (
        <TableSkeleton rows={4} cols={6} />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>نام فایل</TableHead>
                <TableHead>منبع</TableHead>
                <TableHead>کل / موفق</TableHead>
                <TableHead>تکراری / خطا</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>تاریخ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="font-mono text-xs" dir="ltr">{j.fileName}</TableCell>
                  <TableCell className="text-xs">{j.sourceLabel}</TableCell>
                  <TableCell className="text-xs cf-nums">{j.totalRows} / {j.importedRows}</TableCell>
                  <TableCell className="text-xs cf-nums">{j.skippedDuplicates} / {j.invalidRows}</TableCell>
                  <TableCell><Badge variant={j.status === "completed" ? "success" : j.status === "failed" ? "destructive" : "warning"}>{j.status}</Badge></TableCell>
                  <TableCell className="text-xs cf-nums">{formatClinicDate(j.createdAt, { locale, calendar, withTime: true })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
