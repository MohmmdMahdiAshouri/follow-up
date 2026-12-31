"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { apiGet, apiPatch } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { InternalNotification } from "@/types/domain";

export default function NotificationsPage() {
  const { locale, calendar, setUnreadNotifications } = useAppStore();
  const [items, setItems] = useState<InternalNotification[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const load = useCallback(async () => {
    const res = await apiGet<{ items: InternalNotification[]; unreadCount: number }>(`/api/notifications?filter=${filter}`);
    setItems(res.data.items);
    setUnreadNotifications(res.data.unreadCount);
  }, [filter, setUnreadNotifications]);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (id?: string) => {
    const res = await apiPatch<{ unreadCount: number }>("/api/notifications", id ? { id } : { markAllRead: true });
    setUnreadNotifications(res.data.unreadCount);
    if (!id) toast.success("همه اعلان‌ها خوانده شدند");
    void load();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        title="مرکز اعلان‌ها"
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "اعلان‌ها" }]}
        actions={
          <>
            <select value={filter} onChange={(e) => setFilter(e.target.value as "all" | "unread")} className="h-9 rounded-md border border-input bg-card px-2.5 text-xs">
              <option value="all">همه اعلان‌ها</option>
              <option value="unread">فقط خوانده‌نشده</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => void markRead()}>
              <CheckCheck className="h-3.5 w-3.5" /> خواندن همه
            </Button>
          </>
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-5 w-5" />} title="اعلانی وجود ندارد" />
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <Card key={n.id} className={`p-4 flex flex-wrap items-start justify-between gap-3 ${!n.isRead ? "border-primary/40 bg-accent/30" : ""}`}>
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{n.title}</p>
                  {!n.isRead && <Badge variant="info" className="text-[10px]">جدید</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{n.message}</p>
                <time className="text-[11px] text-muted-foreground cf-nums">{formatClinicDate(n.createdAt, { locale, calendar, withTime: true })}</time>
              </div>
              <div className="flex items-center gap-2">
                {n.linkUrl && <Button size="sm" variant="outline" asChild><Link href={n.linkUrl}>مشاهده</Link></Button>}
                {!n.isRead && <Button size="sm" variant="ghost" onClick={() => void markRead(n.id)}>خواندم</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
