export type ShapeCategory = "Rehearsal Gear" | "Music & Stage" | "Playful Classic";

export type ShapeId =
  | "guitar" | "mic" | "drum" | "speaker" | "cube" | "headphones"
  | "thunder" | "star" | "disc" | "note" | "pick" | "cassette" | "heart" | "bolt"
  | "cloud" | "flower" | "triangle" | "bean" | "puff";

export type EyeStyle = "pills" | "short" | "dashes" | "big";

export type CritterConfig = {
  id: string;
  shape: ShapeId;
  label?: string;
  room?: string;
  colors: [string, string];
  eyes: EyeStyle;
  size: number;
};

export type FooterConfig = {
  slug: string;
  wordmark: string;
  name: string;
  tagline: string;
  dropLabel: string;
  gravity: number;
  bounce: number;
  wind: number;
  density: number;
  sound: boolean;
  curve: boolean;
  idleHops: boolean;
  critters: CritterConfig[];
  updatedBy: string | null;
  updatedAt: string | null;
};

export type FooterPreset = {
  id: number | string;
  title: string;
  critters: CritterConfig[];
  createdAt: string;
};

export type ShapeOption = { id: ShapeId; label: string; category: ShapeCategory };

export type PalettePreset = { id: string; title: string; colors: Array<[string, string]> };

export const MIN_CRITTERS: number;
export const MAX_CRITTERS: number;
export const SIZE_MIN: number;
export const SIZE_MAX: number;
export const GRAVITY_MIN: number;
export const GRAVITY_MAX: number;
export const BOUNCE_MIN: number;
export const BOUNCE_MAX: number;
export const WIND_MIN: number;
export const WIND_MAX: number;
export const DENSITY_MIN: number;
export const DENSITY_MAX: number;
export const SHAPE_CATALOG: ShapeOption[];
export const SHAPE_IDS: ShapeId[];
export const SHAPE_CATEGORIES: ShapeCategory[];
export const EYE_STYLES: EyeStyle[];
export const PALETTE_PRESETS: PalettePreset[];

export function createDefaultFooterConfig(): FooterConfig;
export function isShapeId(value: unknown): value is ShapeId;
export function isEyeStyle(value: unknown): value is EyeStyle;
export function isHexColor(value: unknown): value is string;
export function clampSize(value: number): number;
export function validateFooterConfig(input: unknown):
  | { ok: true; value: FooterConfig; errors: [] }
  | { ok: false; value: null; errors: string[] };
export function validatePreset(input: unknown):
  | { ok: true; value: { title: string; critters: CritterConfig[] }; errors: [] }
  | { ok: false; value: null; errors: string[] };
export function applyPalette(critters: CritterConfig[], colors: Array<[string, string]>): CritterConfig[];
