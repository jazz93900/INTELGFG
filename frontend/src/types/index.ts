export type GestureId =
  | "open_palm"
  | "closed_fist"
  | "two_fingers"
  | "circular_motion"
  | "none";

export type SupportedGestureId = Exclude<GestureId, "none">;

export type GameActionId = "shield" | "attack" | "special" | "portal";

export type GestureMappings = Record<SupportedGestureId, GameActionId>;

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface GestureMovementVector {
  x: number; // -1 (left) to +1 (right)
  z: number; // -1 (forward) to +1 (backward)
  jump: boolean;
  palmX: number; // mirrored normalized screen X (0..1)
  palmY: number; // normalized screen Y (0..1)
  directionLabel: string;
}

export interface GestureFrameResult {
  gesture: GestureId;
  rawGesture: GestureId;
  confidence: number;
  landmarks: HandLandmark[];
  trailPoints: Array<{ x: number; y: number }>;
  inferenceLatencyMs: number;
  handDetected: boolean;
  timestamp: number;
  movement?: GestureMovementVector;
}

export interface GesturePreferences {
  mappings: GestureMappings;
  confidenceThreshold: number;
  smoothingFrames: number;
  sensitivity: number;
  calibrationDone: boolean;
}

export interface AccessibilitySettings {
  captionsEnabled: boolean;
  visualSoundIndicators: boolean;
  directionalIndicators: boolean;
  highContrast: boolean;
  textScale: number;
  animationIntensity: "full" | "reduced" | "minimal";
  extendedTiming: boolean;
  simplifiedMode: boolean;
  adaptiveAssistanceEnabled: boolean;
  keyboardFallbackEnabled: boolean;
}

export interface LevelCompletionRecord {
  id: string;
  levelNumber: number;
  levelName: string;
  completed: boolean;
  stars: number;
  bestScore: number;
  bestTimeSec: number;
  attempts: number;
  completedAt: string | null;
}

export interface PlayerScoreRecord {
  id: string;
  levelNumber: number;
  score: number;
  accuracy: number;
  avgResponseMs: number;
  spellsCast: number;
  assistedCount: number;
  durationSec: number;
  createdAt: string;
}

export interface GameplayStatistics {
  totalSessions: number;
  totalGesturesAttempted: number;
  totalGesturesSucceeded: number;
  totalFalseActivations: number;
  avgInferenceLatencyMs: number;
  avgResponseTimeMs: number;
  adaptiveInterventionsCount: number;
  recentHistory: Array<{
    label: string;
    score: number;
    accuracy: number;
    responseMs: number;
  }>;
}

export interface PlayerProfile {
  id: string;
  isGuest: boolean;
  guestToken?: string | null;
  displayName: string;
  avatarId: string;
  totalScore: number;
  sigilsCollected: number;
  user?: {
    id: string;
    username: string;
    email: string;
  } | null;
  progress?: {
    highestUnlockedLevel: number;
    sigilsUnlocked: string[];
    totalPlayTimeSec: number;
    lastPlayedLevel: number;
  } | null;
  completions?: LevelCompletionRecord[];
  scores?: PlayerScoreRecord[];
  gesturePrefs?: GesturePreferences | null;
  accessibility?: AccessibilitySettings | null;
  statistics?: GameplayStatistics | null;
}

export interface VisualCaption {
  id: string;
  type: "dialogue" | "sound" | "spell" | "danger" | "adaptive";
  text: string;
  direction?: "left" | "right" | "top" | "center";
  timestamp: number;
}

export interface AdaptiveIntervention {
  id: string;
  kind: "posture_guide" | "extend_timing" | "puzzle_hint" | "remap_suggestion";
  title: string;
  message: string;
  targetGesture?: SupportedGestureId;
  suggestedAction?: GameActionId;
  metricSummary: string;
  timestamp: number;
}

export const GESTURE_LABELS: Record<SupportedGestureId, { name: string; shortDesc: string }> = {
  open_palm: {
    name: "Open Palm",
    shortDesc: "Spread all five fingers toward the camera",
  },
  closed_fist: {
    name: "Closed Fist",
    shortDesc: "Curl all fingers firmly into a fist",
  },
  two_fingers: {
    name: "Two-Finger Focus",
    shortDesc: "Raise index and middle fingers, curl ring and pinky",
  },
  circular_motion: {
    name: "Circular Sweep",
    shortDesc: "Trace a smooth circle in the air with your hand",
  },
};

export const ACTION_LABELS: Record<
  GameActionId,
  { name: string; color: string; keyHint: string; description: string }
> = {
  shield: {
    name: "Arcane Shield",
    color: "#22D3EE",
    keyHint: "Space / 1",
    description: "Projects a protective barrier that blocks incoming shadow projectiles.",
  },
  attack: {
    name: "Ember Bolt",
    color: "#F59E0B",
    keyHint: "J / 2",
    description: "Fires a concentrated burst of arcane energy at targets, switches, and foes.",
  },
  special: {
    name: "Astral Pulse",
    color: "#A855F7",
    keyHint: "K / 3",
    description: "Unleashes a radial shockwave that shatters shadow armor and activates resonance runes.",
  },
  portal: {
    name: "Portal Invocation",
    color: "#38BDF8",
    keyHint: "L / 4",
    description: "Channels circular astral energy to awaken ancient portals and finish trials.",
  },
};
