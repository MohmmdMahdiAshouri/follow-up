"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { CommunicationLog } from "@/types/domain";

export default function CommunicationHistoryPage() {
  const { locale, calendar } = useAppStore();
  const [items, setItems] = useState<CommunicationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState("all");

  useEffect(() => {
    setLoading(true);
    void apiGet<CommunicationLog[]>(`/api/communications?channel=${channel}`)
      .then((res) => setItems(res.data))
      .finally(() => setLoading(false));
  }, [channel]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="تاریخچه ارتباطات"
        breadcrumbs={[{ label: "ارتباطات", href: "/app/communications" }, { label: "تاریخچه" }]}
        actions={
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className="h-9 rounded-md border border-input bg-card px-2.5 text-xs">
            <option value="all">همه کانال‌ها</option>
            <option value="sms">پیامک</option>
            <option value="phone_call">تماس تلفنی</option>
          </select>
        }
      />
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>بیمار</TableHead>
                <TableHead>کانال</TableHead>
                <TableHead>محتوا</TableHead>
                <TableHead>وضعیت تحویل / نتیجه</TableHead>
                <TableHead>زمان</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell><Link href={`/app/patients/${c.patientId}`} className="font-semibold hover:text-primary">{c.patientName}</Link></TableCell>
                  <TableCell><Badge variant="outline">{c.channel === "sms" ? "پیامک" : "تماس"}</Badge></TableCell>
                  <TableCell className="max-w-md text-xs text-muted-foreground">{c.content}{c.failureReason && <p className="text-destructive mt-0.5">{c.failureReason}</p>}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge domain="sms" value={c.deliveryStatus} />
                      {c.contactOutcome && <StatusBadge domain="outcome" value={c.contactOutcome} />}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs cf-nums">{formatClinicDate(c.createdAt, { locale, calendar, withTime: true })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
