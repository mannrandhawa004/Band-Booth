// Static footer data: the fixed critter lineup and palette presets.
// Everything here is bundled with the client, so the footer needs no API.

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

// The nine critters are fixed. The order is deliberately different from the
// original brief so the drop reads as a balanced, mixed lineup rather than a
// catalogue list. Colours are only the defaults; the admin editor can override
// them in the browser without touching this file.
export const FOOTER_CRITTERS = [
  { id: "guitar", shape: "guitar", label: "Guitar", colors: ["#ec4899", "#fbcfe8"], eyes: "short", size: 1.02 },
  { id: "cassette", shape: "cassette", label: "Cassette", colors: ["#2563eb", "#93c5fd"], eyes: "dashes", size: 0.9 },
  { id: "thunder", shape: "thunder", label: "Thunder", colors: ["#f59e0b", "#fde68a"], eyes: "big", size: 1.06 },
  { id: "headphones", shape: "headphones", label: "Headphones", colors: ["#14b8a6", "#99f6e4"], eyes: "short", size: 0.96 },
  { id: "star", shape: "star", label: "Star", colors: ["#7c3aed", "#c4b5fd"], eyes: "pills", size: 1.0 },
  { id: "speaker", shape: "speaker", label: "Speakers", colors: ["#16a34a", "#86efac"], eyes: "big", size: 1.1 },
  { id: "mic", shape: "mic", label: "Microphone", colors: ["#06b6d4", "#a5f3fc"], eyes: "big", size: 1.02 },
  { id: "flower", shape: "flower", label: "Flower", colors: ["#e11d48", "#fecdd3"], eyes: "pills", size: 1.08 },
  { id: "note", shape: "note", label: "Musical Note", colors: ["#6366f1", "#c7d2fe"], eyes: "short", size: 0.92 },
];

export function createDefaultFooterConfig() {
  return {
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
    critters: FOOTER_CRITTERS.map((critter) => ({
      ...critter,
      colors: [...critter.colors],
    })),
  };
}

export function applyPalette(critters, colors) {
  return critters.map((critter, index) => ({
    ...critter,
    colors: [...colors[index % colors.length]],
  }));
}
