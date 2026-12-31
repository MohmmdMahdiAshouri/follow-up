"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { apiGet, apiPost, ApiClientError } from "@/lib/api-client";
import type { Patient, Service, ServiceCustomField } from "@/types/domain";

interface DraftRecord {
  serviceId: string;
  providerId: string;
  status: "planned" | "in_progress" | "completed" | "cancelled";
  notes: string;
  customValues: Record<string, string | number | boolean | string[]>;
}

function NewVisitInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [visitType, setVisitType] = useState<"quick" | "full">("quick");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [customFields, setCustomFields] = useState<ServiceCustomField[]>([]);
  const [staff, setStaff] = useState<{ id: string; fullName: string }[]>([]);

  const [patientId, setPatientId] = useState(params.get("patientId") ?? "");
  const appointmentId = params.get("appointmentId") ?? "";
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [summary, setSummary] = useState("");
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void Promise.all([
      apiGet<Patient[]>("/api/patients?pageSize=100"),
      apiGet<{ services: Service[]; customFields: ServiceCustomField[] }>("/api/services"),
      apiGet<{ staff: { id: string; fullName: string }[] }>("/api/staff"),
    ]).then(([p, s, u]) => {
      setPatients(p.data);
      setServices(s.data.services);
      setCustomFields(s.data.customFields.filter((f) => f.isActive));
      setStaff(u.data.staff);
      if (!patientId && p.data[0]) setPatientId(p.data[0].id);
      if (s.data.services[0]) {
        setDrafts([{ serviceId: s.data.services[0].id, providerId: u.data.staff[0]?.id ?? "", status: "completed", notes: "", customValues: {} }]);
      }
    });
  }, [patientId]);

  const addDraft = () => {
    if (!services[0]) return;
    setDrafts((prev) => [...prev, { serviceId: services[0].id, providerId: staff[0]?.id ?? "", status: "planned", notes: "", customValues: {} }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const records = drafts.map((d) => {
        const fields = customFields.filter((f) => f.serviceId === d.serviceId);
        return {
          serviceId: d.serviceId,
          providerId: d.providerId || null,
          status: d.status,
          notes: d.notes,
          customFieldValues: fields
            .filter((f) => d.customValues[f.id] !== undefined && d.customValues[f.id] !== "")
            .map((f) => ({
              fieldId: f.id,
              key: f.key,
              label: f.label,
              type: f.type,
              value: d.customValues[f.id],
            })),
        };
      });
      const res = await apiPost<{ visit: { id: string }; approvalNotice: string | null }>("/api/visits", {
        patientId,
        relatedAppointmentId: appointmentId || null,
        visitType,
        chiefComplaint,
        summary,
        records,
      });
      if (res.data.approvalNotice) toast.warning(res.data.approvalNotice);
      else toast.success("ویزیت و سوابق خدمت با موفقیت ثبت شد.");
      router.push(`/app/visits/${res.data.visit.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت ویزیت");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="ثبت ویزیت جدید"
        description="ثبت سریع یا کامل چندین خدمت همزمان. تنها رکوردهای خدمت «تکمیل‌شده» تاییدشده رویداد اتوماسیون ایجاد می‌کنند."
        breadcrumbs={[
          { label: "داشبورد", href: "/app/dashboard" },
          { label: "ویزیت‌ها", href: "/app/visits" },
          { label: "ویزیت جدید" },
        ]}
        actions={
          <Tabs value={visitType} onValueChange={(v) => setVisitType(v as "quick" | "full")}>
            <TabsList>
              <TabsTrigger value="quick">ثبت سریع</TabsTrigger>
              <TabsTrigger value="full">ثبت کامل</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader><CardTitle>مشخصات ویزیت</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>بیمار *</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} ({p.phone})</option>)}
              </select>
            </div>
            {visitType === "full" && (
              <div className="space-y-1">
                <Label>شکایت اصلی / علت مراجعه</Label>
                <Input value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} placeholder="مثال: درد دندان آسیاب" />
              </div>
            )}
            <div className="space-y-1 sm:col-span-2">
              <Label>خلاصه ویزیت</Label>
              <Textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">خدمات ارائه‌شده در این ویزیت</h2>
          <Button type="button" variant="outline" size="sm" onClick={addDraft}>
            <Plus className="h-3.5 w-3.5" /> افزودن خدمت
          </Button>
        </div>

        {drafts.map((d, idx) => {
          const fields = customFields.filter((f) => f.serviceId === d.serviceId);
          return (
            <Card key={idx}>
              <CardContent className="pt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label>خدمت</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                      value={d.serviceId}
                      onChange={(e) => {
                        const copy = [...drafts];
                        copy[idx] = { ...d, serviceId: e.target.value, customValues: {} };
                        setDrafts(copy);
                      }}
                    >
                      {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>متخصص</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                      value={d.providerId}
                      onChange={(e) => {
                        const copy = [...drafts];
                        copy[idx] = { ...d, providerId: e.target.value };
                        setDrafts(copy);
                      }}
                    >
                      <option value="">تعیین نشده</option>
                      {staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                    </select>
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1 space-y-1">
                      <Label>وضعیت خدمت</Label>
                      <select
                        className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                        value={d.status}
                        onChange={(e) => {
                          const copy = [...drafts];
                          copy[idx] = { ...d, status: e.target.value as DraftRecord["status"] };
                          setDrafts(copy);
                        }}
                      >
                        <option value="planned">برنامه‌ریزی‌شده</option>
                        <option value="in_progress">در حال انجام</option>
                        <option value="completed">تکمیل‌شده</option>
                        <option value="cancelled">لغو‌شده</option>
                      </select>
                    </div>
                    {drafts.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => setDrafts(drafts.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>

                {visitType === "full" && fields.length > 0 && (
                  <div className="grid gap-3 rounded-md border border-border bg-muted/25 p-3 sm:grid-cols-2">
                    {fields.map((f) => (
                      <div key={f.id} className="space-y-1">
                        <Label className="text-xs">{f.label} {f.required && "*"}</Label>
                        {f.type === "dropdown" ? (
                          <select
                            className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs"
                            value={String(d.customValues[f.id] ?? "")}
                            onChange={(e) => {
                              const copy = [...drafts];
                              copy[idx] = { ...d, customValues: { ...d.customValues, [f.id]: e.target.value } };
                              setDrafts(copy);
                            }}
                          >
                            <option value="">انتخاب کنید...</option>
                            {f.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        ) : f.type === "checkbox" ? (
                          <div className="flex items-center gap-2 pt-1.5">
                            <Checkbox
                              checked={Boolean(d.customValues[f.id])}
                              onCheckedChange={(checked) => {
                                const copy = [...drafts];
                                copy[idx] = { ...d, customValues: { ...d.customValues, [f.id]: Boolean(checked) } };
                                setDrafts(copy);
                              }}
                            />
                            <span className="text-xs text-muted-foreground">بله</span>
                          </div>
                        ) : (
                          <Input
                            type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                            placeholder={f.placeholder ?? ""}
                            value={String(d.customValues[f.id] ?? "")}
                            onChange={(e) => {
                              const copy = [...drafts];
                              copy[idx] = {
                                ...d,
                                customValues: {
                                  ...d.customValues,
                                  [f.id]: f.type === "number" ? Number(e.target.value) : e.target.value,
                                },
                              };
                              setDrafts(copy);
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <Input
                  placeholder="یادداشت فنی برای این خدمت..."
                  value={d.notes}
                  onChange={(e) => {
                    const copy = [...drafts];
                    copy[idx] = { ...d, notes: e.target.value };
                    setDrafts(copy);
                  }}
                />
              </CardContent>
            </Card>
          );
        })}

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={saving}>{saving ? "در حال ثبت..." : "ذخیره ویزیت"}</Button>
        </div>
      </form>
    </div>
  );
}

export default function NewVisitPage() {
  return (
    <Suspense fallback={<div className="h-64 cf-skeleton rounded-lg" />}>
      <NewVisitInner />
    </Suspense>
  );
}
