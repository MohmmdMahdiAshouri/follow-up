"use client";

import { useState } from "react";
import Link from "next/link";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { AlertCircle, CheckCircle2, Download, History, Upload } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { buildCsvDownload } from "@/lib/utils";
import type { DuplicateStrategy, ImportEntityType, ImportJob } from "@/types/domain";

const TARGET_FIELDS: Record<ImportEntityType, { key: string; label: string; required?: boolean }[]> = {
  patients: [
    { key: "fullName", label: "نام و نام خانوادگی", required: true },
    { key: "phone", label: "شماره موبایل", required: true },
    { key: "leadSource", label: "منبع جذب" },
    { key: "status", label: "وضعیت" },
    { key: "notes", label: "یادداشت" },
  ],
  appointments: [
    { key: "patientPhone", label: "موبایل بیمار", required: true },
    { key: "date", label: "تاریخ (YYYY-MM-DD)", required: true },
    { key: "startTime", label: "ساعت شروع" },
  ],
  service_records: [
    { key: "patientPhone", label: "موبایل بیمار", required: true },
    { key: "serviceName", label: "نام خدمت", required: true },
    { key: "notes", label: "یادداشت" },
  ],
};

const STEPS = ["نوع داده", "آپلود فایل", "نگاشت ستون", "پیش‌نمایش", "اعتبارسنجی", "موارد تکراری", "تایید نهایی", "خلاصه نتیجه"];

export default function ImportWizardPage() {
  const [step, setStep] = useState(0);
  const [entityType, setEntityType] = useState<ImportEntityType>("patients");
  const [fileName, setFileName] = useState("");
  const [sourceLabel, setSourceLabel] = useState("فایل اکسل قبلی مطب");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>("skip");
  const [saveMappingName, setSaveMappingName] = useState("");
  const [resultJob, setResultJob] = useState<ImportJob | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    if (file.name.toLowerCase().endsWith(".csv")) {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => {
          const cols = res.meta.fields ?? [];
          setHeaders(cols);
          setRawRows(res.data);
          setStep(2);
        },
      });
    } else {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      const cols = rows[0] ? Object.keys(rows[0]) : [];
      setHeaders(cols);
      setRawRows(rows);
      setStep(2);
    }
  };

  const mappedRows = rawRows.map((r) => {
    const out: Record<string, unknown> = {};
    for (const [srcCol, targetKey] of Object.entries(columnMap)) {
      if (targetKey) out[targetKey] = r[srcCol];
    }
    return out;
  });

  const handleRunImport = async () => {
    setSubmitting(true);
    try {
      const res = await apiPost<{ job: ImportJob }>("/api/imports", {
        entityType,
        fileName: fileName || "sample.csv",
        sourceLabel,
        duplicateStrategy,
        rows: mappedRows,
        columnMap,
        saveMappingName: saveMappingName.trim() || undefined,
      });
      setResultJob(res.data.job);
      setStep(7);
      toast.success("ایمپورت با موفقیت انجام شد (بدون ارسال پیامک خودکار).");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ایمپورت");
    } finally {
      setSubmitting(false);
    }
  };

  const downloadErrorReport = () => {
    if (!resultJob || resultJob.errors.length === 0) return;
    const csv = buildCsvDownload(
      ["ردیف", "فیلد", "خطا", "مقدار"],
      resultJob.errors.map((e) => [e.rowNumber, e.field, e.message, e.rawValue]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import-errors-${resultJob.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadSampleDemoRows = () => {
    setFileName("demo-patients.csv");
    setHeaders(["نام کامل", "موبایل", "منبع"]);
    setRawRows([
      { "نام کامل": "پریسا بهرامی", "موبایل": "09123039901", "منبع": "اکسل قدیمی" },
      { "نام کامل": "فرزاد ملکی", "موبایل": "09123039902", "منبع": "اکسل قدیمی" },
      { "نام کامل": "", "موبایل": "0912", "منبع": "ردیف ناقص" },
    ]);
    setColumnMap({ "نام کامل": "fullName", "موبایل": "phone", "منبع": "leadSource" });
    setStep(2);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="ویزارد ورود اکسل و CSV"
        description="سوابق تاریخی واردشده به‌طور خودکار هیچ پیامک یا اتوماسیونی را فعال نمی‌کنند."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "ورود اطلاعات" }]}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/app/import/history"><History className="h-3.5 w-3.5" /> تاریخچه ایمپورت</Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {STEPS.map((s, i) => (
          <Badge key={s} variant={step === i ? "default" : i < step ? "success" : "muted"}>
            {i + 1}. {s}
          </Badge>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>{STEPS[step]}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {step === 0 && (
            <div className="grid gap-3 sm:grid-cols-3">
              {([["patients", "بیماران"], ["appointments", "نوبت‌ها"], ["service_records", "سوابق خدمت"]] as [ImportEntityType, string][]).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEntityType(k)}
                  className={`rounded-lg border p-4 text-sm font-semibold cursor-pointer ${entityType === k ? "border-primary bg-accent" : "border-border bg-card"}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1"><Label>برچسب منبع داده</Label><Input value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)} /></div>
              <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-10 text-center cursor-pointer hover:bg-muted/30">
                <Upload className="mb-2 h-7 w-7 text-primary" />
                <span className="text-sm font-medium">انتخاب فایل .xlsx یا .csv</span>
                <span className="mt-1 text-xs text-muted-foreground">پردازش اولیه در مرورگر شما انجام می‌شود.</span>
                <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && void handleFile(e.target.files[0])} />
              </label>
              <Button type="button" variant="outline" size="sm" onClick={loadSampleDemoRows}>
                بارگذاری داده نمونه آزمایشی (۳ ردیف)
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              {headers.map((h) => (
                <div key={h} className="grid items-center gap-3 sm:grid-cols-2">
                  <span className="text-xs font-semibold text-foreground">{h}</span>
                  <select
                    className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
                    value={columnMap[h] ?? ""}
                    onChange={(e) => setColumnMap({ ...columnMap, [h]: e.target.value })}
                  >
                    <option value="">— نادیده گرفتن —</option>
                    {TARGET_FIELDS[entityType].map((tf) => (
                      <option key={tf.key} value={tf.key}>{tf.label}{tf.required ? " *" : ""}</option>
                    ))}
                  </select>
                </div>
              ))}
              <div className="space-y-1 pt-2"><Label>ذخیره نگاشت برای دفعات بعد (اختیاری)</Label><Input value={saveMappingName} onChange={(e) => setSaveMappingName(e.target.value)} placeholder="مثال: خروجی مطب‌یار" /></div>
            </div>
          )}

          {(step === 3 || step === 4) && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">پیش‌نمایش {mappedRows.length} ردیف نگاشت‌شده:</p>
              <Table>
                <TableHeader>
                  <TableRow>{TARGET_FIELDS[entityType].map((f) => <TableHead key={f.key}>{f.label}</TableHead>)}</TableRow>
                </TableHeader>
                <TableBody>
                  {mappedRows.slice(0, 8).map((r, i) => (
                    <TableRow key={i}>
                      {TARGET_FIELDS[entityType].map((f) => <TableCell key={f.key} className="text-xs">{String(r[f.key] ?? "—")}</TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {step === 5 && (
            <div className="grid gap-3 sm:grid-cols-3">
              {([["skip", "رد کردن موارد تکراری"], ["update", "به‌روزرسانی رکورد موجود"], ["manual_review", "نیاز به بررسی دستی"]] as [DuplicateStrategy, string][]).map(([k, lbl]) => (
                <button key={k} type="button" onClick={() => setDuplicateStrategy(k)} className={`rounded-md border p-3.5 text-xs font-semibold cursor-pointer ${duplicateStrategy === k ? "border-primary bg-accent" : "border-border"}`}>
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {step === 6 && (
            <Alert variant="info">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                تعداد <strong>{mappedRows.length}</strong> ردیف از فایل <strong>{fileName}</strong> آماده ثبت با برچسب منبع «{sourceLabel}» است. هیچ پیامک یا اتوماسیون خودکاری برای سوابق واردشده اجرا نخواهد شد.
              </AlertDescription>
            </Alert>
          )}

          {step === 7 && resultJob && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-success font-semibold text-sm">
                <CheckCircle2 className="h-5 w-5" /> پردازش فایل پایان یافت
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded border border-border p-3"><p className="text-muted-foreground">واردشده</p><p className="text-lg font-bold text-success cf-nums">{resultJob.importedRows}</p></div>
                <div className="rounded border border-border p-3"><p className="text-muted-foreground">به‌روزشده</p><p className="text-lg font-bold cf-nums">{resultJob.updatedRows}</p></div>
                <div className="rounded border border-border p-3"><p className="text-muted-foreground">تکراری ردشده</p><p className="text-lg font-bold text-warning cf-nums">{resultJob.skippedDuplicates}</p></div>
                <div className="rounded border border-border p-3"><p className="text-muted-foreground">نامعتبر</p><p className="text-lg font-bold text-destructive cf-nums">{resultJob.invalidRows}</p></div>
              </div>
              {resultJob.errors.length > 0 && (
                <Button variant="outline" size="sm" onClick={downloadErrorReport}>
                  <Download className="h-3.5 w-3.5" /> دانلود گزارش خطاها (CSV)
                </Button>
              )}
            </div>
          )}

          {step < 7 && (
            <div className="flex justify-between border-t border-border pt-4">
              <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>قبلی</Button>
              {step === 6 ? (
                <Button disabled={submitting} onClick={() => void handleRunImport()}>{submitting ? "در حال ورود..." : "تایید و اجرای ایمپورت"}</Button>
              ) : (
                <Button disabled={step === 1 && rawRows.length === 0} onClick={() => setStep((s) => s + 1)}>بعدی</Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
