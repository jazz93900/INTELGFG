import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Play,
  Sliders,
  UserPlus,
  Wand2,
} from "lucide-react";
import { GestureOverlay } from "../components/GestureOverlay";
import { HandDiagram } from "../components/HandDiagram";
import { useGame } from "../context/GameContext";
import { GESTURE_LABELS, GestureFrameResult, SupportedGestureId } from "../types";

export const PlayerSetupPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    accessibility,
    saveAccessibility,
    saveGesturePrefs,
    ensureGuestSession,
    registerUser,
    loginUser,
    logout,
  } = useGame();

  const [mode, setMode] = useState<"guest" | "register" | "login">("guest");
  const [guestName, setGuestName] = useState(profile?.displayName || "Arcane Traveler");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [calibratedGestures, setCalibratedGestures] = useState<
    Record<SupportedGestureId, boolean>
  >({
    open_palm: false,
    closed_fist: false,
    two_fingers: false,
    circular_motion: false,
  });

  const handleFrame = (frame: GestureFrameResult) => {
    if (frame.gesture !== "none") {
      const g = frame.gesture as SupportedGestureId;
      setCalibratedGestures((prev) => (prev[g] ? prev : { ...prev, [g]: true }));
    }
  };

  const allCalibrated = Object.values(calibratedGestures).every(Boolean);

  const handleCompleteCalibration = async () => {
    await saveGesturePrefs({ calibrationDone: true });
    setAuthMsg("Calibration saved to your profile!");
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMsg(null);
    setSubmitting(true);
    try {
      if (mode === "guest") {
        await ensureGuestSession(guestName.trim() || "Arcane Traveler");
        setAuthMsg("Guest spellcaster profile ready!");
      } else if (mode === "register") {
        await registerUser(username, email, password);
        setAuthMsg("Account created and signed in!");
      } else {
        await loginUser(email || username, password);
        setAuthMsg("Signed in successfully!");
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Player Setup & Gesture Calibration
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Play immediately as a guest or sign in, tune accessibility, and test
            your gestures before entering the realm.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/lobby")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-arcane-cyan hover:brightness-110"
        >
          <Play className="h-4 w-4" />
          <span>Continue to Game Lobby</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Account / Guest & Quick Accessibility */}
        <div className="space-y-6 lg:col-span-5">
          <div className="arcane-panel rounded-2xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">
                Spellcaster Identity
              </h2>
              {profile && !profile.isGuest && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-midnight-950/90 p-1">
              {(
                [
                  { id: "guest", label: "Guest Play", icon: Wand2 },
                  { id: "register", label: "Register", icon: UserPlus },
                  { id: "login", label: "Sign In", icon: LogIn },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMode(id);
                    setAuthError(null);
                    setAuthMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mode === id
                      ? "bg-violet-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {mode === "guest" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Display Name (Anonymous Guest Session)
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    minLength={2}
                    maxLength={40}
                    className="w-full rounded-xl border border-slate-700 bg-midnight-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    placeholder="Arcane Traveler"
                  />
                </div>
              )}

              {mode === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-midnight-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                      placeholder="AstralMage"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-midnight-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                      placeholder="mage@example.com"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-midnight-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {mode === "login" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Email or Username
                    </label>
                    <input
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-midnight-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-midnight-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {authError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                  {authError}
                </p>
              )}
              {authMsg && (
                <p className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
                  {authMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
              >
                {submitting
                  ? "Saving..."
                  : mode === "guest"
                  ? "Save Guest Name"
                  : mode === "register"
                  ? "Create Account"
                  : "Sign In"}
              </button>
            </form>
          </div>

          {/* Quick Accessibility Setup */}
          <div className="arcane-panel rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-arcane-cyan" />
              <h2 className="font-display text-xl font-bold text-white">
                Quick Accessibility Setup
              </h2>
            </div>

            {(
              [
                ["captionsEnabled", "Visual Dialogue & Event Captions"],
                ["visualSoundIndicators", "Visual Sound & Hit Badges"],
                ["directionalIndicators", "Directional Attack Indicators"],
                ["extendedTiming", "Extended Reaction Windows (+35%)"],
                ["adaptiveAssistanceEnabled", "AI Adaptive Assistance"],
                ["highContrast", "High-Contrast Visual Mode"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-midnight-950/80 px-3.5 py-2.5 text-sm"
              >
                <span className="text-slate-200">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(accessibility[key])}
                  onChange={(e) => void saveAccessibility({ [key]: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Right Column: Camera Setup & Calibration Wizard */}
        <div className="space-y-6 lg:col-span-7">
          <GestureOverlay active onFrameResult={handleFrame} />

          <div className="arcane-panel rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Pre-Flight Gesture Calibration Checklist
                </h2>
                <p className="text-xs text-slate-400">
                  Perform each gesture once in front of your webcam to verify tracking (or skip anytime and use keyboard controls).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCompleteCalibration()}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  allCalibrated
                    ? "bg-emerald-500 text-slate-950"
                    : "border border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                }`}
              >
                {allCalibrated ? "All Verified — Save Calibration" : "Mark Calibration Ready"}
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(Object.keys(GESTURE_LABELS) as SupportedGestureId[]).map((g) => {
                const done = calibratedGestures[g];
                return (
                  <div
                    key={g}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${
                      done
                        ? "border-emerald-400/60 bg-emerald-950/30"
                        : "border-slate-800 bg-midnight-950/80"
                    }`}
                  >
                    <HandDiagram gesture={g} size={52} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-white">
                          {GESTURE_LABELS[g].name}
                        </span>
                        {done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {GESTURE_LABELS[g].shortDesc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
