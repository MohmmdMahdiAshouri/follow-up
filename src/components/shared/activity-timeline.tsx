"use client";

import { Clock } from "lucide-react";
import { formatClinicDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { ActivityEvent } from "@/types/domain";
import { EmptyState } from "./empty-state";

export function ActivityTimeline({ events }: { events: ActivityEvent[] }) {
  const locale = useAppStore((s) => s.locale);
  const calendar = useAppStore((s) => s.calendar);

  if (events.length === 0) {
    return (
      <EmptyState
        icon={<Clock className="h-5 w-5" />}
        title={locale === "fa" ? "رویدادی ثبت نشده است" : "No activity yet"}
        description={locale === "fa" ? "تمامی تغییرات و تعاملات اینجا نمایش داده می‌شوند." : "All updates and interactions appear here."}
      />
    );
  }

  return (
    <ol className="relative space-y-4 border-s border-border ps-5">
      {events.map((ev) => (
        <li key={ev.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary"
          />
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">{ev.title}</p>
              <time className="text-[11px] text-muted-foreground cf-nums">
                {formatClinicDate(ev.createdAt, { locale, calendar, withTime: true })}
              </time>
            </div>
            {ev.description && (
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{ev.description}</p>
            )}
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {locale === "fa" ? "ثبت‌شده توسط:" : "By:"} {ev.actorName}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
