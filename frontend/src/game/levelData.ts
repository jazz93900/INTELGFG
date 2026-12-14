export interface LevelConfig {
  levelNumber: number;
  title: string;
  subtitle: string;
  sigilsRewarded: Array<{ id: string; name: string; color: string }>;
  description: string;
  difficulty: "Tutorial" | "Explorer" | "Combat" | "Mastery";
  recommendedGestures: string[];
  accentColor: string;
}

export const LEVELS: LevelConfig[] = [
  {
    levelNumber: 1,
    title: "The First Spark",
    subtitle: "Sanctuary Tutorial Trial",
    sigilsRewarded: [{ id: "spark", name: "Sigil of Spark", color: "#22D3EE" }],
    description:
      "Awaken your arcane resonance on the Floating Sanctuary. Master Shield, Ember Bolt, Astral Pulse, and Portal Invocation.",
    difficulty: "Tutorial",
    recommendedGestures: ["Open Palm", "Closed Fist", "Two Fingers", "Circular Sweep"],
    accentColor: "#22D3EE",
  },
  {
    levelNumber: 2,
    title: "The Enchanted Forest",
    subtitle: "Runes, Gates & Crystals",
    sigilsRewarded: [{ id: "verdant", name: "Sigil of Verdance", color: "#34D399" }],
    description:
      "Traverse the twilight woods, trigger elemental switches to unseal ancient gates, shield past wandering wisps, and gather energy crystals.",
    difficulty: "Explorer",
    recommendedGestures: ["Open Palm", "Closed Fist", "Two Fingers", "Circular Sweep"],
    accentColor: "#34D399",
  },
  {
    levelNumber: 3,
    title: "The Shadow Arena",
    subtitle: "The Umbral Warden",
    sigilsRewarded: [
      { id: "ember", name: "Sigil of Ember", color: "#F59E0B" },
      { id: "shadow", name: "Sigil of Shadow", color: "#A855F7" },
    ],
    description:
      "Read visual directional telegraphs to block incoming shadow lances, shatter dark armor with Astral Pulse, and defeat the Umbral Warden.",
    difficulty: "Combat",
    recommendedGestures: ["Open Palm", "Closed Fist", "Two Fingers", "Circular Sweep"],
    accentColor: "#A855F7",
  },
  {
    levelNumber: 4,
    title: "The Ancient Portal",
    subtitle: "Harmonic Convergence",
    sigilsRewarded: [{ id: "astral", name: "Sigil of Astral Harmony", color: "#FDE68A" }],
    description:
      "Restore the shattered Grand Portal by matching the glowing elemental pillar sequences while fending off void surges.",
    difficulty: "Mastery",
    recommendedGestures: ["Open Palm", "Closed Fist", "Two Fingers", "Circular Sweep"],
    accentColor: "#F59E0B",
  },
];

export const ALL_SIGILS = [
  { id: "spark", name: "Sigil of Spark", element: "Light", color: "#22D3EE", level: 1 },
  { id: "verdant", name: "Sigil of Verdance", element: "Nature", color: "#34D399", level: 2 },
  { id: "ember", name: "Sigil of Ember", element: "Flame", color: "#F59E0B", level: 3 },
  { id: "shadow", name: "Sigil of Shadow", element: "Umbra", color: "#A855F7", level: 3 },
  { id: "astral", name: "Sigil of Astral Harmony", element: "Aether", color: "#FDE68A", level: 4 },
];
