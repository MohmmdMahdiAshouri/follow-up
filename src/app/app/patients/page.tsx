"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Eye, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { apiGet } from "@/lib/api-client";
import { formatClinicDate } from "@/lib/date";
import { getDictionary } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";
import type { Patient } from "@/types/domain";

export default function PatientsPage() {
  const { locale, calendar } = useAppStore();
  const dict = getDictionary(locale);
  const [rows, setRows] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "12" });
      if (search.trim()) qs.set("search", search.trim());
      if (status !== "all") qs.set("status", status);
      if (status === "archived") qs.set("includeArchived", "true");
      const res = await apiGet<Patient[]>(`/api/patients?${qs.toString()}`);
      setRows(res.data);
      setTotal(res.meta?.total ?? res.data.length);
      setTotalPages(res.meta?.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  const columns = useMemo<ColumnDef<Patient, unknown>[]>(
    () => [
      {
        accessorKey: "fullName",
        header: locale === "fa" ? "نام بیمار" : "Patient",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <Link href={`/app/patients/${row.original.id}`} className="font-semibold text-foreground hover:text-primary">
              {row.original.fullName}
            </Link>
            <div className="flex flex-wrap items-center gap-1">
              {row.original.dataSource !== "manual" && (
                <StatusBadge domain="dataSource" value={row.original.dataSource} />
              )}
              {row.original.tags.slice(0, 2).map((t) => (
                <Badge key={t} variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {t}
                </Badge>
              ))}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "phone",
        header: locale === "fa" ? "شماره موبایل" : "Phone",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-foreground cf-nums" dir="ltr">
            {row.original.phone}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: dict.common.status,
        cell: ({ row }) => <StatusBadge domain="patient" value={row.original.status} />,
      },
      {
        accessorKey: "lastVisitAt",
        header: locale === "fa" ? "آخرین مراجعه" : "Last Visit",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground cf-nums">
            {formatClinicDate(row.original.lastVisitAt, { locale, calendar })}
          </span>
        ),
      },
      {
        accessorKey: "nextFollowUpAt",
        header: locale === "fa" ? "پیگیری بعدی" : "Next Follow-up",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground cf-nums">
            {formatClinicDate(row.original.nextFollowUpAt, { locale, calendar })}
          </span>
        ),
      },
      {
        accessorKey: "assignedStaffName",
        header: locale === "fa" ? "کارشناس مسئول" : "Assigned Staff",
        cell: ({ row }) => (
          <span className="text-xs text-foreground">{row.original.assignedStaffName ?? "—"}</span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: locale === "fa" ? "تاریخ ثبت" : "Registered",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground cf-nums">
            {formatClinicDate(row.original.createdAt, { locale, calendar })}
          </span>
        ),
      },
      {
        id: "actions",
        header: dict.common.actions,
        enableSorting: false,
        cell: ({ row }) => (
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/app/patients/${row.original.id}`}>
              <Eye className="h-3.5 w-3.5" />
              {dict.common.view}
            </Link>
          </Button>
        ),
      },
    ],
    [locale, calendar, dict],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={dict.nav.patients}
        description={
          locale === "fa"
            ? "مدیریت پرونده مراجعین، تشخیص شماره تکراری، برچسب‌ها و تاریخچه پیگیری‌ها."
            : "Manage patient records, duplicate phone warnings, tags, and follow-up history."
        }
        breadcrumbs={[
          { label: dict.nav.dashboard, href: "/app/dashboard" },
          { label: dict.nav.patients },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/patients/export" download>
                <Download className="h-3.5 w-3.5" />
                {dict.common.export}
              </a>
            </Button>
            <Button size="sm" asChild>
              <Link href="/app/patients/new">
                <Plus className="h-3.5 w-3.5" />
                {locale === "fa" ? "ثبت بیمار جدید" : "New Patient"}
              </Link>
            </Button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        page={page}
        total={total}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyTitle={dict.common.noResults}
        emptyDescription="برای ثبت اولین بیمار یا تغییر فیلترها اقدام کنید."
        toolbar={
          <>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={locale === "fa" ? "جستجو بر اساس نام یا موبایل..." : "Search name or phone..."}
                className="ps-9"
              />
            </div>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="فیلتر وضعیت"
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs text-foreground"
            >
              <option value="all">{locale === "fa" ? "همه وضعیت‌ها (بجز بایگانی)" : "All active statuses"}</option>
              <option value="lead">{dict.status.patient.lead}</option>
              <option value="active">{dict.status.patient.active}</option>
              <option value="follow_up_required">{dict.status.patient.follow_up_required}</option>
              <option value="inactive">{dict.status.patient.inactive}</option>
              <option value="archived">{dict.status.patient.archived}</option>
            </select>
          </>
        }
      />
    </div>
  );
}
