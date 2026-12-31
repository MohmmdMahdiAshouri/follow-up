import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { canUser, getSession } from "@/server/auth";
import type { PermissionAction, PermissionCategory, SessionUser } from "@/types/domain";

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString("hex")}`;
}

export function ok<T>(data: T, meta?: Record<string, unknown>, status = 200) {
  return NextResponse.json(meta ? { data, meta } : { data }, { status });
}

export function fail(
  code: string,
  message: string,
  status = 400,
  fieldErrors?: Record<string, string[]>,
) {
  return NextResponse.json(
    { data: null, error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) } },
    { status },
  );
}

export function handleError(err: unknown) {
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_root";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return fail("VALIDATION_ERROR", "اطلاعات واردشده معتبر نیست.", 422, fieldErrors);
  }
  const msg = err instanceof Error ? err.message : "خطای غیرمنتظره رخ داد.";
  if (msg === "UNAUTHORIZED") return fail("UNAUTHORIZED", "لطفاً ابتدا وارد حساب کاربری شوید.", 401);
  if (msg === "FORBIDDEN") return fail("FORBIDDEN", "شما مجوز انجام این عملیات را ندارید.", 403);
  if (msg === "READ_ONLY_SUBSCRIPTION") {
    return fail(
      "READ_ONLY_SUBSCRIPTION",
      "مهلت اشتراک به پایان رسیده است. عملیات ثبت/ویرایش غیرفعال است و دسترسی فقط‌خواندنی است.",
      402,
    );
  }
  if (msg === "NO_CLINIC_CONTEXT") {
    return fail("NO_CLINIC_CONTEXT", "این حساب به کلینیک خاصی متصل نیست.", 400);
  }
  console.error("[ClinicFlow API Error]", err);
  return fail("INTERNAL_ERROR", "خطا در پردازش درخواست. لطفاً دوباره تلاش کنید.", 500);
}

export async function requireApiAuth(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireSuperAdmin(): Promise<SessionUser> {
  const user = await requireApiAuth();
  if (user.roleKey !== "super_admin") throw new Error("FORBIDDEN");
  return user;
}

export async function requireClinicPermission(
  category: PermissionCategory,
  action: PermissionAction,
  options?: { writable?: boolean },
): Promise<{ user: SessionUser; clinicId: string }> {
  const user = await requireApiAuth();
  if (!user.clinicId) throw new Error("NO_CLINIC_CONTEXT");
  if (!canUser(user, category, action)) throw new Error("FORBIDDEN");
  if (options?.writable && user.isReadOnlyMode) {
    throw new Error("READ_ONLY_SUBSCRIPTION");
  }
  return { user, clinicId: user.clinicId };
}

export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? 15) || 15));
  const search = (searchParams.get("search") ?? "").trim();
  const sortBy = (searchParams.get("sortBy") ?? "").trim();
  const sortDir: "asc" | "desc" = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
  return { page, pageSize, offset: (page - 1) * pageSize, search, sortBy, sortDir };
}

export function paginationMeta(total: number, page: number, pageSize: number) {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
