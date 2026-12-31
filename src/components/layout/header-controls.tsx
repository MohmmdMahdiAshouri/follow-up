"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bell,
  Check,
  Globe,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  UserCog,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getDictionary } from "@/lib/i18n";
import { DEMO_ACCOUNTS } from "@/mock";
import { useAppStore } from "@/stores/app-store";

export function HeaderControls({ isPlatform = false }: { isPlatform?: boolean }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const {
    user,
    locale,
    setLocale,
    unreadNotifications,
    switchDemoAccount,
    logout,
  } = useAppStore();
  const dict = getDictionary(locale);
  const [switching, setSwitching] = useState(false);

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
    : "CF";

  const handleSwitchRole = async (email: string, label: string) => {
    setSwitching(true);
    try {
      const nextUser = await switchDemoAccount(email);
      toast.success(
        locale === "fa" ? `نقش به «${label}» تغییر یافت` : `Switched role to ${label}`,
      );
      if (nextUser?.roleKey === "super_admin") {
        router.push("/platform/dashboard");
      } else {
        router.push("/app/dashboard");
      }
      router.refresh();
    } catch {
      toast.error(locale === "fa" ? "خطا در تغییر نقش" : "Failed to switch role");
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success(locale === "fa" ? "با موفقیت خارج شدید" : "Signed out");
    router.push("/login");
  };

  return (
    <div className="flex items-center gap-1.5">
      {/* Notifications */}
      {!isPlatform && (
        <Button variant="ghost" size="icon" asChild className="relative" aria-label={dict.nav.notifications}>
          <Link href="/app/notifications">
            <Bell className="h-4 w-4" />
            {unreadNotifications > 0 && (
              <span className="absolute end-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground cf-nums">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </span>
            )}
          </Link>
        </Button>
      )}

      {/* Language Switcher */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={dict.locale.label}>
            <Globe className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{dict.locale.label}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => void setLocale("fa")}>
            <span className="flex-1">{dict.locale.fa}</span>
            {locale === "fa" && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void setLocale("en")}>
            <span className="flex-1">{dict.locale.en}</span>
            {locale === "en" && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Theme Switcher (Light / Dark / System) */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={dict.theme.label}>
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{dict.theme.label}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setTheme("light")}>
            <Sun className="h-4 w-4" />
            <span className="flex-1">{dict.theme.light}</span>
            {theme === "light" && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("dark")}>
            <Moon className="h-4 w-4" />
            <span className="flex-1">{dict.theme.dark}</span>
            {theme === "dark" && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("system")}>
            <Monitor className="h-4 w-4" />
            <span className="flex-1">{dict.theme.system}</span>
            {theme === "system" && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* User & Demo Role Switcher */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-9 gap-2 px-2">
            <Avatar className="h-7 w-7">
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="hidden flex-col items-start text-start md:flex">
              <span className="text-xs font-semibold leading-tight text-foreground">
                {user?.fullName ?? "..."}
              </span>
              <span className="text-[11px] leading-tight text-muted-foreground">
                {user ? dict.roles[user.roleKey] : ""}
              </span>
            </div>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">{user?.fullName}</div>
            <div className="text-[11px] font-normal text-muted-foreground" dir="ltr">
              {user?.email}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1">
              <UserCog className="h-3.5 w-3.5" />
              {locale === "fa" ? "تغییر سریع نقش (دمو)" : "Demo Role Switcher"}
            </span>
            <Badge variant="muted" className="px-1.5 py-0 text-[10px]">DEMO</Badge>
          </DropdownMenuLabel>
          {DEMO_ACCOUNTS.map((acc) => (
            <DropdownMenuItem
              key={acc.email}
              disabled={switching}
              onClick={() => void handleSwitchRole(acc.email, acc.label)}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="truncate">
                {acc.roleKey === "super_admin" && (
                  <ShieldCheck className="me-1 inline h-3.5 w-3.5 text-primary" />
                )}
                {acc.label} — {acc.name}
              </span>
              {user?.email === acc.email && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {!isPlatform && (
            <DropdownMenuItem asChild>
              <Link href="/app/settings">{dict.nav.settings}</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => void handleLogout()} className="text-destructive focus:text-destructive">
            <LogOut className="h-4 w-4" />
            <span>{locale === "fa" ? "خروج از حساب" : "Sign out"}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
