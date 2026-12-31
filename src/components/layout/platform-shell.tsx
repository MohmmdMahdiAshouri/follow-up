"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  Layers,
  Menu,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { HeaderControls } from "./header-controls";

const PLATFORM_NAV = [
  { href: "/platform/dashboard", labelKey: "platformDashboard" as const, icon: LayoutDashboard },
  { href: "/platform/clinics", labelKey: "platformClinics" as const, icon: Building2 },
  { href: "/platform/users", labelKey: "platformUsers" as const, icon: Users },
  { href: "/platform/plans", labelKey: "platformPlans" as const, icon: Layers },
  { href: "/platform/subscriptions", labelKey: "platformSubscriptions" as const, icon: CreditCard },
  { href: "/platform/payments", labelKey: "platformPayments" as const, icon: Receipt },
  { href: "/platform/settings", labelKey: "platformSettings" as const, icon: Settings },
];

function PlatformSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);

  return (
    <div className="flex h-full flex-col bg-platform-sidebar text-platform-sidebar-foreground">
      <div className="flex h-14 items-center gap-2.5 border-b border-platform-sidebar-border px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-platform-accent text-platform-accent-foreground">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight">ClinicFlow Admin</p>
          <p className="truncate text-[11px] text-platform-sidebar-muted">
            {dict.nav.groups.platform}
          </p>
        </div>
      </div>

      <nav aria-label="منوی مدیریت پلتفرم" className="flex-1 space-y-1 p-3">
        {PLATFORM_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-platform-sidebar-accent text-platform-sidebar-foreground font-semibold"
                  : "text-platform-sidebar-muted hover:bg-platform-sidebar-accent/70 hover:text-platform-sidebar-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{dict.nav[item.labelKey]}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-platform-sidebar-border p-3">
        <Badge variant="outline" className="w-full justify-center border-platform-sidebar-border text-platform-sidebar-muted">
          Super Admin Shell
        </Badge>
      </div>
    </div>
  );
}

export function PlatformShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, authLoading, locale, mobileMenuOpen, setMobileMenuOpen } = useAppStore();

  if (!authLoading && (!user || user.roleKey !== "super_admin")) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-platform-surface p-6 text-center">
        <div className="max-w-sm space-y-3 rounded-lg border border-border bg-card p-6">
          <ShieldCheck className="mx-auto h-9 w-9 text-platform-accent" />
          <h1 className="text-base font-bold text-foreground">
            {locale === "fa" ? "دسترسی محدود به مدیر کل پلتفرم" : "Super Admin Access Required"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {locale === "fa"
              ? "برای ورود به پنل مدیریت SaaS با حساب مدیر کل وارد شوید."
              : "Sign in with the Super Admin demo account to access this console."}
          </p>
          <Button className="w-full" onClick={() => router.push("/login")}>
            {locale === "fa" ? "ورود به حساب" : "Sign In"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full bg-platform-surface">
      <aside className="hidden w-64 shrink-0 border-e border-platform-sidebar-border lg:sticky lg:top-0 lg:block lg:h-dvh">
        <PlatformSidebar />
      </aside>
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="start" className="w-64 p-0 border-platform-sidebar-border">
          <SheetHeader className="sr-only">
            <SheetTitle>Platform Admin</SheetTitle>
          </SheetHeader>
          <PlatformSidebar onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card px-4 md:px-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileMenuOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <Badge className="bg-platform-accent text-platform-accent-foreground border-transparent">
              {locale === "fa" ? "پنل مدیریت پلتفرم" : "Platform Console"}
            </Badge>
          </div>
          <HeaderControls isPlatform />
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
