import type { CritterConfig, FooterConfig, FooterPreset } from "../../shared/footer-data.js";

const API_BASE = (import.meta.env.VITE_API_URL?.trim() || "/api").replace(/\/+$/, "");

export class FooterApiError extends Error {}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  let result: (T & { message?: string }) | { message?: string } | null = null;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      signal: AbortSignal.timeout(20_000),
      ...options,
    });
    result = await response.json();
  } catch {
    throw new FooterApiError("We couldn't reach the footer service. Please try again.");
  }
  if (!response.ok) {
    throw new FooterApiError(
      (result as { message?: string })?.message || "We couldn't complete that request. Please try again.",
    );
  }
  return result as T;
}

export async function fetchFooterConfig(slug = "site"): Promise<FooterConfig> {
  const data = await request<{ config: FooterConfig }>(`/footer?slug=${encodeURIComponent(slug)}`);
  return data.config;
}

export async function fetchAdminFooterConfig(): Promise<FooterConfig> {
  const data = await request<{ config: FooterConfig }>("/admin/footer");
  return data.config;
}

export async function saveFooterConfig(config: FooterConfig): Promise<FooterConfig> {
  const data = await request<{ config: FooterConfig }>("/admin/footer", {
    method: "PUT",
    body: JSON.stringify(config),
  });
  return data.config;
}

export async function resetFooterConfig(): Promise<FooterConfig> {
  const data = await request<{ config: FooterConfig }>("/admin/footer/reset", { method: "POST", body: "{}" });
  return data.config;
}

export async function fetchFooterPresets(): Promise<FooterPreset[]> {
  const data = await request<{ presets: FooterPreset[] }>("/admin/footer/presets");
  return data.presets;
}

export async function saveFooterPreset(title: string, critters: CritterConfig[]): Promise<FooterPreset> {
  const data = await request<{ preset: FooterPreset }>("/admin/footer/presets", {
    method: "POST",
    body: JSON.stringify({ title, critters }),
  });
  return data.preset;
}

export async function deleteFooterPreset(id: number | string): Promise<void> {
  await request<{ deleted: number }>(`/admin/footer/presets/${id}`, { method: "DELETE" });
}
