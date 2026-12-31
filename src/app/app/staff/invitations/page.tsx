"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api-client";
import type { StaffInvitation } from "@/types/domain";

export default function StaffInvitationsPage() {
  const [items, setItems] = useState<StaffInvitation[]>([]);
  useEffect(() => {
    void apiGet<{ invitations: StaffInvitation[] }>("/api/staff").then((res) => setItems(res.data.invitations));
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="دعوت‌نامه‌های ارسال‌شده" breadcrumbs={[{ label: "کارکنان", href: "/app/staff" }, { label: "دعوت‌نامه‌ها" }]} />
      <Card className="overflow-hidden">
        <Table>
          <TableHeader><TableRow><TableHead>نام</TableHead><TableHead>ایمیل</TableHead><TableHead>نقش</TableHead><TableHead>وضعیت</TableHead></TableRow></TableHeader>
          <TableBody>
            {items.map((inv) => (
              <TableRow key={inv.id}>
                <TableCell className="font-medium">{inv.fullName}</TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{inv.email}</TableCell>
                <TableCell className="text-xs">{inv.roleName}</TableCell>
                <TableCell><Badge variant="warning">{inv.status}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
