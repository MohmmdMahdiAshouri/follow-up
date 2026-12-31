"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet, apiPatch, ApiClientError } from "@/lib/api-client";
import type { Service, ServiceCustomField } from "@/types/domain";

export default function ServiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [service, setService] = useState<Service | null>(null);
  const [fields, setFields] = useState<ServiceCustomField[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{ service: Service; customFields: ServiceCustomField[] }>(`/api/services/${id}`);
      setService(res.data.service);
      setFields(res.data.customFields);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStatus = async () => {
    if (!service) return;
    try {
      await apiPatch(`/api/services/${id}`, { status: service.status === "active" ? "inactive" : "active" });
      toast.success("وضعیت خدمت تغییر یافت");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تغییر وضعیت");
    }
  };

  if (loading || !service) return <ProfileSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={service.name}
        description={service.description}
        breadcrumbs={[{ label: "خدمات", href: "/app/services" }, { label: service.name }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void toggleStatus()}>
              {service.status === "active" ? "غیرفعال کردن" : "فعال کردن"}
            </Button>
            <Button size="sm" asChild>
              <Link href={`/app/services/custom-fields?serviceId=${service.id}`}>مدیریت فیلدهای سفارشی</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>پیکربندی خدمت</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
            <div><p className="text-muted-foreground">دسته‌بندی</p><p className="font-semibold">{service.categoryName}</p></div>
            <div><p className="text-muted-foreground">مدت پیش‌فرض</p><p className="font-semibold cf-nums">{service.defaultDurationMinutes} دقیقه</p></div>
            <div><p className="text-muted-foreground">نیازمند نوبت</p><p className="font-semibold">{service.requiresAppointment ? "بله" : "خیر"}</p></div>
            <div><p className="text-muted-foreground">فاصله پیگیری پیش‌فرض</p><p className="font-semibold cf-nums">{service.defaultFollowUpDays ?? "—"} روز</p></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>فیلدهای سفارشی متصل ({fields.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {fields.length === 0 ? (
              <p className="text-xs text-muted-foreground">فیلد اختصاصی تعریف نشده است.</p>
            ) : (
              fields.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-md border border-border p-2.5 text-xs">
                  <div>
                    <p className="font-semibold">{f.label}</p>
                    <p className="font-mono text-[11px] text-muted-foreground" dir="ltr">{f.key} ({f.type})</p>
                  </div>
                  <div className="flex gap-1.5">
                    {f.required && <Badge variant="warning">الزامی</Badge>}
                    <Badge variant={f.isActive ? "success" : "muted"}>{f.isActive ? "فعال" : "غیرفعال"}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
