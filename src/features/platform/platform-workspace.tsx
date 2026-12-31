"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DashboardPageSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { formatNumber, formatToman } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { Payment, Plan, PlatformSettings, Subscription } from "@/types/domain";

interface PlatformPayload {
  metrics: {
    totalClinics: number;
    activeClinics: number;
    totalUsers: number;
    mrrSampleToman: number;
    expiredSubscriptions: number;
    pendingManualPayments: number;
  };
  clinics: Array<{ id: string; name: string; city: string; type: string; status: string; plan_name: string; subscription_status: string; user_count: number; patient_count: number }>;
  users: Array<{ id: string; fullName: string; email: string; roleKey: string; clinicName: string | null; isActive: boolean }>;
  plans: Plan[];
  subscriptions: Subscription[];
  payments: Payment[];
  settings: PlatformSettings;
}

export function PlatformWorkspace({ section, clinicId }: { section: string; clinicId?: string }) {
  const { locale, calendar } = useAppStore();
  const [data, setData] = useState<PlatformPayload | null>(null);
  const [trialInput, setTrialInput] = useState(14);
  const [graceInput, setGraceInput] = useState(7);

  const load = useCallback(async () => {
    const res = await apiGet<PlatformPayload>("/api/platform");
    setData(res.data);
    setTrialInput(res.data.settings.defaultTrialDays);
    setGraceInput(res.data.settings.defaultGracePeriodDays);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const mutate = async (payload: Record<string, unknown>, msg: string) => {
    try {
      await apiPatch("/api/platform", payload);
      toast.success(msg);
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در انجام عملیات");
    }
  };

  if (!data) return <DashboardPageSkeleton />;

  if (section === "clinic-detail" && clinicId) {
    const clinic = data.clinics.find((c) => c.id === clinicId);
    return (
      <div className="space-y-4">
        <PageHeader title={clinic?.name ?? clinicId} breadcrumbs={[{ label: "کلینیک‌ها", href: "/platform/clinics" }, { label: clinic?.name ?? clinicId }]} />
        {clinic ? (
          <Card className="p-5 grid gap-4 sm:grid-cols-3 text-xs">
            <div><p className="text-muted-foreground">شهر / نوع</p><p className="font-semibold">{clinic.city} — {clinic.type}</p></div>
            <div><p className="text-muted-foreground">پلن / اشتراک</p><p className="font-semibold">{clinic.plan_name} ({clinic.subscription_status})</p></div>
            <div><p className="text-muted-foreground">کاربران / بیماران</p><p className="font-semibold cf-nums">{clinic.user_count} / {clinic.patient_count}</p></div>
          </Card>
        ) : <p className="text-xs text-muted-foreground">کلینیک یافت نشد.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="کنسول مدیریت پلتفرم ClinicFlow"
        description="مدیریت کلینیک‌های عضو، پلن‌ها، اشتراک‌ها، تایید پرداخت‌های دستی و تنظیمات سراسری SaaS."
        breadcrumbs={[{ label: "پلتفرم", href: "/platform/dashboard" }, { label: section }]}
      />

      {section === "dashboard" && (
        <>
          <Alert variant="info">
            <Info className="h-4 w-4" />
            <AlertDescription>مقادیر MRR و قیمت‌های پلن‌ها داده نمونه هستند.</AlertDescription>
          </Alert>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "کل کلینیک‌ها", value: formatNumber(data.metrics.totalClinics, locale) },
              { label: "کلینیک‌های فعال", value: formatNumber(data.metrics.activeClinics, locale) },
              { label: "کل کاربران پلتفرم", value: formatNumber(data.metrics.totalUsers, locale) },
              { label: "MRR ماهانه (نمونه)", value: formatToman(data.metrics.mrrSampleToman, locale) },
              { label: "اشتراک‌های در مهلت / منقضی", value: formatNumber(data.metrics.expiredSubscriptions, locale) },
              { label: "پرداخت‌های دستی در انتظار بررسی", value: formatNumber(data.metrics.pendingManualPayments, locale) },
            ].map((k) => (
              <Card key={k.label} className="p-4">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-2 text-xl font-bold text-foreground cf-nums">{k.value}</p>
              </Card>
            ))}
          </div>
        </>
      )}

      {(section === "dashboard" || section === "clinics") && (
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>کلینیک‌های عضو ({data.clinics.length})</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>نام کلینیک</TableHead><TableHead>پلن</TableHead><TableHead>کاربران / بیماران</TableHead><TableHead>وضعیت</TableHead><TableHead>اقدام</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.clinics.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/platform/clinics/${c.id}`} className="font-semibold text-foreground hover:text-primary">{c.name}</Link>
                    <p className="text-[11px] text-muted-foreground">{c.city} — {c.type}</p>
                  </TableCell>
                  <TableCell className="text-xs">{c.plan_name ?? "—"}</TableCell>
                  <TableCell className="text-xs cf-nums">{c.user_count} / {c.patient_count}</TableCell>
                  <TableCell><Badge variant={c.status === "active" ? "success" : c.status === "suspended" ? "destructive" : "warning"}>{c.status}</Badge></TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void mutate({ kind: "update_clinic_status", clinicId: c.id, status: c.status === "suspended" ? "active" : "suspended" }, "وضعیت کلینیک تغییر یافت")}
                    >
                      {c.status === "suspended" ? "فعال‌سازی" : "تعلیق"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {section === "users" && (
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>تمام کاربران پلتفرم ({data.users.length})</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>نام</TableHead><TableHead>ایمیل</TableHead><TableHead>نقش</TableHead><TableHead>کلینیک</TableHead><TableHead>وضعیت</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.fullName}</TableCell>
                  <TableCell className="font-mono text-xs" dir="ltr">{u.email}</TableCell>
                  <TableCell><Badge variant="outline">{u.roleKey}</Badge></TableCell>
                  <TableCell className="text-xs">{u.clinicName ?? "پلتفرم"}</TableCell>
                  <TableCell><Badge variant={u.isActive ? "success" : "muted"}>{u.isActive ? "فعال" : "غیرفعال"}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {section === "plans" && (
        <div className="grid gap-4 md:grid-cols-3">
          {data.plans.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle>{p.name}</CardTitle>
                <CardDescription>قیمت نمونه ماهانه: {formatToman(p.monthlyPriceToman, locale)}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p>دوره آزمایشی (Trial): <strong>{p.trialDays} روز</strong></p>
                <p>سقف پرسنل: {p.limits.staffMembers} | بیماران: {p.limits.activePatients}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => void mutate({ kind: "update_plan", planId: p.id, isActive: !p.isActive }, "وضعیت پلن به‌روزرسانی شد")}
                >
                  {p.isActive ? "غیرفعال کردن پلن" : "فعال کردن پلن"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {section === "subscriptions" && (
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>مدیریت اشتراک‌ها و دوره مهلت</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>کلینیک</TableHead><TableHead>پلن</TableHead><TableHead>وضعیت</TableHead><TableHead>انقضا</TableHead><TableHead>تغییر وضعیت</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.subscriptions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.clinicName}</TableCell>
                  <TableCell className="text-xs">{s.planName}</TableCell>
                  <TableCell><StatusBadge domain="subscription" value={s.status} /></TableCell>
                  <TableCell className="text-xs cf-nums">{formatClinicDate(s.expiresAt, { locale, calendar })}</TableCell>
                  <TableCell>
                    <select
                      value={s.status}
                      onChange={(e) => void mutate({ kind: "update_subscription", subscriptionId: s.id, status: e.target.value, gracePeriodDays: s.gracePeriodDays }, "وضعیت اشتراک تغییر یافت")}
                      className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                    >
                      <option value="trial">Trial</option>
                      <option value="active">Active</option>
                      <option value="grace_period">Grace Period</option>
                      <option value="expired">Expired (Read-only)</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {(section === "dashboard" || section === "payments") && (
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>بررسی و تایید پرداخت‌های دستی</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>کلینیک</TableHead><TableHead>پلن / روش</TableHead><TableHead>مبلغ نمونه</TableHead><TableHead>کد پیگیری</TableHead><TableHead>وضعیت / اقدام</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.payments.map((py) => (
                <TableRow key={py.id}>
                  <TableCell className="font-medium">{py.clinicName}</TableCell>
                  <TableCell className="text-xs">{py.planName}<div className="text-muted-foreground">{py.method}</div></TableCell>
                  <TableCell className="text-xs cf-nums">{formatToman(py.amountToman, locale)}</TableCell>
                  <TableCell className="font-mono text-xs" dir="ltr">{py.referenceCode}</TableCell>
                  <TableCell>
                    {py.status === "pending_review" ? (
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="success" onClick={() => void mutate({ kind: "review_payment", paymentId: py.id, decision: "approved", reviewNote: "تایید شده توسط مدیر کل" }, "پرداخت تایید و اشتراک فعال شد")}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> تایید
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => void mutate({ kind: "review_payment", paymentId: py.id, decision: "rejected", reviewNote: "رد شده" }, "پرداخت رد شد")}>
                          <XCircle className="h-3.5 w-3.5" /> رد
                        </Button>
                      </div>
                    ) : (
                      <Badge variant={py.status === "rejected" ? "destructive" : "success"}>{py.status}</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {section === "settings" && (
        <Card className="max-w-xl">
          <CardHeader><CardTitle>تنظیمات سراسری پلتفرم</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1"><Label>مدت پیش‌فرض دوره آزمایشی (Trial روز)</Label><Input type="number" dir="ltr" value={trialInput} onChange={(e) => setTrialInput(Number(e.target.value))} /></div>
            <div className="space-y-1"><Label>مدت پیش‌فرض دوره مهلت (Grace Period روز)</Label><Input type="number" dir="ltr" value={graceInput} onChange={(e) => setGraceInput(Number(e.target.value))} /></div>
            <Button onClick={() => void mutate({ kind: "update_settings", settings: { defaultTrialDays: trialInput, defaultGracePeriodDays: graceInput } }, "تنظیمات پلتفرم ذخیره شد")}>
              ذخیره تنظیمات
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
