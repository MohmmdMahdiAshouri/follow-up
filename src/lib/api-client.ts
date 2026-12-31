import type { ApiResponse } from "@/types/api";

export class ApiClientError extends Error {
  code: string;
  status: number;
  fieldErrors?: Record<string, string[]>;

  constructor(code: string, message: string, status: number, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<ApiResponse<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    credentials: "include",
    cache: "no-store",
  });

  const payload = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || !payload) {
    throw new ApiClientError(
      payload?.error?.code ?? "HTTP_ERROR",
      payload?.error?.message ?? "خطا در ارتباط با سرور",
      res.status,
      payload?.error?.fieldErrors,
    );
  }
  return payload;
}

export const apiGet = <T>(path: string) => apiRequest<T>(path, { method: "GET" });
export const apiPost = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined });
export const apiPatch = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined });
export const apiPut = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: "PUT", body: body !== undefined ? JSON.stringify(body) : undefined });
export const apiDelete = <T>(path: string) => apiRequest<T>(path, { method: "DELETE" });
