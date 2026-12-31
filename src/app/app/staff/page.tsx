"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MailPlus, Shield, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet, apiPatch, apiPost, ApiClientError } from "@/lib/api-client";
import type { Role, StaffInvitation, User } from "@/types/domain";

export default function StaffPage() {
  const [staff, setStaff] = useState<User[]>([]);
  const [invitations, setInvitations] = useState<StaffInvitation[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", roleId: "", createDirectAccount: true });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.all([
        apiGet<{ staff: User[]; invitations: StaffInvitation[] }>("/api/staff"),
        apiGet<Role[]>("/api/roles"),
      ]);
      setStaff(sRes.data.staff);
      setInvitations(sRes.data.invitations);
      setRoles(rRes.data);
      if (rRes.data[0] && !form.roleId) setForm((f) => ({ ...f, roleId: rRes.data[0].id }));
    } finally {
      setLoading(false);
    }
  }, [form.roleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/staff", form);
      toast.success("دعوت‌نامه ثبت شد");
      setOpen(false);
      setForm({ ...form, fullName: "", email: "", phone: "" });
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ارسال دعوت‌نامه");
    }
  };

  const toggleActive = async (u: User) => {
    try {
      await apiPatch("/api/staff", { userId: u.id, isActive: !u.isActive });
      toast.success("وضعیت کاربر تغییر کرد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="مدیریت کارکنان"
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "کارکنان" }]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild><Link href="/app/staff/invitations"><MailPlus className="h-3.5 w-3.5" /> دعوت‌نامه‌ها ({invitations.length})</Link></Button>
            <Button variant="outline" size="sm" asChild><Link href="/app/roles"><Shield className="h-3.5 w-3.5" /> نقش‌ها و دسترسی‌ها</Link></Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button size="sm"><UserPlus className="h-3.5 w-3.5" /> دعوت عضو جدید</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>دعوت عضو جدید به کلینیک</DialogTitle></DialogHeader>
                <form onSubmit={invite} className="space-y-3">
                  <div className="space-y-1"><Label>نام کامل</Label><Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
                  <div className="space-y-1"><Label>ایمیل</Label><Input type="email" dir="ltr" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  <div className="space-y-1"><Label>موبایل</Label><Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="space-y-1">
                    <Label>نقش</Label>
                    <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
                      {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>انصراف</Button>
                    <Button type="submit">ارسال دعوت‌نامه</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </>
        }
      />
      {loading ? <TableSkeleton rows={5} cols={5} /> : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>نام و تخصص</TableHead>
                <TableHead>ایمیل</TableHead>
                <TableHead>نقش</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>فعال/غیرفعال</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <p className="font-semibold text-foreground">{u.fullName}</p>
                    {u.specialty && <p className="text-xs text-muted-foreground">{u.specialty}</p>}
                  </TableCell>
                  <TableCell className="font-mono text-xs" dir="ltr">{u.email}</TableCell>
                  <TableCell><Badge variant="info">{u.roleName}</Badge></TableCell>
                  <TableCell><Badge variant={u.isActive ? "success" : "muted"}>{u.isActive ? "فعال" : "غیرفعال"}</Badge></TableCell>
                  <TableCell>
                    <Switch checked={u.isActive} disabled={u.roleKey === "clinic_owner"} onCheckedChange={() => void toggleActive(u)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
