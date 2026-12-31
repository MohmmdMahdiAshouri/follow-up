import { format as formatGreg, parseISO, isValid } from "date-fns";
import { format as formatJalali } from "date-fns-jalali";
import type { CalendarSystem, Locale } from "@/types/domain";
import { toPersianDigits } from "@/lib/utils";

function safeParseDate(input: string | Date | null | undefined): Date | null {
  if (!input) return null;
  if (input instanceof Date) return isValid(input) ? input : null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? parseISO(`${trimmed}T12:00:00`) : new Date(trimmed);
  return isValid(parsed) ? parsed : null;
}

export function formatClinicDate(
  input: string | Date | null | undefined,
  options?: {
    locale?: Locale;
    calendar?: CalendarSystem;
    withTime?: boolean;
    pattern?: string;
  },
): string {
  const date = safeParseDate(input);
  if (!date) return "—";
  const locale = options?.locale ?? "fa";
  const calendar = options?.calendar ?? (locale === "fa" ? "jalali" : "gregorian");
  const pattern = options?.pattern ?? (options?.withTime ? "yyyy/MM/dd HH:mm" : "yyyy/MM/dd");

  const raw = calendar === "jalali" ? formatJalali(date, pattern) : formatGreg(date, pattern);
  return locale === "fa" ? toPersianDigits(raw) : raw;
}

export function formatRelativeDays(input: string | Date | null | undefined, locale: Locale = "fa"): string {
  const date = safeParseDate(input);
  if (!date) return "—";
  const now = new Date();
  const diffDays = Math.round((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return locale === "fa" ? "امروز" : "Today";
  if (diffDays === 1) return locale === "fa" ? "فردا" : "Tomorrow";
  if (diffDays === -1) return locale === "fa" ? "دیروز" : "Yesterday";
  if (diffDays > 1) return locale === "fa" ? `${toPersianDigits(diffDays)} روز دیگر` : `In ${diffDays}d`;
  return locale === "fa" ? `${toPersianDigits(Math.abs(diffDays))} روز پیش` : `${Math.abs(diffDays)}d ago`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseDate: string | Date, days: number): string {
  const d = typeof baseDate === "string" ? new Date(baseDate) : new Date(baseDate.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString();
}
