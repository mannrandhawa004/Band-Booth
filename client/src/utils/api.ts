import axios from "axios";
import { http } from "../api/http";
import { getAuthToken, signOutAuth } from "./auth";

export const api = http;

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});

api.interceptors.response.use(undefined, async (error) => {
  if (axios.isAxiosError(error) && getAuthToken()) {
    const status = error.response?.status;
    const msg = String((error.response?.data as { message?: string } | undefined)?.message || "");
    const isAuthCall = String(error.config?.url || "").includes("/auth/");
    if (!isAuthCall && (status === 401 || (status === 403 && /suspended|archived|invalid or inactive account/i.test(msg)))) {
      await signOutAuth().catch(() => undefined);
    }
  }
  return Promise.reject(error);
});

type ApiErrorBody = {
  message?: unknown;
  error?: unknown;
  errors?: unknown;
};

function formatErrorDetails(errors: unknown): string[] {
  if (!errors) return [];
  if (Array.isArray(errors)) {
    return errors
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const obj = item as { field?: unknown; path?: unknown; param?: unknown; message?: unknown; msg?: unknown };
          const text = String(obj.message ?? obj.msg ?? "").trim();
          const field = String(obj.field ?? obj.path ?? obj.param ?? "").trim();
          if (field && text && !text.toLowerCase().includes(field.toLowerCase())) {
            return `${field}: ${text}`;
          }
          return text || field;
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof errors === "object") {
    return Object.entries(errors as Record<string, unknown>)
      .flatMap(([key, val]) => {
        if (Array.isArray(val)) return val.map((v) => `${key}: ${String(v)}`);
        if (typeof val === "string") return [`${key}: ${val}`];
        return [];
      })
      .filter(Boolean);
  }
  return [];
}

export function message(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return "Unable to reach the server. Please check your connection and try again.";
    }
    const data = error.response.data as ApiErrorBody | string | undefined;
    if (typeof data === "string" && data.trim()) return data.trim();
    if (data && typeof data === "object") {
      const main = String(data.message ?? data.error ?? "").trim();
      const details = formatErrorDetails(data.errors);
      if (details.length > 0) {
        const joined = details.join(" · ");
        return main && !joined.toLowerCase().includes(main.toLowerCase())
          ? `${main}: ${joined}`
          : joined;
      }
      if (main) return main;
    }
    return `Request failed (HTTP ${error.response.status}). Please try again.`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
};

export type PageResult<T> = {
  items: T[];
  pagination: PaginationMeta;
};

export async function getPage<T>(
  url: string,
  params: Record<string, string | number> = {},
): Promise<PageResult<T>> {
  const page = Number(params.page || 1);
  const limit = Number(params.limit || 25);
  const response = await api.get(url, { params: { ...params, page, limit } });
  const payload = response.data;
  const items = Array.isArray(payload?.data) ? (payload.data as T[]) : [];
  const raw = (payload?.meta?.pagination || {}) as Partial<PaginationMeta> & {
    has_next_page?: boolean;
    has_prev_page?: boolean;
  };
  const resolvedPage = Number(raw.page || page);
  const resolvedLimit = Number(raw.limit || limit);
  const total = Number(raw.total ?? items.length);
  const totalPages = Math.max(1, Number(raw.total_pages ?? Math.ceil(total / Math.max(1, resolvedLimit))));
  return {
    items,
    pagination: {
      page: resolvedPage,
      limit: resolvedLimit,
      total,
      total_pages: totalPages,
      has_next: raw.has_next ?? raw.has_next_page ?? resolvedPage < totalPages,
      has_prev: raw.has_prev ?? raw.has_prev_page ?? resolvedPage > 1,
    },
  };
}

export async function getAll<T>(url: string, params: Record<string, string | number> = {}): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const response = await api.get(url, { params: { ...params, page, limit: 25 } });
    const payload = response.data;
    const chunk = Array.isArray(payload?.data) ? (payload.data as T[]) : [];
    items.push(...chunk);
    const pag = payload?.meta?.pagination;
    hasNext = pag?.has_next === true || pag?.has_next_page === true;
    page += 1;
  }
  return items;
}
