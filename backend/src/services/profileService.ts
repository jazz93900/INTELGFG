import crypto from "node:crypto";
import { prisma } from "../db/prisma.js";

export const DEFAULT_GESTURE_MAPPINGS = {
  open_palm: "shield",
  closed_fist: "attack",
  two_fingers: "special",
  circular_motion: "portal",
};

export const LEVEL_NAMES: Record<number, string> = {
  1: "The First Spark",
  2: "The Enchanted Forest",
  3: "The Shadow Arena",
  4: "The Ancient Portal",
};

export const LEVEL_SIGILS: Record<number, string[]> = {
  1: ["spark"],
  2: ["verdant"],
  3: ["ember", "shadow"],
  4: ["astral"],
};

export async function createFullProfile(params: {
  userId?: string;
  isGuest: boolean;
  displayName: string;
  avatarId?: string;
}) {
  const guestToken = params.isGuest ? `guest_${crypto.randomBytes(16).toString("hex")}` : null;

  return prisma.playerProfile.create({
    data: {
      userId: params.userId ?? null,
      guestToken,
      isGuest: params.isGuest,
      displayName: params.displayName,
      avatarId: params.avatarId || "astral-mage",
      progress: {
        create: {
          highestUnlockedLevel: 1,
          sigilsUnlocked: [],
          totalPlayTimeSec: 0,
          lastPlayedLevel: 1,
        },
      },
      gesturePrefs: {
        create: {
          mappings: DEFAULT_GESTURE_MAPPINGS,
          confidenceThreshold: 0.68,
          smoothingFrames: 4,
          sensitivity: 1.0,
          calibrationDone: false,
        },
      },
      accessibility: {
        create: {
          captionsEnabled: true,
          visualSoundIndicators: true,
          directionalIndicators: true,
          highContrast: false,
          textScale: 1.0,
          animationIntensity: "full",
          extendedTiming: false,
          simplifiedMode: false,
          adaptiveAssistanceEnabled: true,
          keyboardFallbackEnabled: true,
        },
      },
      statistics: {
        create: {
          totalSessions: 0,
          totalGesturesAttempted: 0,
          totalGesturesSucceeded: 0,
          totalFalseActivations: 0,
          avgInferenceLatencyMs: 0,
          avgResponseTimeMs: 0,
          adaptiveInterventionsCount: 0,
          recentHistory: [],
        },
      },
    },
    include: {
      progress: true,
      completions: { orderBy: { levelNumber: "asc" } },
      gesturePrefs: true,
      accessibility: true,
      statistics: true,
    },
  });
}

export async function getHydratedProfile(profileId: string) {
  return prisma.playerProfile.findUnique({
    where: { id: profileId },
    include: {
      user: {
        select: { id: true, username: true, email: true, createdAt: true },
      },
      progress: true,
      completions: { orderBy: { levelNumber: "asc" } },
      scores: { orderBy: { createdAt: "desc" }, take: 20 },
      gesturePrefs: true,
      accessibility: true,
      statistics: true,
    },
  });
}
