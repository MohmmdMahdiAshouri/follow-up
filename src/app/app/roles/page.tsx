"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { CardGridSkeleton } from "@/components/skeletons";
import { apiGet, apiPost } from "@/lib/api-client";
import type { Role } from "@/types/domain";

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<Role[]>("/api/roles");
      setRoles(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const duplicate = async (roleId: string) => {
    await apiPost("/api/roles", { copyFromRoleId: roleId });
    toast.success("نسخه کپی از نقش ساخته شد");
    void load();
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="نقش‌ها و ماتریس دسترسی"
        description="پشتیبانی از Scopeهای Own، Assigned، Team و Clinic-wide همراه با هشدار مجوزهای حساس."
        breadcrumbs={[{ label: "کارکنان", href: "/app/staff" }, { label: "نقش‌ها" }]}
        actions={<Button size="sm" asChild><Link href="/app/roles/new"><Plus className="h-3.5 w-3.5" /> نقش سفارشی جدید</Link></Button>}
      />
      {loading ? <CardGridSkeleton count={4} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {roles.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-sm">{r.name}</CardTitle>
                    <CardDescription className="mt-1">{r.description}</CardDescription>
                  </div>
                  <Badge variant={r.isSystem ? "secondary" : "info"}>{r.isSystem ? "سیستمی" : "سفارشی"}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground cf-nums">{r.permissions.length} مجوز | {r.userCount ?? 0} کاربر</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => void duplicate(r.id)}><Copy className="h-3.5 w-3.5" /> کپی</Button>
                  <Button size="sm" variant="outline" asChild><Link href={`/app/roles/${r.id}`}>مشاهده / ویرایش</Link></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
