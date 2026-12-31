"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/page-header";
import { apiGet, apiPatch, apiPost, ApiClientError } from "@/lib/api-client";
import type { CustomFieldType, Service, ServiceCustomField } from "@/types/domain";

export default function CustomFieldsBuilderPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [fields, setFields] = useState<ServiceCustomField[]>([]);
  const [copyFromId, setCopyFromId] = useState("");
  const [form, setForm] = useState<{
    label: string;
    key: string;
    type: CustomFieldType;
    required: boolean;
    optionsText: string;
  }>({
    label: "",
    key: "",
    type: "text",
    required: false,
    optionsText: "",
  });

  const load = useCallback(async () => {
    const res = await apiGet<{ services: Service[]; customFields: ServiceCustomField[] }>("/api/services");
    setServices(res.data.services);
    setFields(res.data.customFields);
    if (!selectedServiceId && res.data.services[0]) {
      setSelectedServiceId(res.data.services[0].id);
    }
  }, [selectedServiceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const serviceFields = fields.filter((f) => f.serviceId === selectedServiceId);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const options = form.optionsText.split(",").map((s) => s.trim()).filter(Boolean);
      await apiPost("/api/service-custom-fields", {
        serviceId: selectedServiceId,
        label: form.label,
        key: form.key,
        type: form.type,
        required: form.required,
        options,
        sortOrder: serviceFields.length + 1,
      });
      setForm({ label: "", key: "", type: "text", required: false, optionsText: "" });
      toast.success("فیلد سفارشی اضافه شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در افزودن فیلد");
    }
  };

  const toggleActive = async (f: ServiceCustomField) => {
    try {
      await apiPatch("/api/service-custom-fields", { id: f.id, isActive: !f.isActive });
      toast.success("وضعیت فیلد تغییر کرد (مقادیر قدیمی در سوابق حفظ می‌شوند)");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا");
    }
  };

  const copyConfig = async () => {
    if (!copyFromId || !selectedServiceId) return;
    try {
      const res = await apiPost<{ copied: number }>("/api/service-custom-fields", {
        copyFromServiceId: copyFromId,
        targetServiceId: selectedServiceId,
      });
      toast.success(`${res.data.copied} فیلد با موفقیت کپی شد`);
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در کپی");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="سازنده فیلدهای سفارشی خدمات"
        description="تغییر یا غیرفعال‌سازی فیلدها روی سوابق خدمت قبلی اثر مخرب ندارد و مقادیر ثبت‌شده حفظ می‌شوند."
        breadcrumbs={[{ label: "خدمات", href: "/app/services" }, { label: "فیلدهای سفارشی" }]}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-64 space-y-1">
          <Label>انتخاب خدمت</Label>
          <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={selectedServiceId} onChange={(e) => setSelectedServiceId(e.target.value)}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <div className="w-56 space-y-1">
            <Label>کپی فیلدها از خدمت دیگر</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={copyFromId} onChange={(e) => setCopyFromId(e.target.value)}>
              <option value="">انتخاب مبدا...</option>
              {services.filter((s) => s.id !== selectedServiceId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void copyConfig()}>
            <Copy className="h-3.5 w-3.5" /> کپی پیکربندی
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>فیلدهای تعریف‌شده ({serviceFields.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {serviceFields.length === 0 ? (
              <p className="text-xs text-muted-foreground">برای این خدمت هنوز فیلد سفارشی تعریف نشده است.</p>
            ) : (
              serviceFields.map((f) => (
                <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{f.label}</span>
                      {f.required && <Badge variant="warning" className="text-[10px]">الزامی</Badge>}
                      <Badge variant="outline" className="text-[10px]">{f.type}</Badge>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground" dir="ltr">{f.key}</p>
                    {f.options.length > 0 && <p className="mt-1 text-[11px] text-muted-foreground">گزینه‌ها: {f.options.join("، ")}</p>}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{f.isActive ? "فعال" : "غیرفعال"}</span>
                    <Switch checked={f.isActive} onCheckedChange={() => void toggleActive(f)} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>افزودن فیلد جدید</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="space-y-1"><Label>برچسب فارسی</Label><Input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="مثال: برند فیلر" /></div>
              <div className="space-y-1"><Label>کلید انگلیسی</Label><Input required dir="ltr" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="filler_brand" /></div>
              <div className="space-y-1">
                <Label>نوع فیلد</Label>
                <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CustomFieldType })}>
                  <option value="text">متن کوتاه (Text)</option>
                  <option value="textarea">متن طولانی (Textarea)</option>
                  <option value="number">عددی (Number)</option>
                  <option value="date">تاریخ (Date)</option>
                  <option value="dropdown">لیست کشویی (Dropdown)</option>
                  <option value="multi_select">چندانتخابی (Multi-select)</option>
                  <option value="checkbox">چک‌باکس (Checkbox)</option>
                </select>
              </div>
              {(form.type === "dropdown" || form.type === "multi_select") && (
                <div className="space-y-1"><Label>گزینه‌ها (با کاما)</Label><Input value={form.optionsText} onChange={(e) => setForm({ ...form, optionsText: e.target.value })} placeholder="گزینه ۱, گزینه ۲" /></div>
              )}
              <label className="flex items-center gap-2 text-xs">
                <Checkbox checked={form.required} onCheckedChange={(c) => setForm({ ...form, required: Boolean(c) })} />
                تکمیل این فیلد الزامی باشد
              </label>
              <Button type="submit" className="w-full"><Plus className="h-3.5 w-3.5" /> افزودن فیلد</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
