"use client";

import { Badge, type BadgeProps } from "@/components/ui/badge";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";

type Variant = NonNullable<BadgeProps["variant"]>;

const PATIENT_VARIANTS: Record<string, Variant> = {
  lead: "info",
  active: "success",
  follow_up_required: "warning",
  inactive: "muted",
  archived: "secondary",
};

const APPOINTMENT_VARIANTS: Record<string, Variant> = {
  scheduled: "info",
  confirmed: "success",
  completed: "secondary",
  cancelled: "muted",
  no_show: "destructive",
};

const FOLLOWUP_VARIANTS: Record<string, Variant> = {
  pending: "warning",
  in_progress: "info",
  completed: "success",
  cancelled: "muted",
};

const PRIORITY_VARIANTS: Record<string, Variant> = {
  low: "muted",
  medium: "info",
  high: "warning",
  urgent: "destructive",
};

const SMS_VARIANTS: Record<string, Variant> = {
  queued: "muted",
  sending: "info",
  sent: "info",
  delivered: "success",
  failed: "destructive",
  unknown: "warning",
  logged: "secondary",
  read: "success",
};

const SUB_VARIANTS: Record<string, Variant> = {
  trial: "info",
  active: "success",
  past_due: "warning",
  grace_period: "warning",
  expired: "destructive",
  cancelled: "muted",
  suspended: "destructive",
};

const AUTO_VARIANTS: Record<string, Variant> = {
  draft: "muted",
  active: "success",
  paused: "warning",
  archived: "secondary",
  completed: "success",
  partial_failure: "warning",
  failed: "destructive",
  scheduled: "info",
};

const RECORD_VARIANTS: Record<string, Variant> = {
  planned: "info",
  in_progress: "warning",
  completed: "success",
  cancelled: "muted",
};

export function StatusBadge({
  domain,
  value,
  isOverdue,
}: {
  domain: "patient" | "appointment" | "followUp" | "priority" | "sms" | "subscription" | "automation" | "serviceRecord" | "outcome" | "dataSource";
  value: string;
  isOverdue?: boolean;
}) {
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);

  if (domain === "followUp" && isOverdue) {
    return (
      <Badge variant="destructive">
        {locale === "fa" ? "معوق" : "Overdue"}
      </Badge>
    );
  }

  let variant: Variant = "secondary";
  let label = value;

  if (domain === "patient") {
    variant = PATIENT_VARIANTS[value] ?? "secondary";
    label = dict.status.patient[value as keyof typeof dict.status.patient] ?? value;
  } else if (domain === "appointment") {
    variant = APPOINTMENT_VARIANTS[value] ?? "secondary";
    label = dict.status.appointment[value as keyof typeof dict.status.appointment] ?? value;
  } else if (domain === "followUp") {
    variant = FOLLOWUP_VARIANTS[value] ?? "secondary";
    label = dict.status.followUp[value as keyof typeof dict.status.followUp] ?? value;
  } else if (domain === "priority") {
    variant = PRIORITY_VARIANTS[value] ?? "secondary";
    label = dict.status.priority[value as keyof typeof dict.status.priority] ?? value;
  } else if (domain === "sms") {
    variant = SMS_VARIANTS[value] ?? "secondary";
    label = dict.status.sms[value as keyof typeof dict.status.sms] ?? value;
  } else if (domain === "subscription") {
    variant = SUB_VARIANTS[value] ?? "secondary";
    label = dict.status.subscription[value as keyof typeof dict.status.subscription] ?? value;
  } else if (domain === "automation") {
    variant = AUTO_VARIANTS[value] ?? "secondary";
    label = dict.status.automation[value as keyof typeof dict.status.automation] ?? value;
    if (value === "completed") label = locale === "fa" ? "موفق" : "Completed";
    if (value === "partial_failure") label = locale === "fa" ? "خطای جزئی" : "Partial Failure";
    if (value === "failed") label = locale === "fa" ? "ناموفق" : "Failed";
    if (value === "scheduled") label = locale === "fa" ? "زمان‌بندی‌شده" : "Scheduled";
  } else if (domain === "serviceRecord") {
    variant = RECORD_VARIANTS[value] ?? "secondary";
    label = dict.status.serviceRecord[value as keyof typeof dict.status.serviceRecord] ?? value;
  } else if (domain === "outcome") {
    variant = ["appointment_booked", "treatment_accepted", "successfully_contacted"].includes(value)
      ? "success"
      : value === "not_interested"
        ? "destructive"
        : value === "no_answer"
          ? "warning"
          : "secondary";
    label = dict.status.outcome[value as keyof typeof dict.status.outcome] ?? value;
  } else if (domain === "dataSource") {
    variant = value === "excel_import" || value === "csv_import" ? "info" : "muted";
    label = dict.status.dataSource[value as keyof typeof dict.status.dataSource] ?? value;
  }

  return <Badge variant={variant}>{label}</Badge>;
}
