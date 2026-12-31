"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderKanban, Plus, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { CardGridSkeleton } from "@/components/skeletons";
import { apiGet } from "@/lib/api-client";
import { formatToman } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { Service } from "@/types/domain";

export default function ServicesPage() {
  const locale = useAppStore((s) => s.locale);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiGet<{ services: Service[] }>("/api/services")
      .then((res) => setServices(res.data.services))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader
        title="کاتالوگ خدمات"
        description="تعریف خدمات، مدت‌زمان، نیاز به نوبت/پزشک، تنظیمات پیگیری و فیلدهای سفارشی."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "خدمات" }]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/app/services/categories">
                <FolderKanban className="h-3.5 w-3.5" /> دسته‌بندی‌ها
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/app/services/custom-fields">
                <SlidersHorizontal className="h-3.5 w-3.5" /> فیلدهای سفارشی
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/app/services/new">
                <Plus className="h-3.5 w-3.5" /> خدمت جدید
              </Link>
            </Button>
          </>
        }
      />

      {loading ? (
        <CardGridSkeleton count={6} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((s) => (
            <Link key={s.id} href={`/app/services/${s.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">{s.name}</CardTitle>
                      <CardDescription>{s.categoryName}</CardDescription>
                    </div>
                    <Badge variant={s.status === "active" ? "success" : "muted"}>
                      {s.status === "active" ? "فعال" : "غیرفعال"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  <p className="text-muted-foreground line-clamp-2">{s.description || "بدون توضیح"}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="cf-nums">{s.defaultDurationMinutes} دقیقه</Badge>
                    {s.defaultPrice ? <Badge variant="secondary" className="cf-nums">{formatToman(s.defaultPrice, locale)}</Badge> : null}
                    {s.followUpEnabled && <Badge variant="info">پیگیری: {s.defaultFollowUpDays ?? 7} روز</Badge>}
                    {(s.customFieldCount ?? 0) > 0 && <Badge variant="muted">{s.customFieldCount} فیلد سفارشی</Badge>}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
