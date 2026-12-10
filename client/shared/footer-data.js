// Shared footer data, defaults and validation.
// Imported by the React client (via the .d.ts declarations) and the Node API,
// so both sides enforce exactly the same rules.

export const MIN_CRITTERS = 1;
export const MAX_CRITTERS = 24;
export const SIZE_MIN = 0.5;
export const SIZE_MAX = 1.8;
export const GRAVITY_MIN = 200;
export const GRAVITY_MAX = 3000;
export const BOUNCE_MIN = 0;
export const BOUNCE_MAX = 0.95;
export const WIND_MIN = 0;
export const WIND_MAX = 1.5;
export const DENSITY_MIN = 0.2;
export const DENSITY_MAX = 2;

export const SHAPE_CATALOG = [
  { id: "guitar", label: "Guitar", category: "Rehearsal Gear" },
  { id: "mic", label: "Microphone", category: "Rehearsal Gear" },
  { id: "drum", label: "Drum", category: "Rehearsal Gear" },
  { id: "speaker", label: "Speaker", category: "Rehearsal Gear" },
  { id: "cube", label: "Cube", category: "Rehearsal Gear" },
  { id: "headphones", label: "Headphones", category: "Rehearsal Gear" },
  { id: "thunder", label: "Thunder", category: "Music & Stage" },
  { id: "star", label: "Star", category: "Music & Stage" },
  { id: "disc", label: "Disc", category: "Music & Stage" },
  { id: "note", label: "Note", category: "Music & Stage" },
  { id: "pick", label: "Pick", category: "Music & Stage" },
  { id: "cassette", label: "Cassette", category: "Music & Stage" },
  { id: "heart", label: "Heart", category: "Music & Stage" },
  { id: "bolt", label: "Bolt", category: "Music & Stage" },
  { id: "cloud", label: "Cloud", category: "Playful Classic" },
  { id: "flower", label: "Flower", category: "Playful Classic" },
  { id: "triangle", label: "Triangle", category: "Playful Classic" },
  { id: "bean", label: "Bean", category: "Playful Classic" },
  { id: "puff", label: "Puff", category: "Playful Classic" },
];

export const SHAPE_IDS = SHAPE_CATALOG.map((shape) => shape.id);
export const SHAPE_CATEGORIES = ["Rehearsal Gear", "Music & Stage", "Playful Classic"];
export const EYE_STYLES = ["pills", "short", "dashes", "big"];

const shapeSet = new Set(SHAPE_IDS);
const eyeSet = new Set(EYE_STYLES);

export const PALETTE_PRESETS = [
  {
    id: "rooms",
    title: "Room Colours",
    colors: [
      ["#6f5a80", "#cdb8dc"],
      ["#41726e", "#b5d8d3"],
      ["#a16073", "#efc7d2"],
      ["#40638c", "#c2d6ef"],
      ["#536b4c", "#cbdcc4"],
    ],
  },
  {
    id: "stage",
    title: "Stage Lights",
    colors: [
      ["#ff4d9d", "#ffd0e7"],
      ["#00b3c6", "#c4f5fb"],
      ["#ffb703", "#ffe9ad"],
      ["#7b61ff", "#ddd5ff"],
      ["#ff6b35", "#ffd7c2"],
    ],
  },
  {
    id: "vinyl",
    title: "Vinyl Night",
    colors: [
      ["#1f2433", "#8b93b8"],
      ["#2c3346", "#a6adc8"],
      ["#3a2a25", "#bfa99c"],
      ["#14161f", "#7b839c"],
      ["#332b3f", "#b1a5c7"],
    ],
  },
  {
    id: "pastel",
    title: "Pastel Ballad",
    colors: [
      ["#ffb3c7", "#ffe4ec"],
      ["#b8d8ff", "#e8f2ff"],
      ["#ffe08a", "#fff6cf"],
      ["#c9b8ff", "#eee7ff"],
      ["#b8efd8", "#e5fbf0"],
    ],
  },
  {
    id: "mono",
    title: "Mono Press Kit",
    colors: [
      ["#2b2b2b", "#d8d8d8"],
      ["#4a4a4a", "#ececec"],
      ["#6b6b6b", "#f5f5f5"],
      ["#1c1c1c", "#c4c4c4"],
      ["#3d3d3d", "#e0e0e0"],
    ],
  },
];

const DEFAULT_CRITTERS = [
  { id: "guitar-1", shape: "guitar", label: "Guitar", room: "Pink Room", colors: ["#ec4899", "#fbcfe8"], eyes: "short", size: 1.0 },
  { id: "mic-1", shape: "mic", label: "Microphone", room: "Aqua Room", colors: ["#06b6d4", "#a5f3fc"], eyes: "big", size: 1.02 },
  { id: "thunder-1", shape: "thunder", label: "Thunder", room: "Yellow Room", colors: ["#eab308", "#fef08a"], eyes: "dashes", size: 1.05 },
  { id: "star-1", shape: "star", label: "Star", room: "Purple Room", colors: ["#7c3aed", "#c4b5fd"], eyes: "pills", size: 1.02 },
  { id: "drum-1", shape: "drum", label: "Drum", room: "Blue Room", colors: ["#2563eb", "#93c5fd"], eyes: "pills", size: 1.05 },
  { id: "speaker-1", shape: "speaker", label: "Speaker", room: "Green Room", colors: ["#16a34a", "#86efac"], eyes: "short", size: 1.08 },
];

export function createDefaultFooterConfig() {
  return {
    slug: "site",
    wordmark: "The Band Booth",
    name: "The Band Booth",
    tagline: "A hub for creativity — 5 rehearsal rooms in Dandenong.",
    dropLabel: "Encore — drop them again",
    gravity: 2600,
    bounce: 0.32,
    wind: 1,
    density: 1,
    sound: true,
    curve: true,
    idleHops: true,
    critters: DEFAULT_CRITTERS.map((critter) => ({ ...critter, colors: [...critter.colors] })),
    updatedBy: null,
    updatedAt: null,
  };
}

export function isShapeId(value) {
  return typeof value === "string" && shapeSet.has(value);
}

export function isEyeStyle(value) {
  return typeof value === "string" && eyeSet.has(value);
}

export function isHexColor(value) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function clampSize(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, number)) : 1;
}

function text(value, max, fallback = "") {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, max);
}

function number(value, min, max, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

function bool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeCritter(raw, index, errors) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    errors.push(`Critter ${index + 1} must be an object.`);
    return null;
  }
  const shape = raw.shape;
  if (!isShapeId(shape)) {
    errors.push(`Critter ${index + 1} has an unknown shape.`);
    return null;
  }
  const colors = Array.isArray(raw.colors) ? raw.colors : [];
  if (colors.length !== 2 || !isHexColor(colors[0]) || !isHexColor(colors[1])) {
    errors.push(`Critter ${index + 1} needs two #RRGGBB colours.`);
    return null;
  }
  if (!isEyeStyle(raw.eyes)) {
    errors.push(`Critter ${index + 1} has an unknown eye style.`);
    return null;
  }
  const size = Number(raw.size);
  if (!Number.isFinite(size) || size < SIZE_MIN || size > SIZE_MAX) {
    errors.push(`Critter ${index + 1} size must be between ${SIZE_MIN} and ${SIZE_MAX}.`);
    return null;
  }
  const id = text(raw.id, 64) || `${shape}-${index + 1}`;
  return {
    id,
    shape,
    label: text(raw.label, 50) || undefined,
    room: text(raw.room, 50) || undefined,
    colors: [colors[0].toLowerCase(), colors[1].toLowerCase()],
    eyes: raw.eyes,
    size: Number(size.toFixed(2)),
  };
}

export function validateFooterConfig(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, value: null, errors: ["Configuration must be an object."] };
  }
  const slug = text(input.slug, 40) || "site";
  if (!/^[a-z0-9-]+$/.test(slug)) errors.push("Slug may only contain lowercase letters, numbers and dashes.");

  const wordmark = text(input.wordmark, 60);
  if (!wordmark) errors.push("Wordmark is required.");
  const name = text(input.name, 80);
  const tagline = text(input.tagline, 140);
  const dropLabel = text(input.dropLabel, 40) || "Drop again";

  const gravityRaw = Number(input.gravity);
  if (!Number.isInteger(gravityRaw) || gravityRaw < GRAVITY_MIN || gravityRaw > GRAVITY_MAX) {
    errors.push(`Gravity must be an integer between ${GRAVITY_MIN} and ${GRAVITY_MAX}.`);
  }
  const bounce = Number(input.bounce);
  if (!Number.isFinite(bounce) || bounce < BOUNCE_MIN || bounce > BOUNCE_MAX) {
    errors.push(`Bounce must be between ${BOUNCE_MIN} and ${BOUNCE_MAX}.`);
  }
  const wind = Number(input.wind);
  if (!Number.isFinite(wind) || wind < WIND_MIN || wind > WIND_MAX) {
    errors.push(`Wind must be between ${WIND_MIN} and ${WIND_MAX}.`);
  }
  const density = Number(input.density);
  if (!Number.isFinite(density) || density < DENSITY_MIN || density > DENSITY_MAX) {
    errors.push(`Density must be between ${DENSITY_MIN} and ${DENSITY_MAX}.`);
  }

  if (!Array.isArray(input.critters)) {
    errors.push("Critters must be an array.");
  } else if (input.critters.length < MIN_CRITTERS || input.critters.length > MAX_CRITTERS) {
    errors.push(`Use between ${MIN_CRITTERS} and ${MAX_CRITTERS} critters.`);
  }

  const critters = [];
  if (Array.isArray(input.critters)) {
    input.critters.forEach((raw, index) => {
      const critter = normalizeCritter(raw, index, errors);
      if (critter) critters.push(critter);
    });
    const ids = new Set();
    critters.forEach((critter) => {
      if (ids.has(critter.id)) errors.push(`Critter id "${critter.id}" is duplicated.`);
      ids.add(critter.id);
    });
  }

  if (errors.length) return { ok: false, value: null, errors };

  return {
    ok: true,
    errors: [],
    value: {
      slug,
      wordmark,
      name,
      tagline,
      dropLabel,
      gravity: gravityRaw,
      bounce: Number(bounce.toFixed(2)),
      wind: Number(wind.toFixed(2)),
      density: Number(density.toFixed(2)),
      sound: bool(input.sound, false),
      curve: bool(input.curve, true),
      idleHops: bool(input.idleHops, true),
      critters,
      updatedBy: typeof input.updatedBy === "string" ? text(input.updatedBy, 200) : null,
      updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : null,
    },
  };
}

export function validatePreset(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, value: null, errors: ["Preset must be an object."] };
  }
  const title = text(input.title, 80);
  if (!title) errors.push("Preset title is required.");
  if (!Array.isArray(input.critters) || input.critters.length < MIN_CRITTERS || input.critters.length > MAX_CRITTERS) {
    errors.push(`A preset needs between ${MIN_CRITTERS} and ${MAX_CRITTERS} critters.`);
    return { ok: false, value: null, errors };
  }
  const critters = [];
  input.critters.forEach((raw, index) => {
    const critter = normalizeCritter(raw, index, errors);
    if (critter) critters.push(critter);
  });
  if (errors.length) return { ok: false, value: null, errors };
  return { ok: true, errors: [], value: { title, critters } };
}

export function applyPalette(critters, colors) {
  return critters.map((critter, index) => ({
    ...critter,
    colors: [...colors[index % colors.length]],
  }));
}
