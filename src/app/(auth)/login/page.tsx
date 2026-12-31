"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { DEMO_ACCOUNTS } from "@/mock";
import { useAppStore } from "@/stores/app-store";
import type { SessionUser } from "@/types/domain";

const loginSchema = z.object({
  email: z.string().email("ایمیل معتبر وارد کنید"),
  password: z.string().min(6, "رمز عبور حداقل ۶ کاراکتر باشد"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const setUser = useAppStore((s) => s.setUser);
  const refreshNotifications = useAppStore((s) => s.refreshNotifications);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "owner@labkhand.ir", password: "ClinicFlow@1404" },
  });

  const redirectUser = (user: SessionUser) => {
    if (user.roleKey === "super_admin") {
      router.push("/platform/dashboard");
    } else {
      router.push("/app/dashboard");
    }
    router.refresh();
  };

  const onSubmit = async (values: LoginForm) => {
    try {
      const res = await apiPost<{ user: SessionUser }>("/api/auth/login", values);
      setUser(res.data.user);
      await refreshNotifications();
      toast.success(`خوش آمدید، ${res.data.user.fullName}`);
      redirectUser(res.data.user);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ورود");
    }
  };

  const loginDemo = async (email: string) => {
    setDemoLoading(email);
    try {
      const res = await apiPost<{ user: SessionUser }>("/api/auth/demo-switch", { email });
      setUser(res.data.user);
      await refreshNotifications();
      toast.success(`وارد شدید: ${res.data.user.fullName}`);
      redirectUser(res.data.user);
    } catch {
      toast.error("ورود با حساب دمو ناموفق بود");
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">ورود به حساب کاربری</h1>
        <p className="text-xs text-muted-foreground">برای مدیریت کلینیک و صف پیگیری‌ها وارد شوید.</p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">ایمیل سازمانی</Label>
          <Input id="email" type="email" dir="ltr" placeholder="owner@labkhand.ir" {...form.register("email")} />
          {form.formState.errors.email && (
            <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">رمز عبور</Label>
            <Link href="/forgot-password" className="text-xs text-primary hover:underline">
              فراموشی رمز عبور؟
            </Link>
          </div>
          <Input id="password" type="password" dir="ltr" {...form.register("password")} />
          {form.formState.errors.password && (
            <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "در حال بررسی..." : "ورود به سیستم"}
        </Button>
      </form>

      <div className="space-y-2.5 border-t border-border pt-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-foreground">ورود سریع با نقش‌های نمایشی</p>
          <Badge variant="muted" className="text-[10px]">دمو</Badge>
        </div>
        <div className="grid gap-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={demoLoading !== null}
              onClick={() => void loginDemo(acc.email)}
              className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-start text-xs transition-colors hover:bg-accent cursor-pointer disabled:opacity-60"
            >
              <span className="font-medium text-foreground">
                {acc.roleKey === "super_admin" && (
                  <ShieldCheck className="me-1 inline h-3.5 w-3.5 text-primary" />
                )}
                {acc.label} — {acc.name}
              </span>
              <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                {demoLoading === acc.email ? "..." : acc.email}
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        حساب کلینیک ندارید؟{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          ثبت‌نام و راه‌اندازی
        </Link>
      </p>
    </div>
  );
}
