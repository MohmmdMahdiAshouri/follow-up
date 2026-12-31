"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";
import type {
  AutomationAction,
  AutomationActionType,
  AutomationCondition,
  AutomationTrigger,
  ConditionField,
  ConditionOperator,
  DelayUnit,
} from "@/types/domain";

const STEP_LABELS = ["۱. اطلاعات پایه", "۲. رویداد (Trigger)", "۳. شروط", "۴. زمان‌بندی", "۵. اکشن‌ها", "۶. پیش‌نمایش و فعال‌سازی"];

export default function NewAutomationRulePage() {
  const router = useRouter();
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] = useState<AutomationTrigger>("service_completed");
  const [logic, setLogic] = useState<"AND" | "OR">("AND");
  const [conditions, setConditions] = useState<AutomationCondition[]>([
    { id: "c1", field: "patient_status", operator: "equals", value: "active" },
  ]);
  const [delayUnit, setDelayUnit] = useState<DelayUnit>("hours");
  const [delayValue, setDelayValue] = useState(2);
  const [respectWorkingHours, setRespectWorkingHours] = useState(true);
  const [actions, setActions] = useState<AutomationAction[]>([
    { id: "a1", type: "create_follow_up", order: 1, delayMinutes: 120, title: "پیگیری خودکار پس از خدمت", followUpCategory: "post_service_follow_up", priority: "high" },
  ]);
  const [saving, setSaving] = useState(false);

  const saveRule = async (status: "draft" | "active") => {
    setSaving(true);
    try {
      await apiPost("/api/automation/rules", {
        name: name || "قانون اتوماسیون جدید",
        description,
        trigger,
        conditionGroup: { logic, conditions },
        delayConfig: { unit: delayUnit, value: Number(delayValue), respectWorkingHours },
        actions: actions.map((a, idx) => ({ ...a, order: idx + 1 })),
        status,
      });
      toast.success(status === "active" ? "قانون اتوماسیون فعال و ذخیره شد" : "پیش‌نویس قانون ذخیره شد");
      router.push("/app/automation");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ذخیره قانون");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="ساخت قانون اتوماسیون جدید"
        description="سازنده مرحله‌ای قوانین اتوماسیون (مرتب و قابل توسعه بدون پیچیدگی بوم گرافیکی در MVP)."
        breadcrumbs={[{ label: "اتوماسیون", href: "/app/automation" }, { label: "قانون جدید" }]}
      />

      <div className="flex flex-wrap gap-1.5">
        {STEP_LABELS.map((lbl, i) => (
          <button
            key={lbl}
            type="button"
            onClick={() => setStep(i)}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              step === i ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-muted"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>{STEP_LABELS[step]}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {step === 0 && (
            <div className="space-y-3">
              <div className="space-y-1"><Label>نام قانون *</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: پیگیری ۳ روز پس از عصب‌کشی" /></div>
              <div className="space-y-1"><Label>توضیحات</Label><Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(Object.entries(dict.triggers) as [AutomationTrigger, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTrigger(key)}
                  className={`rounded-md border p-3 text-start text-sm font-medium cursor-pointer ${
                    trigger === key ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card hover:bg-muted/50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs">
                <span>منطق ترکیب شرط‌ها:</span>
                <Button type="button" size="sm" variant={logic === "AND" ? "default" : "outline"} onClick={() => setLogic("AND")}>AND (همه)</Button>
                <Button type="button" size="sm" variant={logic === "OR" ? "default" : "outline"} onClick={() => setLogic("OR")}>OR (حداقل یکی)</Button>
              </div>
              {conditions.map((c, idx) => (
                <div key={c.id} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-4">
                  <select className="h-9 rounded-md border border-input bg-card px-2 text-xs" value={c.field} onChange={(e) => {
                    const copy = [...conditions]; copy[idx] = { ...c, field: e.target.value as ConditionField }; setConditions(copy);
                  }}>
                    <option value="patient_status">وضعیت بیمار</option>
                    <option value="service_id">شناسه خدمت</option>
                    <option value="appointment_status">وضعیت نوبت</option>
                    <option value="follow_up_status">وضعیت پیگیری</option>
                    <option value="patient_tags">برچسب بیمار</option>
                    <option value="days_since_last_visit">روز از آخرین مراجعه</option>
                  </select>
                  <select className="h-9 rounded-md border border-input bg-card px-2 text-xs" value={c.operator} onChange={(e) => {
                    const copy = [...conditions]; copy[idx] = { ...c, operator: e.target.value as ConditionOperator }; setConditions(copy);
                  }}>
                    <option value="equals">برابر با</option>
                    <option value="not_equals">مخالف</option>
                    <option value="greater_than">بزرگ‌تر از</option>
                    <option value="less_than">کوچک‌تر از</option>
                    <option value="contains">شامل</option>
                    <option value="is_empty">خالی باشد</option>
                    <option value="is_not_empty">خالی نباشد</option>
                  </select>
                  <Input value={c.value} onChange={(e) => {
                    const copy = [...conditions]; copy[idx] = { ...c, value: e.target.value }; setConditions(copy);
                  }} placeholder="مقدار..." />
                  <Button type="button" variant="ghost" size="sm" onClick={() => setConditions(conditions.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => setConditions([...conditions, { id: `c-${Date.now()}`, field: "patient_tags", operator: "contains", value: "" }])}>
                <Plus className="h-3.5 w-3.5" /> افزودن شرط
              </Button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>زمان اجرا</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={delayUnit} onChange={(e) => setDelayUnit(e.target.value as DelayUnit)}>
                    <option value="immediately">بلافاصله</option>
                    <option value="minutes">دقایق بعد</option>
                    <option value="hours">ساعات بعد</option>
                    <option value="days">روزها بعد</option>
                    <option value="specific_datetime">تاریخ/ساعت مشخص</option>
                  </select>
                </div>
                {delayUnit !== "immediately" && delayUnit !== "specific_datetime" && (
                  <div className="space-y-1">
                    <Label>مقدار تاخیر</Label>
                    <Input type="number" dir="ltr" value={delayValue} onChange={(e) => setDelayValue(Number(e.target.value))} />
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs">
                <Checkbox checked={respectWorkingHours} onCheckedChange={(c) => setRespectWorkingHours(Boolean(c))} />
                رعایت ساعات کاری کلینیک (عدم ارسال در ساعات استراحت)
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              {actions.map((a, idx) => (
                <div key={a.id} className="space-y-2 rounded-md border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">اقدام {idx + 1}</Badge>
                    <select className="h-8 flex-1 max-w-xs rounded-md border border-input bg-card px-2 text-xs" value={a.type} onChange={(e) => {
                      const copy = [...actions]; copy[idx] = { ...a, type: e.target.value as AutomationActionType }; setActions(copy);
                    }}>
                      <option value="create_follow_up">ایجاد وظیفه پیگیری</option>
                      <option value="send_sms">ارسال پیامک (شبیه‌ساز)</option>
                      <option value="internal_notification">اعلان داخلی</option>
                      <option value="add_patient_tag">افزودن برچسب بیمار</option>
                      <option value="update_patient_status">تغییر وضعیت بیمار</option>
                      <option value="assign_staff">ارجاع کارشناس</option>
                    </select>
                    {actions.length > 1 && (
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => setActions(actions.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                  {(a.type === "create_follow_up" || a.type === "internal_notification") && (
                    <Input placeholder="عنوان..." value={a.title ?? ""} onChange={(e) => {
                      const copy = [...actions]; copy[idx] = { ...a, title: e.target.value }; setActions(copy);
                    }} />
                  )}
                  {a.type === "add_patient_tag" && (
                    <Input placeholder="نام برچسب..." value={a.tag ?? ""} onChange={(e) => {
                      const copy = [...actions]; copy[idx] = { ...a, tag: e.target.value }; setActions(copy);
                    }} />
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => setActions([...actions, { id: `a-${Date.now()}`, type: "internal_notification", order: actions.length + 1, delayMinutes: 0, title: "اعلان خودکار" }])}>
                <Plus className="h-3.5 w-3.5" /> افزودن اقدام بعدی
              </Button>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3 text-xs">
              <div className="rounded-md border border-border bg-muted/30 p-4 space-y-2">
                <p><strong>نام:</strong> {name || "—"}</p>
                <p><strong>رویداد:</strong> {dict.triggers[trigger]}</p>
                <p><strong>شروط:</strong> {logic} ({conditions.length} شرط)</p>
                <p><strong>زمان‌بندی:</strong> {delayUnit} {delayUnit !== "immediately" ? delayValue : ""} {respectWorkingHours ? "(در ساعات کاری)" : ""}</p>
                <p><strong>تعداد اکشن‌ها:</strong> {actions.length}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={saving} onClick={() => void saveRule("draft")}>ذخیره پیش‌نویس</Button>
                <Button variant="success" disabled={saving} onClick={() => void saveRule("active")}>ذخیره و فعال‌سازی</Button>
              </div>
            </div>
          )}

          <div className="flex justify-between border-t border-border pt-4">
            <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>قبلی</Button>
            {step < STEP_LABELS.length - 1 && (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>بعدی</Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
