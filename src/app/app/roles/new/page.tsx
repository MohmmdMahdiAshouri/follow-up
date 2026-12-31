"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { getDictionary } from "@/lib/i18n";
import { ALL_PERMISSION_CATEGORIES, isSensitivePermission } from "@/lib/permissions";
import { useAppStore } from "@/stores/app-store";
import type { PermissionAction, PermissionCategory, PermissionScope } from "@/types/domain";

const MATRIX_ACTIONS: PermissionAction[] = ["view", "create", "edit", "delete", "approve", "manage"];

export default function NewRolePage() {
  const router = useRouter();
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<PermissionScope>("assigned");
  const [selected, setSelected] = useState<Set<string>>(new Set(["patients:view", "follow_ups:view", "follow_ups:edit"]));

  const toggle = (cat: PermissionCategory, act: PermissionAction) => {
    const key = `${cat}:${act}`;
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const permissions = [...selected].map((k) => {
        const [category, action] = k.split(":");
        return { category, action, scope };
      });
      await apiPost("/api/roles", { name, description, permissions });
      toast.success("نقش سفارشی ایجاد شد");
      router.push("/app/roles");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ایجاد نقش");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="ایجاد نقش سفارشی" breadcrumbs={[{ label: "نقش‌ها", href: "/app/roles" }, { label: "جدید" }]} />
      <Alert variant="warning">
        <ShieldAlert className="h-4 w-4" />
        <AlertDescription>مجوزهای علامت‌دار با رنگ هشدار (حذف بیمار، تایید بالینی، مدیریت کاربران و اشتراک) دسترسی‌های حساس محسوب می‌شوند.</AlertDescription>
      </Alert>
      <form onSubmit={submit} className="space-y-4">
        <Card>
          <CardHeader><CardTitle>مشخصات نقش</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1"><Label>نام نقش *</Label><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: سرپرست پذیرش" /></div>
            <div className="space-y-1"><Label>توضیحات</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>دامنه دسترسی پیش‌فرض (Scope)</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={scope} onChange={(e) => setScope(e.target.value as PermissionScope)}>
                <option value="own">موارد خودش (Own)</option>
                <option value="assigned">موارد ارجاع‌شده (Assigned)</option>
                <option value="team">تیم (Team)</option>
                <option value="clinic_wide">کل کلینیک (Clinic-wide)</option>
              </select>
            </div>
          </CardContent>
        </Card>
        <Card className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="p-3 text-start">بخش</th>
                {MATRIX_ACTIONS.map((a) => <th key={a} className="p-3 text-center font-mono">{a}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ALL_PERMISSION_CATEGORIES.map((cat) => (
                <tr key={cat}>
                  <td className="p-3 font-medium">{dict.permissionCategories[cat]}</td>
                  {MATRIX_ACTIONS.map((act) => {
                    const sensitive = isSensitivePermission(cat, act);
                    return (
                      <td key={act} className={`p-3 text-center ${sensitive ? "bg-warning-subtle/40" : ""}`}>
                        <Checkbox checked={selected.has(`${cat}:${act}`)} onCheckedChange={() => toggle(cat, act)} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Button type="submit">ذخیره نقش سفارشی</Button>
      </form>
    </div>
  );
}
