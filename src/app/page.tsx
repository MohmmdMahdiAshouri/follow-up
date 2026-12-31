import Link from "next/link";
import { Bot, CalendarDays, FileSpreadsheet, ListChecks, ShieldCheck, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-bold">
              CF
            </span>
            <span className="text-sm font-bold">کلینیک‌فلو</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">ورود</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">راه‌اندازی کلینیک</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 md:px-6 md:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-primary">
              مدیریت مراجعین، نوبت‌ها و پیگیری خودکار کلینیک
            </span>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-foreground md:text-4xl">
              ابزار عملیاتی روزانه کلینیک برای تبدیل پیگیری‌ها به مراجعات واقعی.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              کلینیک‌فلو یک سامانه تمام‌عیار (فرانت‌اند و بک‌اند Next.js + SQLite) برای مدیریت بیماران، نوبت‌دهی، ثبت ویزیت با فیلدهای سفارشی، صف پیگیری معوق، اتوماسیون چندمرحله‌ای، ورود فایل اکسل/CSV و کنترل دسترسی نقش‌محور است.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" asChild>
                <Link href="/login">ورود به پنل دمو</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/register">ایجاد کلینیک جدید</Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              رمز عبور حساب‌های دمو: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground" dir="ltr">ClinicFlow@1404</code>
            </p>
          </div>

          <div className="lg:col-span-5">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-sm font-semibold">نمای یک روز کاری در کلینیک</span>
                <span className="text-xs text-muted-foreground cf-nums">داده نمونه</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-border bg-background p-3">
                  <p className="text-[11px] text-muted-foreground">پیگیری‌های معوق</p>
                  <p className="mt-1 text-xl font-bold text-destructive cf-nums">۵</p>
                </div>
                <div className="rounded-md border border-border bg-background p-3">
                  <p className="text-[11px] text-muted-foreground">نوبت‌های امروز</p>
                  <p className="mt-1 text-xl font-bold text-primary cf-nums">۳</p>
                </div>
                <div className="rounded-md border border-border bg-background p-3">
                  <p className="text-[11px] text-muted-foreground">پرونده‌های فعال</p>
                  <p className="mt-1 text-xl font-bold text-foreground cf-nums">۲۳</p>
                </div>
                <div className="rounded-md border border-border bg-background p-3">
                  <p className="text-[11px] text-muted-foreground">نرخ تماس موفق</p>
                  <p className="mt-1 text-xl font-bold text-success cf-nums">۶۷٪</p>
                </div>
              </div>
              <div className="space-y-2 text-xs text-muted-foreground">
                <div className="flex items-center justify-between rounded-md bg-muted/60 px-3 py-2">
                  <span>قانون فعال: مراقبت پس از ایمپلنت</span>
                  <span className="font-medium text-success">فعال</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted/60 px-3 py-2">
                  <span>ایمپورت اکسل قدیمی (بدون ارسال پیامک)</span>
                  <span className="font-medium text-foreground">۱۸ رکورد</span>
                </div>
              </div>
            </Card>
          </div>
        </div>

        <section className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: ListChecks, title: "پیگیری و کانبان", desc: "نماهای همه، وظایف من، امروز، معوق و کانبان با تفکیک وضعیت و نتیجه تماس." },
            { icon: CalendarDays, title: "تقویم نوبت‌دهی", desc: "نمای روزانه، هفتگی و ماهانه همراه با هشدار تداخل پزشک و اتاق." },
            { icon: Stethoscope, title: "ویزیت و فیلدهای سفارشی", desc: "ثبت سریع و کامل ویزیت مستقل از نوبت با حفظ مقادیر تاریخی فیلدها." },
            { icon: Bot, title: "موتور اتوماسیون سرور", desc: "اجرای خودکار روی رویدادها با شروط AND/OR و کلید جلوگیری از تکرار." },
            { icon: FileSpreadsheet, title: "ورود اکسل و CSV", desc: "ویزارد ۸ مرحله‌ای با نگاشت ستون، تشخیص تکراری و دانلود گزارش خطا." },
            { icon: ShieldCheck, title: "پلتفرم چندکلینیکی", desc: "مدیریت نقش‌ها، دسترسی‌ها، اشتراک، دوره مهلت و پنل مجزای مدیر کل." },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="p-4">
                <Icon className="mb-2.5 h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">{f.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.desc}</p>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
