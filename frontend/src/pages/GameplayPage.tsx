import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Heart,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { soundEngine } from "../audio/SoundEngine";
import { AdaptiveEngine } from "../ai/AdaptiveEngine";
import { AdaptiveInsightBanner } from "../components/AdaptiveInsightBanner";
import { CaptionBanner } from "../components/CaptionBanner";
import { GestureOverlay } from "../components/GestureOverlay";
import { useGame } from "../context/GameContext";
import { LEVELS } from "../game/levelData";
import {
  DirectionalThreat,
  HudSnapshot,
  LevelCompletionSummary,
} from "../game/scenes/BaseLevelScene";
import { SignverseGameController } from "../game/SignverseGame";
import {
  ACTION_LABELS,
  AdaptiveIntervention,
  GameActionId,
  GestureMovementVector,
  SupportedGestureId,
  VisualCaption,
} from "../types";

export const GameplayPage: React.FC = () => {
  const { levelId } = useParams();
  const navigate = useNavigate();
  const parsedLevel = Math.min(4, Math.max(1, Number(levelId) || 1));

  const {
    accessibility,
    gesturePrefs,
    saveAccessibility,
    saveGesturePrefs,
    submitLevelCompletion,
  } = useGame();

  const phaserMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SignverseGameController | null>(null);
  const adaptiveRef = useRef<AdaptiveEngine>(new AdaptiveEngine(accessibility.adaptiveAssistanceEnabled));
  const latencySamplesRef = useRef<number[]>([]);

  const [paused, setPaused] = useState(false);
  const [victory, setVictory] = useState<LevelCompletionSummary | null>(null);
  const [gameOverScore, setGameOverScore] = useState<number | null>(null);
  const [captions, setCaptions] = useState<VisualCaption[]>([]);
  const [activeThreat, setActiveThreat] = useState<DirectionalThreat | null>(null);
  const [intervention, setIntervention] = useState<AdaptiveIntervention | null>(null);
  const [savingResult, setSavingResult] = useState(false);
  const [audioPrefs, setAudioPrefs] = useState(soundEngine.getPrefs());

  useEffect(() => {
    return soundEngine.subscribe(setAudioPrefs);
  }, []);

  const [hud, setHud] = useState<HudSnapshot>({
    levelNumber: parsedLevel,
    levelTitle: LEVELS[parsedLevel - 1]?.title ?? "Trial",
    health: 100,
    maxHealth: 100,
    energy: 100,
    maxEnergy: 100,
    score: 0,
    combo: 0,
    elapsedSec: 0,
    objectives: [],
    shieldActive: false,
    lastSpell: null,
  });

  const gestureForAction = useCallback(
    (action: GameActionId): SupportedGestureId => {
      const found = (Object.entries(gesturePrefs.mappings) as Array<[SupportedGestureId, GameActionId]>).find(
        ([, act]) => act === action
      );
      return found?.[0] ?? "open_palm";
    },
    [gesturePrefs.mappings]
  );

  // Sync AdaptiveEngine callback and enabled state
  useEffect(() => {
    adaptiveRef.current.setEnabled(accessibility.adaptiveAssistanceEnabled);
    adaptiveRef.current.setCallback((item) => {
      setIntervention(item);
      if (item.kind === "extend_timing") {
        void saveAccessibility({ extendedTiming: true });
      }
    });
  }, [accessibility.adaptiveAssistanceEnabled, saveAccessibility]);

  // Mount 3D Three.js Game Scene
  useEffect(() => {
    if (!phaserMountRef.current) return;

    setVictory(null);
    setGameOverScore(null);
    setPaused(false);
    setCaptions([]);
    setIntervention(null);
    latencySamplesRef.current = [];
    adaptiveRef.current.resetSession();

    const controller = new SignverseGameController(
      phaserMountRef.current,
      parsedLevel,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onCaption: (cap) => {
          setCaptions((prev) => [...prev.slice(-4), cap]);
        },
        onThreat: (thr) => {
          setActiveThreat(thr);
          window.setTimeout(() => {
            setActiveThreat((curr) => (curr?.id === thr.id ? null : curr));
          }, 1250);
        },
        onPuzzleStall: (lvl, hint) => {
          adaptiveRef.current.recordPuzzleStall(lvl, hint);
        },
        onActionExpectationResult: (expectedAction, success, responseMs) => {
          const expectedGesture = gestureForAction(expectedAction);
          if (success) {
            adaptiveRef.current.recordSuccess(expectedGesture, responseMs);
          } else {
            adaptiveRef.current.recordMiss(expectedGesture, undefined, gesturePrefs.mappings);
          }
        },
        onLevelComplete: async (summary) => {
          setVictory(summary);
          setSavingResult(true);
          const snap = adaptiveRef.current.getSnapshot();
          const samples = latencySamplesRef.current;
          const avgLat =
            samples.length > 0
              ? samples.reduce((a, b) => a + b, 0) / samples.length
              : 0;
          const accuracy =
            snap.gesturesAttempted > 0
              ? Number(((snap.gesturesSucceeded / snap.gesturesAttempted) * 100).toFixed(1))
              : 100;

          await submitLevelCompletion(summary.levelNumber, {
            score: summary.score,
            durationSec: summary.durationSec,
            accuracy,
            avgResponseMs: snap.avgResponseMs || 550,
            spellsCast: summary.spellsCast,
            assistedCount: snap.interventionsTriggered,
            stars: summary.stars,
            gesturesAttempted: Math.max(summary.spellsCast, snap.gesturesAttempted),
            gesturesSucceeded: Math.max(summary.spellsCast, snap.gesturesSucceeded),
            falseActivations: snap.falseActivations,
            avgInferenceLatencyMs: Number(avgLat.toFixed(2)),
          });
          setSavingResult(false);
        },
        onGameOver: (finalScore) => {
          setGameOverScore(finalScore);
        },
      },
      accessibility
    );

    controllerRef.current = controller;

    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedLevel]);

  // Push live accessibility updates into running 3D scene
  useEffect(() => {
    controllerRef.current?.updateAccessibility(accessibility);
  }, [accessibility]);

  // Keyboard Fallback Controls (Space/1, J/2, K/3, L/4, P/Esc pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === "Escape" || e.key.toLowerCase() === "p") {
        setPaused((prev) => {
          const next = !prev;
          if (next) controllerRef.current?.pause();
          else controllerRef.current?.resume();
          return next;
        });
        return;
      }

      if (!accessibility.keyboardFallbackEnabled) return;

      const k = e.key.toLowerCase();
      if (e.code === "Space" || k === "1") {
        e.preventDefault();
        controllerRef.current?.triggerAction("shield");
      } else if (k === "j" || k === "2") {
        controllerRef.current?.triggerAction("attack");
      } else if (k === "k" || k === "3") {
        controllerRef.current?.triggerAction("special");
      } else if (k === "l" || k === "4") {
        controllerRef.current?.triggerAction("portal");
      } else if (k === "e" || e.key === "Shift") {
        controllerRef.current?.triggerJump();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [accessibility.keyboardFallbackEnabled]);

  const handleTogglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      if (next) controllerRef.current?.pause();
      else controllerRef.current?.resume();
      return next;
    });
  };

  const handleRestart = () => {
    setVictory(null);
    setGameOverScore(null);
    setPaused(false);
    setCaptions([]);
    setIntervention(null);
    adaptiveRef.current.resetSession();
    controllerRef.current?.restart();
  };

  const handleGestureAction = useCallback((action: GameActionId) => {
    controllerRef.current?.triggerAction(action);
  }, []);

  const handleGestureMovement = useCallback((movement: GestureMovementVector) => {
    controllerRef.current?.setGestureMovement(movement);
  }, []);

  const handleLatencySample = useCallback((ms: number) => {
    if (latencySamplesRef.current.length < 150) {
      latencySamplesRef.current.push(ms);
    }
  }, []);

  const levelMeta = LEVELS[parsedLevel - 1];

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-6">
      {/* Top Action Bar */}
      <div className="arcane-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/lobby")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Lobby</span>
          </button>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-arcane-cyan">
              Level {parsedLevel} • {levelMeta?.difficulty}
            </span>
            <h1 className="font-display text-lg font-bold text-white">
              {hud.levelTitle}
            </h1>
          </div>
        </div>

        {/* Status Bars: Health, Energy, Score */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-rose-400" />
            <div className="w-28">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-300">HP</span>
                <span className="font-mono text-white">{hud.health}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all"
                  style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-cyan-400" />
            <div className="w-28">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-300">Mana</span>
                <span className="font-mono text-white">{hud.energy}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-violet-400 transition-all"
                  style={{ width: `${(hud.energy / hud.maxEnergy) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-center">
            <span className="block text-[10px] uppercase text-amber-200">Score</span>
            <span className="font-display text-base font-bold text-white">
              {hud.score}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.setBgmEnabled(!audioPrefs.bgmEnabled);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                audioPrefs.bgmEnabled && !audioPrefs.muted
                  ? "border-violet-500/50 bg-violet-500/15 text-violet-200 hover:border-violet-400"
                  : "border-slate-700 bg-slate-900/90 text-slate-400 hover:text-white"
              }`}
              title="Toggle background music"
            >
              <Music className="h-3.5 w-3.5" />
              <span>BGM</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                const nextSfx = !audioPrefs.sfxEnabled;
                soundEngine.setSfxEnabled(nextSfx);
                if (nextSfx && !audioPrefs.muted) soundEngine.playSfx("ui");
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                audioPrefs.sfxEnabled && !audioPrefs.muted
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:border-cyan-400"
                  : "border-slate-700 bg-slate-900/90 text-slate-400 hover:text-white"
              }`}
              title="Toggle sound effects"
            >
              {audioPrefs.sfxEnabled && !audioPrefs.muted ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>SFX</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-white hover:border-cyan-400"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{paused ? "Resume" : "Pause"}</span>
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-white hover:border-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Arena + Gesture Sidebar */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* 3D WebGL Interactive Arena Canvas */}
        <div className="space-y-3 lg:col-span-8">
          <div className="relative overflow-hidden rounded-2xl border border-violet-500/40 bg-midnight-950 shadow-arcane-violet">
            <div ref={phaserMountRef} className="aspect-video w-full" />

            <CaptionBanner captions={captions} activeThreat={activeThreat} />

            {/* Pause Overlay */}
            {paused && !victory && gameOverScore === null && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-midnight-950/80 backdrop-blur-sm">
                <div className="arcane-panel w-full max-w-sm rounded-2xl p-6 text-center space-y-4">
                  <h2 className="font-display text-2xl font-bold text-white">Trial Paused</h2>
                  <p className="text-xs text-slate-300">
                    Take a breath, recalibrate your stance, or adjust settings anytime.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950"
                    >
                      Resume Trial
                    </button>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-white"
                    >
                      Restart Level
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/lobby")}
                      className="rounded-xl border border-slate-800 py-2 text-xs text-slate-400 hover:text-white"
                    >
                      Return to Lobby
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Victory Modal */}
            {victory && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-midnight-950/85 backdrop-blur-md p-4">
                <div className="arcane-panel w-full max-w-md rounded-3xl border-amber-400/50 p-6 text-center space-y-4 shadow-arcane-gold">
                  <Trophy className="mx-auto h-12 w-12 text-amber-300" />
                  <h2 className="font-display text-2xl font-bold text-white">
                    Trial Completed!
                  </h2>
                  <p className="text-sm text-cyan-200">
                    Earned:{" "}
                    <strong>
                      {levelMeta?.sigilsRewarded.map((s) => s.name).join(" & ")}
                    </strong>
                  </p>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-midnight-950/80 p-3 text-xs">
                    <div>
                      <span className="text-slate-400">Score</span>
                      <p className="font-display text-lg font-bold text-white">{victory.score}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Time</span>
                      <p className="font-display text-lg font-bold text-white">{victory.durationSec}s</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Spells</span>
                      <p className="font-display text-lg font-bold text-white">{victory.spellsCast}</p>
                    </div>
                  </div>
                  {savingResult && (
                    <p className="text-xs text-slate-400">Persisting progress to database...</p>
                  )}
                  <div className="flex flex-wrap justify-center gap-3 pt-1">
                    {parsedLevel < 4 ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/play/${parsedLevel + 1}`)}
                        className="rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-5 py-2.5 text-sm font-bold text-white"
                      >
                        Next Level →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate("/dashboard")}
                        className="rounded-xl bg-gradient-to-r from-amber-500 to-violet-600 px-5 py-2.5 text-sm font-bold text-white"
                      >
                        View Victory Dashboard
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate("/lobby")}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
                    >
                      Lobby
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Game Over Modal */}
            {gameOverScore !== null && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-midnight-950/85 backdrop-blur-md p-4">
                <div className="arcane-panel w-full max-w-sm rounded-3xl border-rose-500/50 p-6 text-center space-y-4">
                  <h2 className="font-display text-2xl font-bold text-rose-200">
                    Astral Energy Depleted
                  </h2>
                  <p className="text-sm text-slate-300">
                    Final Trial Score: <strong className="text-white">{gameOverScore}</strong>.
                    Try enabling Extended Timing if you want extra time to shield!
                  </p>
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950"
                    >
                      Retry Trial
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/lobby")}
                      className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-white"
                    >
                      Lobby
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Adaptive AI Insight Banner */}
          <AdaptiveInsightBanner
            intervention={intervention}
            onDismiss={() => setIntervention(null)}
            onApplyRemapOrCalibrate={() => {
              void saveGesturePrefs({
                confidenceThreshold: Math.max(0.55, gesturePrefs.confidenceThreshold - 0.06),
              });
              setIntervention(null);
            }}
          />

          {/* Interactive Mouse / Touch / Keyboard Spell Bar */}
          <div className="arcane-panel grid grid-cols-2 gap-2.5 rounded-2xl p-3 sm:grid-cols-4">
            {(["shield", "attack", "special", "portal"] as GameActionId[]).map((action) => {
              const info = ACTION_LABELS[action];
              const isActive = hud.lastSpell === action;
              return (
                <button
                  key={action}
                  type="button"
                  onClick={() => controllerRef.current?.triggerAction(action)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition active:scale-95 ${
                    isActive
                      ? "border-cyan-400 bg-cyan-500/15"
                      : "border-slate-800 bg-midnight-950/85 hover:border-violet-400/50"
                  }`}
                >
                  <div>
                    <span
                      className="block text-xs font-bold"
                      style={{ color: info.color }}
                    >
                      {info.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Key: {info.keyHint}
                    </span>
                  </div>
                  {action === "shield" ? (
                    <Shield className="h-4 w-4 text-cyan-300" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-amber-300" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Sidebar: Live Gesture Overlay + Objectives */}
        <div className="space-y-4 lg:col-span-4">
          <GestureOverlay
            active={!paused && !victory && gameOverScore === null}
            compact
            onGestureAction={handleGestureAction}
            onMovementChange={handleGestureMovement}
            onLatencySample={handleLatencySample}
          />

          {/* Trial Objectives Checklist */}
          <div className="arcane-panel rounded-2xl p-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-amber-200">
              Trial Objectives
            </h2>
            <ul className="mt-3 space-y-2.5">
              {hud.objectives.map((obj) => (
                <li
                  key={obj.id}
                  className={`flex items-start gap-2 text-xs ${
                    obj.completed ? "text-emerald-300 line-through opacity-80" : "text-slate-200"
                  }`}
                >
                  {obj.completed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                  )}
                  <span>{obj.label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
              Move with <kbd className="rounded bg-slate-800 px-1">W A S D</kbd> /{" "}
              <kbd className="rounded bg-slate-800 px-1">Arrows</kbd> or{" "}
              <span className="text-cyan-300">Palm Position</span> • Jump with{" "}
              <kbd className="rounded bg-slate-800 px-1">E</kbd> or{" "}
              <span className="text-amber-300">Thumbs-Up</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
