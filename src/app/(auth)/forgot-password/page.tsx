"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost, ApiClientError } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiPost<{ message: string }>("/api/auth/forgot-password", { email });
      toast.success(res.data.message);
      router.push(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ارسال درخواست");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">بازیابی رمز عبور</h1>
        <p className="text-xs text-muted-foreground">ایمیل حساب کاربری را برای دریافت کد بازیابی وارد کنید.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="email">ایمیل</Label>
          <Input id="email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال ارسال..." : "دریافت کد بازیابی"}
        </Button>
      </form>
      <p className="text-center text-xs">
        <Link href="/login" className="text-primary hover:underline">بازگشت به ورود</Link>
      </p>
    </div>
  );
}
