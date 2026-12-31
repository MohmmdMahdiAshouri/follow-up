"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DashboardPageSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet, apiPost, ApiClientError } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { formatToman } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { Invoice, Payment, Plan, Subscription } from "@/types/domain";

interface SubPayload {
  subscription: Subscription | null;
  plans: Plan[];
  payments: Payment[];
  invoices: Invoice[];
}

export function SubscriptionWorkspace({ tab }: { tab: string }) {
  const { locale, calendar } = useAppStore();
  const [data, setData] = useState<SubPayload | null>(null);
  const [checkoutPlan, setCheckoutPlan] = useState<Plan | null>(null);
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [method, setMethod] = useState<"online_simulated" | "manual_bank_transfer">("online_simulated");
  const [refCode, setRefCode] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const res = await apiGet<SubPayload>("/api/subscription");
    setData(res.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitCheckout = async () => {
    if (!checkoutPlan) return;
    setSubmitting(true);
    try {
      const res = await apiPost<{ message: string }>("/api/subscription", {
        planId: checkoutPlan.id,
        billingPeriod: period,
        method,
        referenceCode: refCode || undefined,
        receiptNote: note || undefined,
      });
      toast.success(res.data.message);
      setCheckoutPlan(null);
      setRefCode("");
      setNote("");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت درخواست");
    } finally {
      setSubmitting(false);
    }
  };

  if (!data || !data.subscription) return <DashboardPageSkeleton />;
  const { subscription, plans, payments, invoices } = data;
  const usage = subscription.usage;
  const limits = subscription.limits;

  const usageRows = usage && limits ? [
    { label: "اعضای تیم", used: usage.staffMembers, max: limits.staffMembers },
    { label: "بیماران فعال", used: usage.activePatients, max: limits.activePatients },
    { label: "پیامک ماهانه", used: usage.monthlySms, max: limits.monthlySms },
    { label: "قوانین اتوماسیون", used: usage.automationRules, max: limits.automationRules },
    { label: "فیلدهای سفارشی", used: usage.customFields, max: limits.customFields },
  ] : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="اشتراک و صورتحساب"
        description="وضعیت اشتراک، مصرف منابع، مقایسه پلن‌ها و تاریخچه فاکتورها."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "اشتراک" }]}
      />

      <Alert variant="info">
        <Info className="h-4 w-4" />
        <AlertDescription>
          تمامی مبالغ و سقف‌های مصرف نمایشی هستند. پرداخت آنلاین در حالت شبیه‌ساز اجرا می‌شود و هیچ تراکنش واقعی بانکی انجام نمی‌گیرد.
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap gap-1.5">
        {[
          { slug: "overview", href: "/app/subscription", label: "نمای کلی" },
          { slug: "plans", href: "/app/subscription/plans", label: "پلن‌ها" },
          { slug: "billing", href: "/app/subscription/billing", label: "پرداخت‌ها" },
          { slug: "invoices", href: "/app/subscription/invoices", label: "فاکتورها" },
        ].map((t) => (
          <Link key={t.slug} href={t.href} className={`rounded-md border px-3 py-1.5 text-xs font-medium ${tab === t.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>پلن فعلی: {subscription.planName}</CardTitle>
                <StatusBadge domain="subscription" value={subscription.status} />
              </div>
              <CardDescription>
                دوره: {subscription.billingPeriod === "yearly" ? "سالانه" : "ماهانه"} | انقضا: {formatClinicDate(subscription.expiresAt, { locale, calendar })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-md bg-muted/40 p-3 flex justify-between">
                <span>دوره مهلت پس از انقضا (Grace Period)</span>
                <strong className="cf-nums">{subscription.gracePeriodDays} روز</strong>
              </div>
              <Button size="sm" asChild><Link href="/app/subscription/plans">تغییر یا تمدید پلن</Link></Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>مصرف سهمیه پلن</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {usageRows.map((u) => {
                const pct = Math.min(100, Math.round((u.used / Math.max(1, u.max)) * 100));
                return (
                  <div key={u.label} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span>{u.label}</span>
                      <span className="cf-nums text-muted-foreground">{u.used} / {u.max}</span>
                    </div>
                    <Progress value={pct} />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "plans" && (
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <Card key={p.id} className={`flex flex-col justify-between ${p.isPopular ? "border-primary" : ""}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{p.name}</CardTitle>
                  {p.isPopular && <Badge variant="info">پیشنهادی</Badge>}
                </div>
                <CardDescription>{p.description}</CardDescription>
                <p className="pt-2 text-lg font-bold text-foreground cf-nums">{formatToman(p.monthlyPriceToman, locale)} <span className="text-xs font-normal text-muted-foreground">/ ماه (نمونه)</span></p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />{f}</li>
                  ))}
                </ul>
                <Button className="w-full" variant={subscription.planId === p.id ? "outline" : "default"} onClick={() => setCheckoutPlan(p)}>
                  {subscription.planId === p.id ? "تمدید این پلن" : "انتخاب پلن"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "billing" && (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader><TableRow><TableHead>پلن</TableHead><TableHead>روش</TableHead><TableHead>مبلغ نمونه</TableHead><TableHead>کد پیگیری</TableHead><TableHead>وضعیت</TableHead></TableRow></TableHeader>
            <TableBody>
              {payments.map((py) => (
                <TableRow key={py.id}>
                  <TableCell className="text-xs font-medium">{py.planName}</TableCell>
                  <TableCell className="text-xs">{py.method === "online_simulated" ? "آنلاین (شبیه‌ساز)" : "واریز دستی"}</TableCell>
                  <TableCell className="text-xs cf-nums">{formatToman(py.amountToman, locale)}</TableCell>
                  <TableCell className="font-mono text-xs" dir="ltr">{py.referenceCode}</TableCell>
                  <TableCell><Badge variant={py.status === "pending_review" ? "warning" : py.status === "rejected" ? "destructive" : "success"}>{py.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {tab === "invoices" && (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader><TableRow><TableHead>شماره فاکتور</TableHead><TableHead>پلن</TableHead><TableHead>مبلغ نمونه</TableHead><TableHead>تاریخ صدور</TableHead><TableHead>وضعیت</TableHead></TableRow></TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs" dir="ltr">{inv.invoiceNumber}</TableCell>
                  <TableCell className="text-xs">{inv.planName}</TableCell>
                  <TableCell className="text-xs cf-nums">{formatToman(inv.amountToman, locale)}</TableCell>
                  <TableCell className="text-xs cf-nums">{formatClinicDate(inv.issuedAt, { locale, calendar })}</TableCell>
                  <TableCell><Badge variant={inv.status === "paid_sample" ? "success" : "warning"}>{inv.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={checkoutPlan !== null} onOpenChange={(o) => !o && setCheckoutPlan(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>تمدید / انتخاب پلن {checkoutPlan?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={period === "monthly" ? "default" : "outline"} onClick={() => setPeriod("monthly")}>ماهانه</Button>
              <Button type="button" variant={period === "yearly" ? "default" : "outline"} onClick={() => setPeriod("yearly")}>سالانه (۲ ماه هدیه)</Button>
            </div>
            <div className="space-y-1">
              <Label>روش پرداخت</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
                <option value="online_simulated">پرداخت آنلاین (شبیه‌ساز غیرواقعی)</option>
                <option value="manual_bank_transfer">ثبت فیش انتقال بانکی (بررسی مدیر کل)</option>
              </select>
            </div>
            {method === "manual_bank_transfer" && (
              <>
                <div className="space-y-1"><Label>کد پیگیری بانکی</Label><Input dir="ltr" value={refCode} onChange={(e) => setRefCode(e.target.value)} placeholder="TRF-..." /></div>
                <div className="space-y-1"><Label>توضیحات فیش</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckoutPlan(null)}>انصراف</Button>
            <Button disabled={submitting} onClick={() => void submitCheckout()}>
              {method === "online_simulated" ? "اجرای شبیه‌سازی" : "ثبت جهت بررسی"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
