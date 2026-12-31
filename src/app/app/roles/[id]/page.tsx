"use client";

import { use, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { ProfileSkeleton } from "@/components/skeletons";
import { apiGet } from "@/lib/api-client";
import type { Role } from "@/types/domain";

export default function RoleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [role, setRole] = useState<Role | null>(null);
  useEffect(() => {
    void apiGet<{ role: Role }>(`/api/roles/${id}`).then((res) => setRole(res.data.role));
  }, [id]);

  if (!role) return <ProfileSkeleton />;

  return (
    <div className="space-y-4">
      <PageHeader title={role.name} description={role.description} breadcrumbs={[{ label: "نقش‌ها", href: "/app/roles" }, { label: role.name }]} />
      <Card>
        <CardHeader><CardTitle>مجوزهای فعال ({role.permissions.length})</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {role.permissions.map((p, i) => (
            <Badge key={i} variant={p.sensitive ? "warning" : "outline"} className="font-mono text-[11px]" dir="ltr">
              {p.category}:{p.action} ({p.scope})
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
