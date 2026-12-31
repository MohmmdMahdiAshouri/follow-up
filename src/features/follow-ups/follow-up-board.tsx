"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, LayoutGrid, List, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet, apiPatch, apiPost, ApiClientError } from "@/lib/api-client";
import { formatClinicDate, todayIsoDate } from "@/lib/date";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";
import type { FollowUp, FollowUpCategory, FollowUpOutcome, FollowUpPriority, FollowUpStatus, Patient } from "@/types/domain";

const VIEWS = [
  { href: "/app/follow-ups", key: "all", label: "همه پیگیری‌ها" },
  { href: "/app/follow-ups/my-tasks", key: "my", label: "وظایف من" },
  { href: "/app/follow-ups/today", key: "today", label: "امروز" },
  { href: "/app/follow-ups/overdue", key: "overdue", label: "معوق" },
] as const;

export function FollowUpBoard({ view, title }: { view: "all" | "my" | "today" | "overdue"; title: string }) {
  const { locale, calendar } = useAppStore();
  const dict = getDictionary(locale);
  const [items, setItems] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"list" | "kanban">("list");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<FollowUp | null>(null);
  const [outcome, setOutcome] = useState<FollowUpOutcome>("successfully_contacted");
  const [outcomeNote, setOutcomeNote] = useState("");

  const [patients, setPatients] = useState<Patient[]>([]);
  const [staff, setStaff] = useState<{ id: string; fullName: string }[]>([]);
  const [form, setForm] = useState({
    patientId: "",
    title: "",
    description: "",
    category: "post_service_follow_up" as FollowUpCategory,
    dueDate: todayIsoDate(),
    priority: "medium" as FollowUpPriority,
    assignedToId: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ view, pageSize: "100" });
      if (search.trim()) qs.set("search", search.trim());
      if (category !== "all") qs.set("category", category);
      const res = await apiGet<FollowUp[]>(`/api/follow-ups?${qs.toString()}`);
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  }, [view, search, category]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!createOpen) return;
    void Promise.all([
      apiGet<Patient[]>("/api/patients?pageSize=100"),
      apiGet<{ staff: { id: string; fullName: string }[] }>("/api/staff"),
    ]).then(([p, u]) => {
      setPatients(p.data);
      setStaff(u.data.staff);
      if (p.data[0] && !form.patientId) setForm((f) => ({ ...f, patientId: p.data[0].id }));
    });
  }, [createOpen, form.patientId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/follow-ups", {
        ...form,
        assignedToId: form.assignedToId || null,
      });
      toast.success("وظیفه پیگیری جدید ثبت شد");
      setCreateOpen(false);
      setForm({ ...form, title: "", description: "" });
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در ثبت پیگیری");
    }
  };

  const handleComplete = async () => {
    if (!completeTarget) return;
    try {
      await apiPatch(`/api/follow-ups/${completeTarget.id}`, {
        status: "completed",
        outcome,
        internalNotes: outcomeNote || completeTarget.internalNotes,
      });
      toast.success("پیگیری تکمیل شد و نتیجه تماس جداگانه ثبت گردید.");
      setCompleteTarget(null);
      setOutcomeNote("");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا در تکمیل پیگیری");
    }
  };

  const moveStatus = async (id: string, status: FollowUpStatus) => {
    try {
      await apiPatch(`/api/follow-ups/${id}`, { status });
      toast.success("وضعیت وظیفه تغییر یافت");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "خطا");
    }
  };

  const kanbanCols: { status: FollowUpStatus; label: string }[] = [
    { status: "pending", label: "در انتظار" },
    { status: "in_progress", label: "در حال پیگیری" },
    { status: "completed", label: "انجام‌شده" },
    { status: "cancelled", label: "لغو‌شده" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={title}
        description="وضعیت انجام وظیفه (Status) و نتیجه ارتباط با بیمار (Outcome) به‌صورت مستقل ثبت و گزارش می‌شوند."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "پیگیری‌ها" }]}
        actions={
          <>
            <div className="inline-flex rounded-md border border-border bg-card p-0.5">
              <Button variant={mode === "list" ? "secondary" : "ghost"} size="icon-sm" onClick={() => setMode("list")} aria-label="نمای لیستی">
                <List className="h-4 w-4" />
              </Button>
              <Button variant={mode === "kanban" ? "secondary" : "ghost"} size="icon-sm" onClick={() => setMode("kanban")} aria-label="نمای کانبان">
                <LayoutGrid className="h-4 w-4" />
              </Button>
            </div>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-3.5 w-3.5" /> پیگیری جدید</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>ایجاد وظیفه پیگیری دستی</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>بیمار *</Label>
                    <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} required>
                      {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} ({p.phone})</option>)}
                    </select>
                  </div>
                  <div className="space-y-1"><Label>عنوان پیگیری *</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثال: پیگیری طرح درمان لمینت" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>دسته پیگیری</Label>
                      <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-xs" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as FollowUpCategory })}>
                        {Object.entries(dict.status.followUpCategory).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>اولویت</Label>
                      <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-xs" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as FollowUpPriority })}>
                        <option value="low">کم</option>
                        <option value="medium">متوسط</option>
                        <option value="high">بالا</option>
                        <option value="urgent">فوری</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1"><Label>تاریخ سررسید</Label><Input type="date" dir="ltr" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required /></div>
                    <div className="space-y-1">
                      <Label>ارجاع به</Label>
                      <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-xs" value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}>
                        <option value="">خودم</option>
                        {staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1"><Label>توضیحات</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>انصراف</Button>
                    <Button type="submit">ایجاد پیگیری</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {VIEWS.map((v) => (
            <Link
              key={v.key}
              href={v.href}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                view === v.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              {v.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی عنوان یا بیمار..." className="ps-9" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-md border border-input bg-card px-2.5 text-xs">
            <option value="all">همه دسته‌ها</option>
            {Object.entries(dict.status.followUpCategory).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : items.length === 0 ? (
        <EmptyState title="پیگیری‌ای در این صف وجود ندارد" />
      ) : mode === "list" ? (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>عنوان پیگیری</TableHead>
                <TableHead>بیمار</TableHead>
                <TableHead>دسته / منبع</TableHead>
                <TableHead>سررسید</TableHead>
                <TableHead>اولویت</TableHead>
                <TableHead>وضعیت / نتیجه</TableHead>
                <TableHead>مسئول</TableHead>
                <TableHead>اقدام</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((fu) => (
                <TableRow key={fu.id}>
                  <TableCell>
                    <Link href={`/app/follow-ups/${fu.id}`} className="font-semibold text-foreground hover:text-primary">
                      {fu.title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">
                    <Link href={`/app/patients/${fu.patientId}`} className="hover:text-primary">{fu.patientName}</Link>
                  </TableCell>
                  <TableCell className="text-xs">
                    <div>{dict.status.followUpCategory[fu.category]}</div>
                    <Badge variant="muted" className="mt-0.5 text-[10px]">{fu.source === "automation" ? "اتوماسیون" : "دستی"}</Badge>
                  </TableCell>
                  <TableCell className="text-xs cf-nums">{formatClinicDate(fu.dueDate, { locale, calendar })}</TableCell>
                  <TableCell><StatusBadge domain="priority" value={fu.priority} /></TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <StatusBadge domain="followUp" value={fu.status} isOverdue={fu.isOverdue} />
                      {fu.outcome && <StatusBadge domain="outcome" value={fu.outcome} />}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{fu.assignedToName ?? "—"}</TableCell>
                  <TableCell>
                    {fu.status !== "completed" && fu.status !== "cancelled" && (
                      <Button size="sm" variant="outline" onClick={() => setCompleteTarget(fu)}>
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        تکمیل
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {kanbanCols.map((col) => {
            const colItems = items.filter((i) => i.status === col.status);
            return (
              <div key={col.status} className="space-y-2.5 rounded-lg border border-border bg-muted/35 p-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{col.label}</span>
                  <Badge variant="outline" className="cf-nums">{colItems.length}</Badge>
                </div>
                <div className="space-y-2">
                  {colItems.map((fu) => (
                    <Card key={fu.id} className="p-3 space-y-2">
                      <Link href={`/app/follow-ups/${fu.id}`} className="block text-xs font-semibold text-foreground hover:text-primary">
                        {fu.title}
                      </Link>
                      <p className="text-[11px] text-muted-foreground">{fu.patientName} — {fu.assignedToName ?? "—"}</p>
                      <div className="flex flex-wrap items-center gap-1">
                        <StatusBadge domain="priority" value={fu.priority} />
                        {fu.isOverdue && <StatusBadge domain="followUp" value={fu.status} isOverdue />}
                        {fu.outcome && <StatusBadge domain="outcome" value={fu.outcome} />}
                      </div>
                      {col.status !== "completed" && (
                        <div className="flex gap-1 pt-1">
                          {col.status === "pending" && (
                            <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => void moveStatus(fu.id, "in_progress")}>
                              شروع
                            </Button>
                          )}
                          <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => setCompleteTarget(fu)}>
                            ثبت نتیجه و تکمیل
                          </Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Completion Dialog separating Status vs Outcome */}
      <Dialog open={completeTarget !== null} onOpenChange={(o) => !o && setCompleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تکمیل پیگیری و ثبت نتیجه ارتباط</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              وظیفه: <strong className="text-foreground">{completeTarget?.title}</strong>
            </p>
            <div className="space-y-1">
              <Label>نتیجه تماس / ارتباط (Outcome)</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as FollowUpOutcome)}
              >
                {Object.entries(dict.status.outcome).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>یادداشت نهایی</Label>
              <Textarea rows={2} value={outcomeNote} onChange={(e) => setOutcomeNote(e.target.value)} placeholder="خلاصه نتیجه مذاکره با بیمار..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteTarget(null)}>انصراف</Button>
            <Button variant="success" onClick={() => void handleComplete()}>ثبت نتیجه و بستن تسک</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
