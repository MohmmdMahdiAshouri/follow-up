"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { useAppStore } from "@/stores/app-store";
import type { SessionUser } from "@/types/domain";

function VerifyInner() {
  const router = useRouter();
  const params = useSearchParams();
  const setUser = useAppStore((s) => s.setUser);
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("123456");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiPost<{ verified: boolean; user: SessionUser | null }>("/api/auth/verify", { email, code });
      if (res.data.user) setUser(res.data.user);
      toast.success("حساب کاربری با موفقیت تایید شد.");
      router.push("/onboarding/clinic-profile");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "کد نامعتبر است");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">تایید حساب کاربری</h1>
        <p className="text-xs text-muted-foreground">کد تایید ۶ رقمی را وارد کنید (کد نمایشی: 123456).</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="email">ایمیل</Label>
          <Input id="email" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="code">کد تایید</Label>
          <Input id="code" dir="ltr" className="text-center font-mono tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال تایید..." : "تایید و شروع راه‌اندازی"}
        </Button>
      </form>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="h-40 cf-skeleton rounded-md" />}>
      <VerifyInner />
    </Suspense>
  );
}
