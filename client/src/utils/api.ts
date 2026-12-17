import axios from "axios";
import { getAuthToken, signOutAuth } from "./auth";

export { http as api } from "../api/http";
import { http as api } from "../api/http";
api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
api.interceptors.response.use(undefined, async (error) => {
  if (axios.isAxiosError(error) && error.response?.status === 401 && !error.config?.url?.includes("/auth/") && getAuthToken() && error.config?.headers?.Authorization === "Bearer " + getAuthToken()) {
    await signOutAuth().catch(() => undefined);
  }
  return Promise.reject(error);
});
export function message(error: unknown): string {
  if (axios.isAxiosError(error)) return error.response?.data?.message || "Unable to reach the server.";
  return error instanceof Error ? error.message : "Something went wrong.";
}
export async function getAll<T>(url: string, params: Record<string, string | number> = {}): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const response = await api.get(url, { params: { ...params, page, limit: 100 } });
    const payload = response.data;
    if (payload?.success !== true || !Array.isArray(payload.data)) {
      throw new Error("The server returned an unexpected list response for " + url);
    }
    const chunk = payload.data;
    items.push(...chunk);
    hasNext = payload?.meta?.pagination?.has_next === true;
    page += 1;
  }
  return items;
}

