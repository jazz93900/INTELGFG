import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { EngineBackendType } from "../ai/GestureInferenceEngine";
import {
  api,
  clearAuthStorage,
  getStoredAuthHeaders,
  setAuthToken,
  setGuestToken,
} from "../services/api";
import {
  AccessibilitySettings,
  GesturePreferences,
  PlayerProfile,
} from "../types";

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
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
};

export const DEFAULT_GESTURE_PREFS: GesturePreferences = {
  mappings: {
    open_palm: "shield",
    closed_fist: "attack",
    two_fingers: "special",
    circular_motion: "portal",
  },
  confidenceThreshold: 0.68,
  smoothingFrames: 4,
  sensitivity: 1.0,
  calibrationDone: false,
};

interface GameContextValue {
  profile: PlayerProfile | null;
  loading: boolean;
  apiOnline: boolean;
  apiError: string | null;
  accessibility: AccessibilitySettings;
  gesturePrefs: GesturePreferences;
  inferenceBackend: EngineBackendType;
  setInferenceBackend: (b: EngineBackendType) => void;
  ensureGuestSession: (displayName?: string) => Promise<PlayerProfile | null>;
  registerUser: (username: string, email: string, password: string) => Promise<void>;
  loginUser: (emailOrUsername: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  saveAccessibility: (patch: Partial<AccessibilitySettings>) => Promise<void>;
  saveGesturePrefs: (patch: Partial<GesturePreferences>) => Promise<void>;
  submitLevelCompletion: (
    levelNumber: number,
    payload: {
      score: number;
      durationSec: number;
      accuracy: number;
      avgResponseMs: number;
      spellsCast: number;
      assistedCount: number;
      stars?: number;
      gesturesAttempted: number;
      gesturesSucceeded: number;
      falseActivations: number;
      avgInferenceLatencyMs: number;
    }
  ) => Promise<void>;
}

const GameContext = createContext<GameContextValue | undefined>(undefined);

const LOCAL_PROFILE_CACHE = "signverse_local_profile_v1";

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [inferenceBackend, setInferenceBackend] = useState<EngineBackendType>("mediapipe-browser");

  const accessibility: AccessibilitySettings = {
    ...DEFAULT_ACCESSIBILITY,
    ...(profile?.accessibility ?? {}),
  };

  const gesturePrefs: GesturePreferences = {
    ...DEFAULT_GESTURE_PREFS,
    ...(profile?.gesturePrefs ?? {}),
    mappings: {
      ...DEFAULT_GESTURE_PREFS.mappings,
      ...(profile?.gesturePrefs?.mappings ?? {}),
    },
  };

  // Apply root accessibility styles (high contrast & text scale)
  useEffect(() => {
    const root = document.documentElement;
    if (accessibility.highContrast) {
      root.classList.add("high-contrast");
    } else {
      root.classList.remove("high-contrast");
    }
    root.style.fontSize = `${Math.round(accessibility.textScale * 16)}px`;
  }, [accessibility.highContrast, accessibility.textScale]);

  const persistLocalCache = (p: PlayerProfile) => {
    try {
      localStorage.setItem(LOCAL_PROFILE_CACHE, JSON.stringify(p));
    } catch {
      // ignore storage quota errors
    }
  };

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getStoredAuthHeaders();
      if (Object.keys(headers).length > 0) {
        const { profile: loaded } = await api.getProfile();
        setProfile(loaded);
        persistLocalCache(loaded);
        setApiOnline(true);
        setApiError(null);
      } else {
        const existingGuest = localStorage.getItem("signverse_guest_token") || undefined;
        const { guestToken, profile: created } = await api.createOrResumeGuest({
          displayName: "Arcane Traveler",
          existingGuestToken: existingGuest,
        });
        setGuestToken(guestToken);
        setProfile(created);
        persistLocalCache(created);
        setApiOnline(true);
        setApiError(null);
      }
    } catch (err) {
      // If stored token expired or backend is offline, fall back gracefully
      const cached = localStorage.getItem(LOCAL_PROFILE_CACHE);
      if (cached) {
        try {
          setProfile(JSON.parse(cached) as PlayerProfile);
        } catch {
          // ignore
        }
      }
      setApiOnline(false);
      setApiError(
        err instanceof Error ? err.message : "Backend API unreachable — running in local session mode."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const ensureGuestSession = async (displayName?: string): Promise<PlayerProfile | null> => {
    try {
      const existingGuest = localStorage.getItem("signverse_guest_token") || undefined;
      const { guestToken, profile: p } = await api.createOrResumeGuest({
        displayName,
        existingGuestToken: existingGuest,
      });
      setGuestToken(guestToken);
      if (displayName && p.displayName !== displayName) {
        const updated = await api.updateProfile({ displayName });
        setProfile(updated.profile);
        persistLocalCache(updated.profile);
        return updated.profile;
      }
      setProfile(p);
      persistLocalCache(p);
      setApiOnline(true);
      setApiError(null);
      return p;
    } catch (err) {
      setApiOnline(false);
      setApiError(err instanceof Error ? err.message : "Could not reach API");
      return profile;
    }
  };

  const registerUser = async (username: string, email: string, password: string) => {
    const { token, profile: p } = await api.register({
      username,
      email,
      password,
      displayName: username,
    });
    setAuthToken(token);
    setProfile(p);
    persistLocalCache(p);
    setApiOnline(true);
    setApiError(null);
  };

  const loginUser = async (emailOrUsername: string, password: string) => {
    const { token, profile: p } = await api.login({ emailOrUsername, password });
    setAuthToken(token);
    setProfile(p);
    persistLocalCache(p);
    setApiOnline(true);
    setApiError(null);
  };

  const logout = async () => {
    clearAuthStorage();
    localStorage.removeItem(LOCAL_PROFILE_CACHE);
    await bootstrap();
  };

  const refreshProfile = async () => {
    const { profile: p } = await api.getProfile();
    setProfile(p);
    persistLocalCache(p);
    setApiOnline(true);
  };

  const saveAccessibility = async (patch: Partial<AccessibilitySettings>) => {
    const merged: AccessibilitySettings = { ...accessibility, ...patch };
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, accessibility: merged };
      persistLocalCache(next);
      return next;
    });

    try {
      const { accessibility: saved } = await api.updateAccessibility(patch);
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, accessibility: saved };
        persistLocalCache(next);
        return next;
      });
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  };

  const saveGesturePrefs = async (patch: Partial<GesturePreferences>) => {
    const merged: GesturePreferences = {
      ...gesturePrefs,
      ...patch,
      mappings: { ...gesturePrefs.mappings, ...(patch.mappings ?? {}) },
    };
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, gesturePrefs: merged };
      persistLocalCache(next);
      return next;
    });

    try {
      const { gesturePrefs: saved } = await api.updateGesturePreferences(patch);
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, gesturePrefs: saved };
        persistLocalCache(next);
        return next;
      });
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  };

  const submitLevelCompletion: GameContextValue["submitLevelCompletion"] = async (
    levelNumber,
    payload
  ) => {
    try {
      const res = await api.completeLevel(levelNumber, {
        score: payload.score,
        durationSec: payload.durationSec,
        accuracy: payload.accuracy,
        avgResponseMs: payload.avgResponseMs,
        spellsCast: payload.spellsCast,
        assistedCount: payload.assistedCount,
        stars: payload.stars,
      });

      await api.recordSessionStats({
        levelNumber,
        score: payload.score,
        gesturesAttempted: payload.gesturesAttempted,
        gesturesSucceeded: payload.gesturesSucceeded,
        falseActivations: payload.falseActivations,
        avgInferenceLatencyMs: payload.avgInferenceLatencyMs,
        avgResponseTimeMs: payload.avgResponseMs,
        adaptiveInterventionsCount: payload.assistedCount,
      });

      const { profile: refreshed } = await api.getProfile();
      setProfile(refreshed ?? res.profile);
      persistLocalCache(refreshed ?? res.profile);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  };

  return (
    <GameContext.Provider
      value={{
        profile,
        loading,
        apiOnline,
        apiError,
        accessibility,
        gesturePrefs,
        inferenceBackend,
        setInferenceBackend,
        ensureGuestSession,
        registerUser,
        loginUser,
        logout,
        refreshProfile,
        saveAccessibility,
        saveGesturePrefs,
        submitLevelCompletion,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
