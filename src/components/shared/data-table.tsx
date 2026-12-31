"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowUpDown, ChevronLeft, ChevronRight, Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/skeletons";
import { formatNumber } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbar?: React.ReactNode;
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  showColumnToggle?: boolean;
}

export function DataTable<TData>({
  columns,
  data,
  loading = false,
  emptyTitle = "موردی یافت نشد",
  emptyDescription,
  toolbar,
  page = 1,
  totalPages = 1,
  total,
  onPageChange,
  showColumnToggle = true,
}: DataTableProps<TData>) {
  const locale = useAppStore((s) => s.locale);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (loading) {
    return <TableSkeleton rows={6} cols={Math.min(columns.length, 6)} />;
  }

  return (
    <Card className="overflow-hidden">
      {(toolbar || showColumnToggle) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card p-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{toolbar}</div>
          {showColumnToggle && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Columns3 className="h-3.5 w-3.5" />
                  {locale === "fa" ? "ستون‌ها" : "Columns"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {table
                  .getAllColumns()
                  .filter((col) => col.getCanHide())
                  .map((col) => (
                    <DropdownMenuItem
                      key={col.id}
                      onSelect={(e) => {
                        e.preventDefault();
                        col.toggleVisibility(!col.getIsVisible());
                      }}
                      className="text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        readOnly
                        className="me-1.5 h-3.5 w-3.5 accent-primary"
                      />
                      {typeof col.columnDef.header === "string" ? col.columnDef.header : col.id}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}

      {table.getRowModel().rows.length === 0 ? (
        <div className="p-6">
          <EmptyState title={emptyTitle} description={emptyDescription} className="border-0 py-8" />
        </div>
      ) : (
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {onPageChange && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/25 px-4 py-2.5 text-xs text-muted-foreground">
          <span className="cf-nums">
            {total !== undefined
              ? locale === "fa"
                ? `مجموع ${formatNumber(total, "fa")} رکورد — صفحه ${formatNumber(page, "fa")} از ${formatNumber(totalPages, "fa")}`
                : `${total} records — Page ${page} of ${totalPages}`
              : `${page} / ${totalPages}`}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronRight className="h-3.5 w-3.5 ltr:rotate-180" />
              {locale === "fa" ? "قبلی" : "Prev"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              {locale === "fa" ? "بعدی" : "Next"}
              <ChevronLeft className="h-3.5 w-3.5 ltr:rotate-180" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
