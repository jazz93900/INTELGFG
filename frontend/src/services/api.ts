import {
  AccessibilitySettings,
  GesturePreferences,
  PlayerProfile,
} from "../types";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:4000/api").replace(
  /\/$/,
  ""
);

const TOKEN_KEY = "signverse_jwt";
const GUEST_KEY = "signverse_guest_token";

export function getStoredAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) return { Authorization: `Bearer ${token}` };
  const guest = localStorage.getItem(GUEST_KEY);
  if (guest) return { "X-Guest-Token": guest };
  return {};
}

export function setAuthToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.removeItem(GUEST_KEY);
}

export function setGuestToken(guestToken: string) {
  localStorage.setItem(GUEST_KEY, guestToken);
  localStorage.removeItem(TOKEN_KEY);
}

export function clearAuthStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(GUEST_KEY);
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...getStoredAuthHeaders(),
      ...(init.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () =>
    apiFetch<{ status: string; database: string }>("/health"),

  createOrResumeGuest: (payload: {
    displayName?: string;
    avatarId?: string;
    existingGuestToken?: string;
  }) =>
    apiFetch<{ guestToken: string; profile: PlayerProfile }>("/auth/guest", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }) =>
    apiFetch<{ token: string; profile: PlayerProfile }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { emailOrUsername: string; password: string }) =>
    apiFetch<{ token: string; profile: PlayerProfile }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getProfile: () => apiFetch<{ profile: PlayerProfile }>("/profile"),

  updateProfile: (payload: { displayName?: string; avatarId?: string }) =>
    apiFetch<{ profile: PlayerProfile }>("/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  completeLevel: (
    levelNumber: number,
    payload: {
      score: number;
      durationSec: number;
      accuracy: number;
      avgResponseMs: number;
      spellsCast: number;
      assistedCount: number;
      stars?: number;
    }
  ) =>
    apiFetch<{ message: string; earnedSigils: string[]; profile: PlayerProfile }>(
      `/game/levels/${levelNumber}/complete`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  updateGesturePreferences: (payload: Partial<GesturePreferences>) =>
    apiFetch<{ gesturePrefs: GesturePreferences }>("/preferences/gestures", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  updateAccessibility: (payload: Partial<AccessibilitySettings>) =>
    apiFetch<{ accessibility: AccessibilitySettings }>("/preferences/accessibility", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  recordSessionStats: (payload: {
    levelNumber: number;
    score: number;
    gesturesAttempted: number;
    gesturesSucceeded: number;
    falseActivations: number;
    avgInferenceLatencyMs: number;
    avgResponseTimeMs: number;
    adaptiveInterventionsCount: number;
  }) =>
    apiFetch<{ statistics: PlayerProfile["statistics"] }>("/stats/session", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getLeaderboard: () =>
    apiFetch<{
      leaderboard: Array<{
        id: string;
        displayName: string;
        avatarId: string;
        totalScore: number;
        sigilsCollected: number;
        isGuest: boolean;
      }>;
    }>("/game/leaderboard"),
};
