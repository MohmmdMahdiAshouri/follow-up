"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarDays, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet, apiPatch, apiPost, ApiClientError } from "@/lib/api-client";
import { formatClinicDate, todayIsoDate } from "@/lib/date";
import { useAppStore } from "@/stores/app-store";
import type { Appointment, Patient, Service } from "@/types/domain";

export default function AppointmentsPage() {
  const { locale, calendar } = useAppStore();
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState(false);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<{ id: string; fullName: string }[]>([]);

  const [form, setForm] = useState({
    patientId: "",
    serviceId: "",
    specialistId: "",
    date: todayIsoDate(),
    startTime: "10:00",
    durationMinutes: 45,
    room: "اتاق ۱",
    notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ pageSize: "50" });
      if (search.trim()) qs.set("search", search.trim());
      if (status !== "all") qs.set("status", status);
      const res = await apiGet<Appointment[]>(`/api/appointments?${qs.toString()}`);
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    void Promise.all([
      apiGet<Patient[]>("/api/patients?pageSize=100"),
      apiGet<{ services: Service[] }>("/api/services"),
      apiGet<{ staff: { id: string; fullName: string }[] }>("/api/staff"),
    ]).then(([p, s, u]) => {
      setPatients(p.data);
      setServices(s.data.services);
      setStaff(u.data.staff);
      if (p.data[0] && !form.patientId) setForm((f) => ({ ...f, patientId: p.data[0].id }));
      if (s.data.services[0] && !form.serviceId) setForm((f) => ({ ...f, serviceId: s.data.services[0].id }));
    });
  }, [open, form.patientId, form.serviceId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiPost<{ appointment: Appointment; conflicts: string[] }>("/api/appointments", {
        patientId: form.patientId,
        serviceIds: [form.serviceId],
        specialistId: form.specialistId || null,
        date: form.date,
        startTime: form.startTime,
        durationMinutes: Number(form.durationMinutes),
        room: form.room,
        notes: form.notes,
        status: "scheduled",
      });
      if (res.data.conflicts.length > 0) {
        toast.warning(`نوبت ثبت شد با هشدار تداخل: ${res.data.conflicts[0]}`);
      } else {
        toast.success("نوبت جدید ثبت شد");
      }
      setOpen(false);
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت نوبت");
    }
  };

  const quickStatus = async (id: string, nextStatus: Appointment["status"]) => {
    try {
      await apiPatch(`/api/appointments/${id}`, { status: nextStatus });
      toast.success("وضعیت نوبت به‌روزرسانی شد");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تغییر وضعیت");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="مدیریت نوبت‌ها"
        description="نوبت‌های ثبت‌شده مستقل از ویزیت واقعی و سوابق خدمت نگهداری می‌شوند."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "نوبت‌ها" }]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/app/appointments/calendar">
                <CalendarDays className="h-3.5 w-3.5" />
                تقویم نوبت‌دهی
              </Link>
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  ثبت نوبت جدید
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>ثبت نوبت جدید</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>بیمار</Label>
                    <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} required>
                      <option value="">انتخاب بیمار...</option>
                      {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} ({p.phone})</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>خدمت</Label>
                    <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })} required>
                      {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.defaultDurationMinutes} دقیقه)</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1"><Label>تاریخ</Label><Input type="date" dir="ltr" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></div>
                    <div className="space-y-1"><Label>ساعت شروع</Label><Input type="time" dir="ltr" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required /></div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1"><Label>مدت (دقیقه)</Label><Input type="number" dir="ltr" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} /></div>
                    <div className="space-y-1 col-span-2"><Label>پزشک / متخصص</Label>
                      <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.specialistId} onChange={(e) => setForm({ ...form, specialistId: e.target.value })}>
                        <option value="">تعیین نشده</option>
                        {staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1"><Label>اتاق / یونیت</Label><Input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></div>
                  <div className="space-y-1"><Label>یادداشت</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>انصراف</Button>
                    <Button type="submit">ذخیره نوبت</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی بیمار..." className="ps-9" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-md border border-input bg-card px-2.5 text-xs">
              <option value="all">همه وضعیت‌ها</option>
              <option value="scheduled">ثبت‌شده</option>
              <option value="confirmed">تایید‌شده</option>
              <option value="completed">انجام‌شده</option>
              <option value="cancelled">لغو‌شده</option>
              <option value="no_show">عدم حضور</option>
            </select>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>بیمار</TableHead>
                <TableHead>تاریخ و ساعت</TableHead>
                <TableHead>خدمات</TableHead>
                <TableHead>متخصص / اتاق</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>اقدامات سریع</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((apt) => (
                <TableRow key={apt.id}>
                  <TableCell>
                    <Link href={`/app/appointments/${apt.id}`} className="font-semibold text-foreground hover:text-primary">
                      {apt.patientName}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {apt.dataSource !== "manual" && <StatusBadge domain="dataSource" value={apt.dataSource} />}
                      {apt.hasConflict && (
                        <Badge variant="warning" className="text-[10px]">
                          <AlertTriangle className="h-3 w-3" /> تداخل زمانی
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs cf-nums">
                    <div>{formatClinicDate(apt.date, { locale, calendar })}</div>
                    <div className="font-mono text-muted-foreground" dir="ltr">{apt.startTime} – {apt.endTime}</div>
                  </TableCell>
                  <TableCell className="text-xs">{apt.serviceNames?.join("، ") || "—"}</TableCell>
                  <TableCell className="text-xs">
                    <div>{apt.specialistName ?? "—"}</div>
                    <div className="text-muted-foreground">{apt.room ?? "—"}</div>
                  </TableCell>
                  <TableCell><StatusBadge domain="appointment" value={apt.status} /></TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {apt.status === "scheduled" && (
                        <Button size="sm" variant="outline" onClick={() => void quickStatus(apt.id, "confirmed")}>تایید</Button>
                      )}
                      {(apt.status === "scheduled" || apt.status === "confirmed") && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => void quickStatus(apt.id, "completed")}>انجام</Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void quickStatus(apt.id, "no_show")}>عدم حضور</Button>
                        </>
                      )}
                    </div>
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
