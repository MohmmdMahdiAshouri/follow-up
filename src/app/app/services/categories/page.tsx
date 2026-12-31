"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { apiDelete, apiGet, apiPost, ApiClientError } from "@/lib/api-client";
import type { ServiceCategory } from "@/types/domain";

export default function ServiceCategoriesPage() {
  const [cats, setCats] = useState<ServiceCategory[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    const res = await apiGet<ServiceCategory[]>("/api/service-categories");
    setCats(res.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await apiPost("/api/service-categories", { name: name.trim(), description: description.trim() });
      setName("");
      setDescription("");
      toast.success("دسته‌بندی ایجاد شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ایجاد دسته‌بندی");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiDelete(`/api/service-categories?id=${id}`);
      toast.success("دسته‌بندی حذف شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "ابتدا خدمات متصل را منتقل کنید");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="دسته‌بندی خدمات"
        breadcrumbs={[
          { label: "خدمات", href: "/app/services" },
          { label: "دسته‌بندی‌ها" },
        ]}
      />

      <Card className="p-4">
        <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <div className="space-y-1"><Label>نام دسته‌بندی</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="space-y-1"><Label>توضیح کوتاه</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <Button type="submit"><Plus className="h-3.5 w-3.5" /> افزودن</Button>
        </form>
      </Card>

      <div className="space-y-2">
        {cats.map((c) => (
          <Card key={c.id} className="flex items-center justify-between p-3.5">
            <div>
              <p className="text-sm font-semibold text-foreground">{c.name}</p>
              <p className="text-xs text-muted-foreground">{c.description || "—"}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="muted" className="cf-nums">{c.serviceCount ?? 0} خدمت</Badge>
              <Button variant="ghost" size="icon-sm" onClick={() => void handleDelete(c.id)} aria-label="حذف دسته‌بندی">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
