"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { apiGet, apiPost, ApiClientError } from "@/lib/api-client";
import type { ServiceCategory } from "@/types/domain";

export default function NewServicePage() {
  const router = useRouter();
  const [cats, setCats] = useState<ServiceCategory[]>([]);
  const [form, setForm] = useState({
    categoryId: "",
    name: "",
    description: "",
    defaultDurationMinutes: 45,
    defaultPrice: "",
    requiresAppointment: true,
    requiresSpecialist: true,
    followUpEnabled: true,
    defaultFollowUpDays: 7,
  });

  useEffect(() => {
    void apiGet<ServiceCategory[]>("/api/service-categories").then((res) => {
      setCats(res.data);
      if (res.data[0]) setForm((f) => ({ ...f, categoryId: res.data[0].id }));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiPost<{ service: { id: string } }>("/api/services", {
        ...form,
        defaultDurationMinutes: Number(form.defaultDurationMinutes),
        defaultPrice: form.defaultPrice ? Number(form.defaultPrice) : null,
        defaultFollowUpDays: Number(form.defaultFollowUpDays),
      });
      toast.success("خدمت جدید در کاتالوگ ثبت شد");
      router.push(`/app/services/${res.data.service.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت خدمت (نیازمند دسترسی مدیر)");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="افزودن خدمت جدید" breadcrumbs={[{ label: "خدمات", href: "/app/services" }, { label: "جدید" }]} />
      <Card>
        <CardHeader><CardTitle>مشخصات خدمت</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>نام خدمت *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1">
                <Label>دسته‌بندی *</Label>
                <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-1"><Label>مدت پیش‌فرض (دقیقه)</Label><Input type="number" dir="ltr" value={form.defaultDurationMinutes} onChange={(e) => setForm({ ...form, defaultDurationMinutes: Number(e.target.value) })} /></div>
              <div className="space-y-1"><Label>تعرفه نمونه (تومان - اختیاری)</Label><Input type="number" dir="ltr" value={form.defaultPrice} onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>توضیحات</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="flex flex-wrap gap-5 text-xs">
              <label className="flex items-center gap-2"><Checkbox checked={form.requiresAppointment} onCheckedChange={(c) => setForm({ ...form, requiresAppointment: Boolean(c) })} /> نیازمند نوبت</label>
              <label className="flex items-center gap-2"><Checkbox checked={form.requiresSpecialist} onCheckedChange={(c) => setForm({ ...form, requiresSpecialist: Boolean(c) })} /> نیازمند متخصص</label>
              <label className="flex items-center gap-2"><Checkbox checked={form.followUpEnabled} onCheckedChange={(c) => setForm({ ...form, followUpEnabled: Boolean(c) })} /> پیگیری پس از خدمت فعال</label>
            </div>
            {form.followUpEnabled && (
              <div className="max-w-xs space-y-1">
                <Label>فاصله پیگیری پیش‌فرض (روز)</Label>
                <Input type="number" dir="ltr" value={form.defaultFollowUpDays} onChange={(e) => setForm({ ...form, defaultFollowUpDays: Number(e.target.value) })} />
              </div>
            )}
            <Button type="submit">ذخیره خدمت</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
