export type ShapeId =
  | "guitar" | "mic" | "drum" | "speaker" | "cube" | "headphones"
  | "thunder" | "star" | "disc" | "note" | "pick" | "cassette" | "heart" | "bolt"
  | "cloud" | "flower" | "triangle" | "bean" | "puff";

export type EyeStyle = "pills" | "short" | "dashes" | "big";

export type CritterConfig = {
  id: string;
  shape: ShapeId;
  label?: string;
  colors: [string, string];
  eyes: EyeStyle;
  size: number;
};

export type FooterConfig = {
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
};

export type PalettePreset = { id: string; title: string; colors: Array<[string, string]> };

export const FOOTER_CRITTERS: CritterConfig[];
export const PALETTE_PRESETS: PalettePreset[];

export function createDefaultFooterConfig(): FooterConfig;
export function applyPalette(critters: CritterConfig[], colors: Array<[string, string]>): CritterConfig[];
