"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost, ApiClientError } from "@/lib/api-client";

function ResetInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("123456");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiPost("/api/auth/reset-password", { email, code, newPassword });
      toast.success("رمز عبور با موفقیت تغییر یافت.");
      router.push("/login");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تغییر رمز");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">تنظیم رمز عبور جدید</h1>
        <p className="text-xs text-muted-foreground">کد بازیابی (دمو: 123456) و رمز عبور جدید را وارد کنید.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1">
          <Label>ایمیل</Label>
          <Input type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>کد بازیابی</Label>
          <Input dir="ltr" required value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>رمز عبور جدید</Label>
          <Input type="password" dir="ltr" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال ذخیره..." : "ثبت رمز جدید"}
        </Button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-40 cf-skeleton rounded-md" />}>
      <ResetInner />
    </Suspense>
  );
}
