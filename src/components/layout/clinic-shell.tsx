"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Building2,
  Calendar,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  ListChecks,
  Menu,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Settings,
  Shield,
  Stethoscope,
  Users,
  Workflow,
  Wrench,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { HeaderControls } from "./header-controls";

interface NavItem {
  href: string;
  labelKey: keyof ReturnType<typeof getDictionary>["nav"];
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
}

interface NavGroup {
  titleKey: keyof ReturnType<typeof getDictionary>["nav"]["groups"];
  items: NavItem[];
}

const CLINIC_NAV_GROUPS: NavGroup[] = [
  {
    titleKey: "overview",
    items: [
      { href: "/app/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
      { href: "/app/reports", labelKey: "reports", icon: BarChart3 },
    ],
  },
  {
    titleKey: "operations",
    items: [
      { href: "/app/patients", labelKey: "patients", icon: Users, matchPrefix: "/app/patients" },
      { href: "/app/appointments", labelKey: "appointments", icon: Calendar, matchPrefix: "/app/appointments" },
      { href: "/app/visits", labelKey: "visits", icon: Stethoscope, matchPrefix: "/app/visits" },
      { href: "/app/services", labelKey: "services", icon: Wrench, matchPrefix: "/app/services" },
    ],
  },
  {
    titleKey: "automation",
    items: [
      { href: "/app/follow-ups", labelKey: "followUps", icon: ListChecks, matchPrefix: "/app/follow-ups" },
      { href: "/app/automation", labelKey: "automation", icon: Bot, matchPrefix: "/app/automation" },
      { href: "/app/communications", labelKey: "communications", icon: MessageSquare, matchPrefix: "/app/communications" },
    ],
  },
  {
    titleKey: "management",
    items: [
      { href: "/app/import", labelKey: "import", icon: FileSpreadsheet, matchPrefix: "/app/import" },
      { href: "/app/staff", labelKey: "staff", icon: Shield, matchPrefix: "/app/staff" },
      { href: "/app/roles", labelKey: "roles", icon: Workflow, matchPrefix: "/app/roles" },
      { href: "/app/audit-logs", labelKey: "auditLogs", icon: Activity, matchPrefix: "/app/audit-logs" },
      { href: "/app/settings", labelKey: "settings", icon: Settings, matchPrefix: "/app/settings" },
      { href: "/app/subscription", labelKey: "subscription", icon: CreditCard, matchPrefix: "/app/subscription" },
    ],
  },
];

function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const locale = useAppStore((s) => s.locale);
  const user = useAppStore((s) => s.user);
  const dict = getDictionary(locale);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand header */}
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground font-bold text-sm">
          CF
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight text-foreground">{dict.appName}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {user?.clinic?.name ?? (locale === "fa" ? "فضای کلینیک" : "Clinic Workspace")}
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2.5 py-3">
        <nav aria-label="منوی اصلی" className="space-y-4">
          {CLINIC_NAV_GROUPS.map((group) => (
            <div key={group.titleKey} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-1 text-[11px] font-semibold text-muted-foreground">
                  {dict.nav.groups[group.titleKey]}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.matchPrefix
                  ? pathname.startsWith(item.matchPrefix)
                  : pathname === item.href;
                const label = dict.nav[item.labelKey] as string;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                        : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Clinic Identity Footer */}
      {!collapsed && (
        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center gap-2 rounded-md border border-border bg-card p-2.5">
            <Building2 className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {user?.clinic?.name ?? "—"}
              </p>
              <div className="flex items-center gap-1.5 pt-0.5">
                <Badge variant="muted" className="px-1.5 py-0 text-[10px]">
                  {dict.common.demoDataBadge}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ClinicShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, authLoading, locale, sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenuOpen } =
    useAppStore();
  const dict = getDictionary(locale);

  if (authLoading) {
    return (
      <div className="flex min-h-dvh bg-background">
        <aside className="hidden w-64 shrink-0 border-e border-border bg-sidebar p-4 lg:block">
          <Skeleton className="h-9 w-full" />
          <div className="mt-6 space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </aside>
        <div className="flex flex-1 flex-col">
          <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-8 w-44" />
          </header>
          <main className="flex-1 p-6">
            <Skeleton className="h-64 w-full" />
          </main>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-6 text-center">
        <div className="max-w-sm space-y-4 rounded-lg border border-border bg-card p-6">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md bg-primary text-primary-foreground font-bold">
            CF
          </div>
          <h1 className="text-lg font-bold text-foreground">
            {locale === "fa" ? "ورود به فضای کاری کلینیک" : "Sign in to Clinic Workspace"}
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {locale === "fa"
              ? "برای مشاهده پرونده بیماران، پیگیری‌ها و تنظیمات اتوماسیون وارد حساب کاربری شوید."
              : "Please sign in to access patients, follow-ups, and automation tools."}
          </p>
          <Button className="w-full" onClick={() => router.push("/login")}>
            {locale === "fa" ? "رفتن به صفحه ورود" : "Go to Login"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full bg-background">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-e border-sidebar-border transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-dvh",
          sidebarCollapsed ? "w-16" : "w-64",
        )}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile Drawer Sidebar */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="start" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>{dict.appName}</SheetTitle>
          </SheetHeader>
          <SidebarContent collapsed={false} onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-card/95 px-3 backdrop-blur-sm md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={locale === "fa" ? "باز کردن منو" : "Open menu"}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? "گسترش منو" : "جمع کردن منو"}
            >
              {sidebarCollapsed ? <PanelRightOpen className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}
            </Button>
            <div className="hidden min-w-0 items-center gap-2 sm:flex">
              <span className="truncate text-sm font-semibold text-foreground">
                {user.clinic?.name ?? dict.appName}
              </span>
              {user.subscriptionStatus === "trial" && (
                <Badge variant="info">{dict.status.subscription.trial}</Badge>
              )}
              {user.subscriptionStatus === "grace_period" && (
                <Badge variant="warning">{dict.status.subscription.grace_period}</Badge>
              )}
            </div>
          </div>
          <HeaderControls />
        </header>

        {user.isReadOnlyMode && (
          <div className="px-4 pt-4 md:px-6">
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 w-full">
                <span>{dict.common.readOnlyBanner}</span>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/app/subscription">{dict.nav.subscription}</Link>
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
