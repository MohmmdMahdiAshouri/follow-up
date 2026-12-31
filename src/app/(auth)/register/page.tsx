"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { useAppStore } from "@/stores/app-store";
import type { SessionUser } from "@/types/domain";

const registerSchema = z.object({
  fullName: z.string().min(2, "نام و نام خانوادگی الزامی است"),
  clinicName: z.string().min(2, "نام کلینیک الزامی است"),
  clinicType: z.enum(["dental", "beauty", "medical", "physiotherapy", "other"]),
  phone: z.string().min(10, "شماره موبایل معتبر وارد کنید"),
  email: z.string().email("ایمیل معتبر وارد کنید"),
  password: z.string().min(8, "رمز عبور حداقل ۸ کاراکتر باشد"),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const setUser = useAppStore((s) => s.setUser);
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      clinicName: "",
      clinicType: "dental",
      phone: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: RegisterForm) => {
    try {
      const res = await apiPost<{ user: SessionUser; demoVerificationCode: string }>("/api/auth/register", values);
      setUser(res.data.user);
      toast.success(`کلینیک ثبت شد. کد تایید آزمایشی: ${res.data.demoVerificationCode}`);
      router.push(`/verify?email=${encodeURIComponent(values.email)}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت‌نام");
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">راه‌اندازی کلینیک جدید</h1>
        <p className="text-xs text-muted-foreground">اطلاعات پایه را وارد کنید تا ویزارد راه‌اندازی آغاز شود.</p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
        <div className="space-y-1">
          <Label htmlFor="fullName">نام و نام خانوادگی مالک/مدیر</Label>
          <Input id="fullName" placeholder="دکتر سپهر رحمانی" {...form.register("fullName")} />
          {form.formState.errors.fullName && <p className="text-xs text-destructive">{form.formState.errors.fullName.message}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor="clinicName">نام کلینیک</Label>
          <Input id="clinicName" placeholder="کلینیک دندانپزشکی مهر" {...form.register("clinicName")} />
          {form.formState.errors.clinicName && <p className="text-xs text-destructive">{form.formState.errors.clinicName.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="clinicType">نوع کلینیک</Label>
            <select
              id="clinicType"
              {...form.register("clinicType")}
              className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="dental">دندانپزشکی</option>
              <option value="beauty">زیبایی و پوست</option>
              <option value="medical">پزشکی</option>
              <option value="physiotherapy">فیزیوتراپی</option>
              <option value="other">سایر / سفارشی</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="phone">شماره تماس</Label>
            <Input id="phone" dir="ltr" placeholder="09121234567" {...form.register("phone")} />
            {form.formState.errors.phone && <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>}
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="email">ایمیل</Label>
          <Input id="email" type="email" dir="ltr" placeholder="info@clinic.ir" {...form.register("email")} />
          {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor="password">رمز عبور</Label>
          <Input id="password" type="password" dir="ltr" placeholder="حداقل ۸ کاراکتر" {...form.register("password")} />
          {form.formState.errors.password && <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>}
        </div>

        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "در حال ایجاد..." : "ایجاد حساب و ادامه"}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        قبلاً ثبت‌نام کرده‌اید؟{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          ورود به سیستم
        </Link>
      </p>
    </div>
  );
}
