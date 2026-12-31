"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { apiGet, apiPost, ApiClientError } from "@/lib/api-client";

const schema = z.object({
  fullName: z.string().min(2, "نام بیمار الزامی است"),
  phone: z.string().min(10, "شماره موبایل معتبر وارد کنید"),
  gender: z.enum(["female", "male", "other"]).optional(),
  status: z.enum(["lead", "active", "follow_up_required", "inactive"]),
  leadSource: z.string().min(1),
  assignedStaffId: z.string().optional(),
  tagsText: z.string().optional(),
  internalNotes: z.string().optional(),
  address: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function NewPatientPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<{ id: string; fullName: string }[]>([]);
  const [duplicates, setDuplicates] = useState<{ id: string; fullName: string; phone: string; status: string }[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: "",
      phone: "",
      gender: "female",
      status: "lead",
      leadSource: "اینستاگرام",
      assignedStaffId: "",
      tagsText: "",
      internalNotes: "",
      address: "",
    },
  });

  const phoneValue = form.watch("phone");

  useEffect(() => {
    void apiGet<{ staff: { id: string; fullName: string }[] }>("/api/staff")
      .then((res) => setStaff(res.data.staff))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!phoneValue || phoneValue.replace(/\D/g, "").length < 10) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(() => {
      void apiGet<{ duplicates: { id: string; fullName: string; phone: string; status: string }[] }>(
        `/api/patients/check-duplicate?phone=${encodeURIComponent(phoneValue)}`,
      )
        .then((res) => setDuplicates(res.data.duplicates))
        .catch(() => undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [phoneValue]);

  const onSubmit = async (values: FormValues) => {
    try {
      const tags = (values.tagsText ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiPost<{ patient: { id: string }; automationsTriggered: number }>("/api/patients", {
        ...values,
        tags,
      });
      toast.success(
        res.data.automationsTriggered > 0
          ? `پرونده ثبت شد و ${res.data.automationsTriggered} قانون اتوماسیون اجرا گردید.`
          : "پرونده بیمار با موفقیت ثبت شد.",
      );
      router.push(`/app/patients/${res.data.patient.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت بیمار");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="ثبت بیمار جدید"
        description="بر اساس شماره موبایل، موارد تکراری در همین کلینیک بررسی می‌شوند اما ادغام خودکار انجام نمی‌شود."
        breadcrumbs={[
          { label: "داشبورد", href: "/app/dashboard" },
          { label: "بیماران", href: "/app/patients" },
          { label: "بیمار جدید" },
        ]}
      />

      {duplicates.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <div className="space-y-1">
            <AlertTitle>هشدار شماره موبایل تکراری</AlertTitle>
            <AlertDescription>
              پرونده‌هایی با این شماره موبایل در کلینیک وجود دارند. لطفاً پیش از ثبت بررسی کنید:
              <div className="mt-1.5 flex flex-wrap gap-2">
                {duplicates.map((d) => (
                  <Link key={d.id} href={`/app/patients/${d.id}`} className="underline font-semibold">
                    {d.fullName} ({d.phone})
                  </Link>
                ))}
              </div>
            </AlertDescription>
          </div>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>اطلاعات پایه پرونده</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">نام و نام خانوادگی *</Label>
              <Input id="fullName" placeholder="مثال: سارا محمدی" {...form.register("fullName")} />
              {form.formState.errors.fullName && (
                <p className="text-xs text-destructive">{form.formState.errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">شماره موبایل *</Label>
              <Input id="phone" dir="ltr" placeholder="09121234567" {...form.register("phone")} />
              {form.formState.errors.phone && (
                <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="status">وضعیت بیمار</Label>
              <select id="status" {...form.register("status")} className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="lead">سرنخ (Lead)</option>
                <option value="active">فعال</option>
                <option value="follow_up_required">نیازمند پیگیری</option>
                <option value="inactive">غیرفعال</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="leadSource">منبع جذب</Label>
              <select id="leadSource" {...form.register("leadSource")} className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="اینستاگرام">اینستاگرام</option>
                <option value="تبلیغات گوگل">تبلیغات گوگل</option>
                <option value="مراجعه حضوری">مراجعه حضوری</option>
                <option value="تماس تلفنی">تماس تلفنی</option>
                <option value="معرفی بیمار">معرفی بیمار</option>
                <option value="وب‌سایت">وب‌سایت</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assignedStaffId">کارشناس مسئول</Label>
              <select id="assignedStaffId" {...form.register("assignedStaffId")} className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="">انتخاب نشده</option>
                {staff.map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tagsText">برچسب‌ها (با کاما جدا کنید)</Label>
              <Input id="tagsText" placeholder="ایمپلنت, VIP" {...form.register("tagsText")} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="address">نشانی</Label>
              <Input id="address" placeholder="تهران..." {...form.register("address")} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="internalNotes">یادداشت داخلی اولیه</Label>
              <Textarea id="internalNotes" rows={3} {...form.register("internalNotes")} />
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-2 pt-2">
              <Button type="button" variant="outline" asChild>
                <Link href="/app/patients">انصراف</Link>
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "در حال ثبت..." : "ذخیره پرونده بیمار"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
