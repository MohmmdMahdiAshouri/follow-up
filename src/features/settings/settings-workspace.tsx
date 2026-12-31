"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import { useAppStore } from "@/stores/app-store";
import type { Clinic, ClinicSettings } from "@/types/domain";

export const SETTINGS_SECTIONS = [
  { slug: "profile", label: "پروفایل کلینیک" },
  { slug: "working-hours", label: "ساعات کاری" },
  { slug: "follow-ups", label: "تنظیمات پیگیری" },
  { slug: "automation", label: "اتوماسیون" },
  { slug: "communication", label: "ارتباطات" },
  { slug: "data", label: "مدیریت داده" },
  { slug: "security", label: "امنیت" },
];

export function SettingsWorkspace({ section }: { section: string }) {
  const { setLocale, setCalendar } = useAppStore();
  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiGet<{ clinic: Clinic; settings: ClinicSettings }>("/api/settings");
    setClinic(res.data.clinic);
    setSettings(res.data.settings);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveAll = async () => {
    if (!clinic || !settings) return;
    setSaving(true);
    try {
      await apiPatch("/api/settings", {
        clinicProfile: {
          name: clinic.name,
          phone: clinic.phone,
          email: clinic.email,
          city: clinic.city,
          address: clinic.address,
          defaultLocale: clinic.defaultLocale,
          defaultCalendar: clinic.defaultCalendar,
          currency: clinic.currency,
        },
        settings,
      });
      await setLocale(clinic.defaultLocale);
      await setCalendar(clinic.defaultCalendar);
      toast.success("تنظیمات کلینیک ذخیره شد");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSaving(false);
    }
  };

  if (!clinic || !settings) return <ProfileSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="مرکز تنظیمات کلینیک"
        description="تنظیم مشخصات، ساعات کاری چندبازه، تقویم شمسی/میلادی و سیاست‌های داده (مدیریت چندشعبه در MVP وجود ندارد)."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "تنظیمات" }]}
        actions={<Button size="sm" disabled={saving} onClick={() => void saveAll()}>{saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</Button>}
      />

      <div className="flex flex-wrap gap-1.5">
        {SETTINGS_SECTIONS.map((s) => (
          <Link
            key={s.slug}
            href={`/app/settings/${s.slug}`}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              section === s.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      {section === "profile" && (
        <Card>
          <CardHeader><CardTitle>مشخصات کلینیک و بومی‌سازی</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1"><Label>نام کلینیک</Label><Input value={clinic.name} onChange={(e) => setClinic({ ...clinic, name: e.target.value })} /></div>
            <div className="space-y-1"><Label>تلفن</Label><Input dir="ltr" value={clinic.phone} onChange={(e) => setClinic({ ...clinic, phone: e.target.value })} /></div>
            <div className="space-y-1"><Label>ایمیل</Label><Input dir="ltr" value={clinic.email} onChange={(e) => setClinic({ ...clinic, email: e.target.value })} /></div>
            <div className="space-y-1"><Label>شهر</Label><Input value={clinic.city} onChange={(e) => setClinic({ ...clinic, city: e.target.value })} /></div>
            <div className="space-y-1 sm:col-span-2"><Label>نشانی</Label><Input value={clinic.address} onChange={(e) => setClinic({ ...clinic, address: e.target.value })} /></div>
            <div className="space-y-1">
              <Label>زبان پیش‌فرض</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={clinic.defaultLocale} onChange={(e) => setClinic({ ...clinic, defaultLocale: e.target.value as Clinic["defaultLocale"] })}>
                <option value="fa">فارسی (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>تقویم نمایش تاریخ</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={clinic.defaultCalendar} onChange={(e) => setClinic({ ...clinic, defaultCalendar: e.target.value as Clinic["defaultCalendar"] })}>
                <option value="jalali">شمسی (جلالی)</option>
                <option value="gregorian">میلادی (Gregorian)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>واحد پول نمایشی</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={clinic.currency} onChange={(e) => setClinic({ ...clinic, currency: e.target.value as Clinic["currency"] })}>
                <option value="IRT">تومان (IRT)</option>
                <option value="IRR">ریال (IRR)</option>
                <option value="USD">دلار (USD)</option>
              </select>
            </div>
          </CardContent>
        </Card>
      )}

      {section === "working-hours" && (
        <Card>
          <CardHeader><CardTitle>ساعات کاری هفتگی (منطقه زمانی: Asia/Tehran)</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {settings.workingHours.map((day, idx) => (
              <div key={day.dayOfWeek} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3 text-xs">
                <label className="flex items-center gap-2 min-w-28 font-semibold">
                  <Checkbox
                    checked={day.isOpen}
                    onCheckedChange={(c) => {
                      const next = [...settings.workingHours];
                      next[idx] = { ...day, isOpen: Boolean(c) };
                      setSettings({ ...settings, workingHours: next });
                    }}
                  />
                  {day.label}
                </label>
                {day.isOpen ? (
                  <div className="flex flex-wrap gap-2 font-mono" dir="ltr">
                    {day.intervals.map((iv, i) => (
                      <span key={i} className="rounded bg-muted px-2 py-1">{iv.start} – {iv.end}</span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">تعطیل</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {section === "follow-ups" && (
        <Card>
          <CardHeader><CardTitle>پیش‌فرض‌های پیگیری</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="max-w-xs space-y-1">
              <Label>مهلت پیش‌فرض پیگیری جدید (روز)</Label>
              <Input type="number" dir="ltr" value={settings.followUpDefaults.defaultDueDays} onChange={(e) => setSettings({ ...settings, followUpDefaults: { ...settings.followUpDefaults, defaultDueDays: Number(e.target.value) } })} />
            </div>
            <label className="flex items-center gap-2">
              <Checkbox checked={settings.followUpDefaults.autoCreatePostService} onCheckedChange={(c) => setSettings({ ...settings, followUpDefaults: { ...settings.followUpDefaults, autoCreatePostService: Boolean(c) } })} />
              ایجاد خودکار پیگیری پس از خدمات دارای تیک پیگیری
            </label>
            <label className="flex items-center gap-2">
              <Checkbox checked={settings.followUpDefaults.workingHoursOnly} onCheckedChange={(c) => setSettings({ ...settings, followUpDefaults: { ...settings.followUpDefaults, workingHoursOnly: Boolean(c) } })} />
              محدود کردن یادآوری‌ها به ساعات کاری کلینیک
            </label>
          </CardContent>
        </Card>
      )}

      {["automation", "communication", "data", "security"].includes(section) && (
        <Card>
          <CardHeader>
            <CardTitle>{SETTINGS_SECTIONS.find((s) => s.slug === section)?.label}</CardTitle>
            <CardDescription>تنظیمات این بخش در پایگاه داده کلینیک ذخیره می‌شوند.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {section === "automation" && (
              <>
                <div className="max-w-xs space-y-1"><Label>حداکثر تلاش مجدد</Label><Input type="number" dir="ltr" value={settings.automationDefaults.maxRetries} onChange={(e) => setSettings({ ...settings, automationDefaults: { ...settings.automationDefaults, maxRetries: Number(e.target.value) } })} /></div>
                <label className="flex items-center gap-2"><Checkbox checked={settings.automationDefaults.respectQuietHours} onCheckedChange={(c) => setSettings({ ...settings, automationDefaults: { ...settings.automationDefaults, respectQuietHours: Boolean(c) } })} /> رعایت ساعات سکوت ({settings.automationDefaults.quietStart} تا {settings.automationDefaults.quietEnd})</label>
              </>
            )}
            {section === "communication" && (
              <div className="space-y-2">
                <p>برای تنظیم ارائه‌دهنده پیامک و قالب پیام‌ها به بخش ارتباطات بروید.</p>
                <Button variant="outline" size="sm" asChild><Link href="/app/communications/providers">باز کردن تنظیمات پیامک</Link></Button>
              </div>
            )}
            {section === "data" && (
              <>
                <label className="flex items-center gap-2"><Checkbox checked={settings.dataSettings.duplicateCheckByPhone} onCheckedChange={(c) => setSettings({ ...settings, dataSettings: { ...settings.dataSettings, duplicateCheckByPhone: Boolean(c) } })} /> تشخیص بیمار تکراری بر اساس شماره موبایل</label>
                <label className="flex items-center gap-2"><Checkbox checked={settings.dataSettings.exportIncludeImportedLabel} onCheckedChange={(c) => setSettings({ ...settings, dataSettings: { ...settings.dataSettings, exportIncludeImportedLabel: Boolean(c) } })} /> درج برچسب منبع داده ایمپورت‌شده در خروجی CSV</label>
              </>
            )}
            {section === "security" && (
              <>
                <div className="max-w-xs space-y-1"><Label>مدت اعتبار نشست کاربری (دقیقه)</Label><Input type="number" dir="ltr" value={settings.securitySettings.sessionTimeoutMinutes} onChange={(e) => setSettings({ ...settings, securitySettings: { ...settings.securitySettings, sessionTimeoutMinutes: Number(e.target.value) } })} /></div>
                <Button variant="outline" size="sm" asChild><Link href="/app/audit-logs">مشاهده گزارش رخدادها (Audit Logs)</Link></Button>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
