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

export function message(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { message?: string } | undefined)?.message || "Unable to reach the server.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

export async function getAll<T>(url: string, params: Record<string, string | number> = {}): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const response = await api.get(url, { params: { ...params, page, limit: 100 } });
    const payload = response.data;
    const chunk = Array.isArray(payload?.data) ? (payload.data as T[]) : [];
    items.push(...chunk);
    hasNext = payload?.meta?.pagination?.has_next === true;
    page += 1;
  }
  return items;
}
