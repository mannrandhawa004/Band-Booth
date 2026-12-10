import { useSyncExternalStore } from "react";
import { FOOTER_CRITTERS, type CritterConfig } from "../../shared/footer-data.js";

export type FooterColorOverrides = Record<string, [string, string]>;

const STORAGE_KEY = "band-booth.footer-colors.v1";
const HEX = /^#[0-9a-fA-F]{6}$/;

let cached: FooterColorOverrides | null = null;
const listeners = new Set<() => void>();

/** Keep only known critter ids with two valid hex colours. */
function sanitize(input: unknown): FooterColorOverrides {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const record = input as Record<string, unknown>;
  const next: FooterColorOverrides = {};
  for (const critter of FOOTER_CRITTERS) {
    const pair = record[critter.id];
    if (
      Array.isArray(pair) &&
      pair.length === 2 &&
      typeof pair[0] === "string" &&
      typeof pair[1] === "string" &&
      HEX.test(pair[0]) &&
      HEX.test(pair[1])
    ) {
      next[critter.id] = [pair[0].toLowerCase(), pair[1].toLowerCase()];
    }
  }
  return next;
}

function readStorage(): FooterColorOverrides {
  if (typeof window === "undefined") return {};
  try {
    return sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return {};
  }
}

export function getFooterColors(): FooterColorOverrides {
  if (!cached) cached = readStorage();
  return cached;
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeFooterColors(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Replace every colour override (used by palette presets and resets). */
export function setFooterColors(next: FooterColorOverrides) {
  cached = sanitize(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
    } catch {
      // Storage can be unavailable in private or file previews; state still updates.
    }
  }
  emit();
}

/** Update one critter's [root, tip] pair. */
export function setFooterColor(id: string, colors: [string, string]) {
  setFooterColors({ ...getFooterColors(), [id]: colors });
}

export function resetFooterColors() {
  cached = {};
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore unavailable storage.
    }
  }
  emit();
}

/** Live colour overrides, shared by the admin editor and the site footer. */
export function useFooterColors() {
  return useSyncExternalStore(subscribeFooterColors, getFooterColors, getFooterColors);
}

export function applyFooterColors(
  critters: CritterConfig[],
  overrides: FooterColorOverrides,
): CritterConfig[] {
  return critters.map((critter) => {
    const pair = overrides[critter.id];
    const colors: [string, string] = pair
      ? [pair[0], pair[1]]
      : [critter.colors[0], critter.colors[1]];
    return { ...critter, colors };
  });
}
