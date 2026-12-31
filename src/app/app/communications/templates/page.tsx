"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { apiDelete, apiGet, apiPost, ApiClientError } from "@/lib/api-client";
import { extractTemplateVariables, renderTemplatePreview } from "@/lib/utils";
import { SAMPLE_TEMPLATE_VALUES, TEMPLATE_VARIABLE_KEYS } from "@/mock";
import type { MessageTemplate } from "@/types/domain";

export default function MessageTemplatesPage() {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [name, setName] = useState("");
  const [body, setBody] = useState("{{patient_name}} عزیز، یادآوری مراجعه شما به {{clinic_name}}.");

  const load = useCallback(async () => {
    const res = await apiGet<MessageTemplate[]>("/api/communications/templates");
    setTemplates(res.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const detectedVars = extractTemplateVariables(body);
  const invalidVars = detectedVars.filter((v) => !(TEMPLATE_VARIABLE_KEYS as readonly string[]).includes(v));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invalidVars.length > 0) {
      toast.error(`متغیر نامعتبر: ${invalidVars.join(", ")}`);
      return;
    }
    try {
      await apiPost("/api/communications/templates", { name, category: "general", channel: "sms", body, isActive: true });
      setName("");
      toast.success("قالب پیام ذخیره شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ذخیره");
    }
  };

  const handleDelete = async (id: string) => {
    await apiDelete(`/api/communications/templates?id=${id}`);
    toast.success("قالب حذف شد");
    void load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="قالب پیام‌ها و پیش‌نمایش متغیرها"
        breadcrumbs={[{ label: "ارتباطات", href: "/app/communications" }, { label: "قالب پیام‌ها" }]}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>قالب‌های ذخیره‌شده ({templates.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {templates.map((t) => (
              <div key={t.id} className="rounded-md border border-border p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t.name}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={t.isActive ? "success" : "muted"}>{t.isActive ? "فعال" : "غیرفعال"}</Badge>
                    <Button variant="ghost" size="icon-sm" onClick={() => void handleDelete(t.id)} aria-label="حذف قالب">
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t.body}</p>
                <div className="flex flex-wrap gap-1">
                  {t.variables.map((v) => <Badge key={v} variant="outline" className="font-mono text-[10px]" dir="ltr">{`{{${v}}}`}</Badge>)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>ایجاد قالب جدید</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1"><Label>نام قالب</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div className="space-y-1">
                <Label>متن پیام</Label>
                <Textarea rows={4} required value={body} onChange={(e) => setBody(e.target.value)} />
                <div className="flex flex-wrap gap-1 pt-1">
                  {TEMPLATE_VARIABLE_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBody((b) => `${b} {{${k}}}`)}
                      className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] hover:bg-accent cursor-pointer"
                      dir="ltr"
                    >
                      {`{{${k}}}`}
                    </button>
                  ))}
                </div>
              </div>
              {invalidVars.length > 0 && (
                <p className="text-xs text-destructive">متغیرهای ناشناخته: {invalidVars.join(", ")}</p>
              )}
              <div className="rounded-md border border-dashed border-border bg-muted/30 p-2.5 text-xs">
                <p className="font-semibold mb-1">پیش‌نمایش زنده:</p>
                <p className="text-muted-foreground leading-relaxed">{renderTemplatePreview(body, SAMPLE_TEMPLATE_VALUES)}</p>
              </div>
              <Button type="submit" className="w-full"><Plus className="h-3.5 w-3.5" /> ذخیره قالب</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
