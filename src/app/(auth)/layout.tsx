import Link from "next/link";
import { CalendarCheck, CheckCircle2, Layers, ListChecks, ShieldCheck } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-background lg:grid-cols-12">
      {/* Form Column */}
      <div className="flex flex-col justify-between p-6 md:p-10 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-bold">
              CF
            </span>
            <span className="text-sm font-bold text-foreground">کلینیک‌فلو</span>
          </Link>
          <span className="text-[11px] text-muted-foreground">نسخه کامل Next.js + SQLite</span>
        </div>

        <div className="mx-auto my-8 w-full max-w-sm">{children}</div>

        <p className="text-[11px] text-muted-foreground">
          داده‌های پیش‌فرض جهت نمایش سناریوهای واقعی کلینیک هستند. ارسال پیامک و پرداخت‌ها در حالت شبیه‌ساز (Sandbox) اجرا می‌شوند.
        </p>
      </div>

      {/* Editorial Brand Side Panel */}
      <div className="hidden flex-col justify-between border-s border-border bg-sidebar p-12 lg:col-span-6 lg:flex xl:col-span-7">
        <div className="max-w-lg space-y-5">
          <p className="text-xs font-semibold text-primary">پلتفرم عملیاتی کلینیک‌های مدرن</p>
          <h2 className="text-2xl font-bold leading-snug text-foreground">
            هیچ بیمار، درمان نیمه‌تمام یا یادآوری دوره‌ای را از دست ندهید.
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            کلینیک‌فلو پرونده بیماران، نوبت‌دهی، سوابق خدمت، صف پیگیری‌های امروز و معوق و موتور اتوماسیون را در یک فضای یکپارچه فارسی (RTL) و انگلیسی (LTR) گرد هم می‌آورد.
          </p>
        </div>

        <div className="grid max-w-xl grid-cols-2 gap-3">
          {[
            { icon: ListChecks, title: "صف پیگیری هوشمند", desc: "تفکیک وضعیت انجام تسک از نتیجه تماس بیمار." },
            { icon: Layers, title: "تفکیک نوبت، ویزیت و خدمت", desc: "مدل داده دقیق با فیلدهای سفارشی هر خدمت." },
            { icon: CalendarCheck, title: "اتوماسیون با پیشگیری از تکرار", desc: "شرط‌های AND/OR، زنجیره اکشن و تاریخچه خطا." },
            { icon: ShieldCheck, title: "نقش‌ها و دسترسی چندسطحی", desc: "مدیریت Scopeهای Own، Assigned، Team و کلینیک." },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-lg border border-border bg-card p-4">
                <Icon className="mb-2 h-4 w-4 text-primary" />
                <p className="text-xs font-semibold text-foreground">{item.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            دندانپزشکی
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            زیبایی و پوست
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            پزشکی و فیزیوتراپی
          </span>
        </div>
      </div>
    </div>
  );
}
