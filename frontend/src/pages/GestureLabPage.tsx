import React, { useState } from "react";
import { Check, Cpu, RotateCcw, Sparkles } from "lucide-react";
import { GestureOverlay } from "../components/GestureOverlay";
import { HandDiagram } from "../components/HandDiagram";
import { useGame } from "../context/GameContext";
import {
  ACTION_LABELS,
  GameActionId,
  GESTURE_LABELS,
  GestureFrameResult,
  GestureMappings,
  SupportedGestureId,
} from "../types";

export const GestureLabPage: React.FC = () => {
  const {
    gesturePrefs,
    saveGesturePrefs,
    inferenceBackend,
    setInferenceBackend,
  } = useGame();

  const [lastSpellTest, setLastSpellTest] = useState<string>("Perform any gesture to test Spell Trigger!");
  const [savedNotice, setSavedNotice] = useState(false);

  const handleAction = (action: GameActionId, frame: GestureFrameResult) => {
    setLastSpellTest(
      `Cast ${ACTION_LABELS[action].name} (${Math.round(frame.confidence * 100)}% confidence, ${frame.inferenceLatencyMs.toFixed(1)} ms)`
    );
  };

  const handleMappingChange = async (
    gesture: SupportedGestureId,
    action: GameActionId
  ) => {
    const nextMappings: GestureMappings = {
      ...gesturePrefs.mappings,
      [gesture]: action,
    };
    await saveGesturePrefs({ mappings: nextMappings });
    flashSaved();
  };

  const handleResetDefaults = async () => {
    await saveGesturePrefs({
      mappings: {
        open_palm: "shield",
        closed_fist: "attack",
        two_fingers: "special",
        circular_motion: "portal",
      },
      confidenceThreshold: 0.68,
      smoothingFrames: 4,
      sensitivity: 1.0,
    });
    flashSaved();
  };

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Gesture Laboratory
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Inspect live 21-point hand landmarks, tune confidence & smoothing,
            customize spell mappings, and switch between Browser & local Intel
            OpenVINO inference engines.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              Saved to Profile
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleResetDefaults()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Camera & Landmark Studio */}
        <div className="space-y-4 lg:col-span-6">
          <GestureOverlay active onGestureAction={handleAction} />

          <div className="arcane-panel flex items-center gap-3 rounded-2xl p-4">
            <Sparkles className="h-5 w-5 shrink-0 text-arcane-amber" />
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Spell Trigger Sandbox
              </span>
              <p className="text-sm font-semibold text-cyan-200">{lastSpellTest}</p>
            </div>
          </div>

          {/* Modular Inference Engine Selector */}
          <div className="arcane-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-arcane-cyan" />
              <h2 className="font-display text-lg font-bold text-white">
                Inference Backend Abstraction
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Select browser-native MediaPipe inference or connect to the
              modular local Intel OpenVINO service (auto-falls back to browser
              if local service is offline).
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setInferenceBackend("mediapipe-browser")}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  inferenceBackend === "mediapipe-browser"
                    ? "border-cyan-400 bg-cyan-500/15 text-white"
                    : "border-slate-800 bg-midnight-950/70 text-slate-400"
                }`}
              >
                <p className="font-bold">MediaPipe Browser</p>
                <p className="mt-0.5 text-[11px] opacity-80">WebGL / WASM client inference</p>
              </button>
              <button
                type="button"
                onClick={() => setInferenceBackend("openvino-local")}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  inferenceBackend === "openvino-local"
                    ? "border-amber-400 bg-amber-500/15 text-white"
                    : "border-slate-800 bg-midnight-950/70 text-slate-400"
                }`}
              >
                <p className="font-bold">Intel OpenVINO Local</p>
                <p className="mt-0.5 text-[11px] opacity-80">localhost:8001 (CPU/iGPU bridge)</p>
              </button>
            </div>
          </div>
        </div>

        {/* Custom Gesture Mapping & Tuning */}
        <div className="space-y-6 lg:col-span-6">
          <div className="arcane-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-white">
              Custom Gesture-to-Spell Mappings
            </h2>
            <p className="text-xs text-slate-400">
              Tailor each custom game gesture to whichever spell action feels
              most comfortable.
            </p>

            <div className="space-y-3">
              {(Object.keys(GESTURE_LABELS) as SupportedGestureId[]).map((g) => (
                <div
                  key={g}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-midnight-950/85 p-3"
                >
                  <div className="flex items-center gap-3">
                    <HandDiagram gesture={g} size={48} />
                    <div>
                      <p className="text-sm font-bold text-white">
                        {GESTURE_LABELS[g].name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {GESTURE_LABELS[g].shortDesc}
                      </p>
                    </div>
                  </div>

                  <select
                    value={gesturePrefs.mappings[g]}
                    onChange={(e) =>
                      void handleMappingChange(g, e.target.value as GameActionId)
                    }
                    className="rounded-lg border border-violet-500/40 bg-midnight-900 px-3 py-2 text-xs font-semibold text-cyan-200 focus:border-cyan-400 focus:outline-none"
                    aria-label={`Mapped spell for ${GESTURE_LABELS[g].name}`}
                  >
                    {(Object.keys(ACTION_LABELS) as GameActionId[]).map((act) => (
                      <option key={act} value={act}>
                        {ACTION_LABELS[act].name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Recognition Threshold & Temporal Smoothing */}
          <div className="arcane-panel rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-xl font-bold text-white">
              AI Recognition Sensitivity & Smoothing
            </h2>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Confidence Threshold</span>
                <span className="font-mono text-cyan-300">
                  {Math.round(gesturePrefs.confidenceThreshold * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.45}
                max={0.9}
                step={0.01}
                value={gesturePrefs.confidenceThreshold}
                onChange={(e) => {
                  void saveGesturePrefs({ confidenceThreshold: Number(e.target.value) });
                  flashSaved();
                }}
                className="w-full accent-cyan-400"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Higher thresholds reduce accidental casts; lower thresholds make activation easier.
              </p>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Temporal Smoothing Window</span>
                <span className="font-mono text-cyan-300">
                  {gesturePrefs.smoothingFrames} frames
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={gesturePrefs.smoothingFrames}
                onChange={(e) => {
                  void saveGesturePrefs({ smoothingFrames: Number(e.target.value) });
                  flashSaved();
                }}
                className="w-full accent-violet-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Gesture Sensitivity Multiplier</span>
                <span className="font-mono text-cyan-300">
                  {gesturePrefs.sensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.05}
                value={gesturePrefs.sensitivity}
                onChange={(e) => {
                  void saveGesturePrefs({ sensitivity: Number(e.target.value) });
                  flashSaved();
                }}
                className="w-full accent-amber-400"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
