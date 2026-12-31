"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { apiGet, apiPatch } from "@/lib/api-client";
import { CLINIC_TYPE_PRESETS } from "@/mock";
import type { Clinic, ClinicType } from "@/types/domain";

const STEPS = [
  { slug: "clinic-profile", num: 3, label: "اطلاعات کلینیک", optional: false },
  { slug: "clinic-type", num: 4, label: "نوع کلینیک و الگوها", optional: false },
  { slug: "working-hours", num: 5, label: "ساعات کاری", optional: false },
  { slug: "services", num: 6, label: "کاتالوگ خدمات اولیه", optional: true },
  { slug: "staff", num: 7, label: "دعوت کارکنان", optional: true },
  { slug: "follow-ups", num: 8, label: "قالب‌های پیگیری", optional: true },
  { slug: "communication", num: 9, label: "تنظیم پیامک (اختیاری)", optional: true },
  { slug: "import", num: 10, label: "ورود داده‌های قبلی", optional: true },
  { slug: "complete", num: 11, label: "اتمام راه‌اندازی", optional: false },
];

export default function OnboardingStepPage({ params }: { params: Promise<{ step: string }> }) {
  const { step } = use(params);
  const router = useRouter();
  const idx = Math.max(0, STEPS.findIndex((s) => s.slug === step));
  const current = STEPS[idx] ?? STEPS[0];
  const progress = Math.round(((idx + 1) / STEPS.length) * 100);

  const [clinicName, setClinicName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("تهران");
  const [address, setAddress] = useState("");
  const [clinicType, setClinicType] = useState<ClinicType>("dental");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void apiGet<{ clinic: Clinic | null }>("/api/onboarding")
      .then((res) => {
        if (res.data.clinic) {
          setClinicName(res.data.clinic.name);
          setPhone(res.data.clinic.phone);
          setCity(res.data.clinic.city || "تهران");
          setAddress(res.data.clinic.address);
          setClinicType(res.data.clinic.type);
        }
      })
      .catch(() => undefined);
  }, []);

  const preset = CLINIC_TYPE_PRESETS.find((p) => p.type === clinicType) ?? CLINIC_TYPE_PRESETS[0];

  const handleAdvance = async (skip = false) => {
    setSaving(true);
    try {
      const nextStep = STEPS[idx + 1];
      const isFinish = current.slug === "complete";
      await apiPatch("/api/onboarding", {
        currentStep: nextStep ? nextStep.num : 11,
        completeStep: skip ? undefined : current.num,
        skipStep: skip ? current.num : undefined,
        finish: isFinish,
        clinicName: current.slug === "clinic-profile" ? clinicName : undefined,
        phone: current.slug === "clinic-profile" ? phone : undefined,
        city: current.slug === "clinic-profile" ? city : undefined,
        address: current.slug === "clinic-profile" ? address : undefined,
        clinicType: current.slug === "clinic-type" ? clinicType : undefined,
      });
      if (isFinish) {
        toast.success("راه‌اندازی کلینیک تکمیل شد!");
        router.push("/app/dashboard");
      } else if (nextStep) {
        router.push(`/onboarding/${nextStep.slug}`);
      }
    } catch {
      toast.error("خطا در ذخیره مرحله راه‌اندازی");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background p-4 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/app/dashboard" className="flex items-center gap-2 font-bold text-foreground">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs">CF</span>
            <span>راه‌اندازی کلینیک‌فلو</span>
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/app/dashboard">ورود مستقیم به داشبورد</Link>
          </Button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>مرحله {idx + 1} از {STEPS.length}: {current.label}</span>
            <span className="cf-nums">{progress}٪</span>
          </div>
          <Progress value={progress} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STEPS.map((s, i) => (
            <Link
              key={s.slug}
              href={`/onboarding/${s.slug}`}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                s.slug === current.slug
                  ? "border-primary bg-primary text-primary-foreground"
                  : i < idx
                    ? "border-success/30 bg-success-subtle text-success-subtle-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{current.label}</CardTitle>
              {current.optional && <Badge variant="muted">اختیاری</Badge>}
            </div>
            <CardDescription>
              پیشرفت شما ذخیره می‌شود و هر زمان می‌توانید مراحل را ویرایش یا رد کنید.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {current.slug === "clinic-profile" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <Label>نام کلینیک</Label>
                  <Input value={clinicName} onChange={(e) => setClinicName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>تلفن کلینیک</Label>
                  <Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>شهر</Label>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>نشانی کامل</Label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
            )}

            {current.slug === "clinic-type" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {CLINIC_TYPE_PRESETS.map((p) => (
                  <button
                    key={p.type}
                    type="button"
                    onClick={() => setClinicType(p.type)}
                    className={`rounded-lg border p-3.5 text-start transition-colors cursor-pointer ${
                      clinicType === p.type
                        ? "border-primary bg-accent"
                        : "border-border bg-card hover:bg-muted/50"
                    }`}
                  >
                    <p className="text-sm font-semibold text-foreground">{p.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                  </button>
                ))}
              </div>
            )}

            {current.slug === "services" && (
              <div className="space-y-3">
                <p className="flex items-center gap-1.5 text-xs text-primary font-medium">
                  <Sparkles className="h-3.5 w-3.5" />
                  خدمات پیشنهادی بر اساس نوع کلینیک ({preset.label})
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {preset.services.map((s) => (
                    <div key={s.name} className="rounded-md border border-border bg-muted/30 p-3 text-xs">
                      <p className="font-semibold text-foreground">{s.name}</p>
                      <p className="mt-0.5 text-muted-foreground">مدت: {s.duration} دقیقه | پیگیری پیش‌فرض: {s.followUpDays} روز بعد</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {current.slug === "follow-ups" && (
              <div className="space-y-2">
                {preset.followUpTemplates.map((t) => (
                  <div key={t.title} className="flex items-center justify-between rounded-md border border-border p-3 text-xs">
                    <span className="font-medium text-foreground">{t.title}</span>
                    <Badge variant="info">{t.daysAfter} روز بعد</Badge>
                  </div>
                ))}
              </div>
            )}

            {["working-hours", "staff", "communication", "import"].includes(current.slug) && (
              <div className="rounded-md border border-dashed border-border bg-muted/30 p-5 text-xs leading-relaxed text-muted-foreground space-y-2">
                <p className="font-medium text-foreground">
                  {current.slug === "working-hours" && "ساعات کاری پیش‌فرض شنبه تا چهارشنبه (۹ تا ۱۳ و ۱۵ تا ۲۰) و پنج‌شنبه (۹ تا ۱۴) فعال شد."}
                  {current.slug === "staff" && "می‌توانید همین حالا یا پس از ورود به داشبورد از بخش «کارکنان» دعوت‌نامه ارسال کنید."}
                  {current.slug === "communication" && "اتصال پنل پیامک کاملاً اختیاری است؛ کلینیک بدون آن نیز با شبیه‌ساز داخلی آماده استفاده است."}
                  {current.slug === "import" && "ورود فایل‌های اکسل و CSV از بخش «ورود اطلاعات» در داشبورد با ویزارد ۸ مرحله‌ای انجام می‌شود."}
                </p>
              </div>
            )}

            {current.slug === "complete" && (
              <div className="flex flex-col items-center py-6 text-center space-y-3">
                <CheckCircle2 className="h-12 w-12 text-success" />
                <h2 className="text-lg font-bold text-foreground">کلینیک شما آماده بهره‌برداری است</h2>
                <p className="max-w-md text-xs text-muted-foreground leading-relaxed">
                  می‌توانید چک‌لیست تکمیل راه‌اندازی را هر زمان از داشبورد مدیریت پیگیری کنید.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <Button
                variant="outline"
                disabled={idx === 0 || saving}
                onClick={() => router.push(`/onboarding/${STEPS[idx - 1].slug}`)}
              >
                مرحله قبل
              </Button>
              <div className="flex items-center gap-2">
                {current.optional && (
                  <Button variant="ghost" disabled={saving} onClick={() => void handleAdvance(true)}>
                    رد کردن
                  </Button>
                )}
                <Button disabled={saving} onClick={() => void handleAdvance(false)}>
                  {saving ? "در حال ذخیره..." : current.slug === "complete" ? "ورود به داشبورد" : "ذخیره و ادامه"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
