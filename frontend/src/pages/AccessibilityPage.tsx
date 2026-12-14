import React, { useState } from "react";
import { Accessibility, Check, Eye, Keyboard, RotateCcw, Sparkles } from "lucide-react";
import { DEFAULT_ACCESSIBILITY, useGame } from "../context/GameContext";

export const AccessibilityPage: React.FC = () => {
  const { accessibility, saveAccessibility } = useGame();
  const [savedFlag, setSavedFlag] = useState(false);

  const updateSetting = async (patch: Partial<typeof accessibility>) => {
    await saveAccessibility(patch);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1600);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Accessibility & Comfort Center
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Customize captions, visual sound indicators, interaction pacing,
            contrast, typography scale, and alternative input fallbacks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedFlag && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              Preferences Saved
            </span>
          )}
          <button
            type="button"
            onClick={() => void updateSetting(DEFAULT_ACCESSIBILITY)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {/* Deaf & Hard-of-Hearing Support */}
      <section className="arcane-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Eye className="h-5 w-5 text-arcane-cyan" />
          <h2 className="font-display text-xl font-bold text-white">
            Visual & Deaf / Hard-of-Hearing Support
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              {
                key: "captionsEnabled",
                title: "Dialogue & Story Captions",
                desc: "Display clear text banners for all spirit guidance and spell events.",
              },
              {
                key: "visualSoundIndicators",
                title: "Visual Sound Event Badges",
                desc: "Show [PARRIED], [CRYSTAL SHATTERED], and [ENERGY LOW] visual indicators.",
              },
              {
                key: "directionalIndicators",
                title: "Directional Enemy Attack Warnings",
                desc: "Pulse screen-edge indicators showing left, right, or top incoming threats.",
              },
              {
                key: "highContrast",
                title: "High-Contrast Mode",
                desc: "Switch backgrounds to pure black with crisp high-visibility borders.",
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-800 bg-midnight-950/85 p-4"
            >
              <div>
                <p className="text-sm font-bold text-white">{item.title}</p>
                <p className="mt-1 text-xs text-slate-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(accessibility[item.key])}
                onChange={(e) => void updateSetting({ [item.key]: e.target.checked })}
                className="mt-1 h-5 w-5 shrink-0 accent-cyan-400"
              />
            </label>
          ))}
        </div>

        {/* Text Scale & Animation Intensity */}
        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-midnight-950/85 p-4">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-bold text-white">Scalable Text Size</span>
              <span className="font-mono text-cyan-300">
                {Math.round(accessibility.textScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.95}
              max={1.35}
              step={0.05}
              value={accessibility.textScale}
              onChange={(e) => void updateSetting({ textScale: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-midnight-950/85 p-4">
            <label className="mb-2 block text-sm font-bold text-white">
              Animation Intensity
            </label>
            <select
              value={accessibility.animationIntensity}
              onChange={(e) =>
                void updateSetting({
                  animationIntensity: e.target.value as "full" | "reduced" | "minimal",
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-midnight-900 px-3 py-2 text-sm text-white"
            >
              <option value="full">Full Fantasy Effects</option>
              <option value="reduced">Reduced Motion</option>
              <option value="minimal">Minimal Flash / Motion</option>
            </select>
          </div>
        </div>
      </section>

      {/* Adaptive Pacing & Alternative Inputs */}
      <section className="arcane-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Accessibility className="h-5 w-5 text-violet-300" />
          <h2 className="font-display text-xl font-bold text-white">
            Adaptive Gameplay & Alternative Interaction
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              {
                key: "extendedTiming",
                title: "Extended Interaction Windows",
                desc: "Slows enemy projectiles, increases shield duration, and extends puzzle telegraphs.",
              },
              {
                key: "simplifiedMode",
                title: "Simplified Interaction Mode",
                desc: "Expands Astral Pulse and Portal interaction range so less movement is needed.",
              },
              {
                key: "adaptiveAssistanceEnabled",
                title: "Transparent AI Adaptive Engine",
                desc: "Offers visual posture diagrams, progressive hints, and pacing adjustments when misses occur.",
              },
              {
                key: "keyboardFallbackEnabled",
                title: "Keyboard & Mouse Fallback Controls",
                desc: "Allows full gameplay via Space/J/K/L, number keys 1-4, or on-screen spell buttons.",
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-800 bg-midnight-950/85 p-4"
            >
              <div>
                <p className="text-sm font-bold text-white">{item.title}</p>
                <p className="mt-1 text-xs text-slate-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(accessibility[item.key])}
                onChange={(e) => void updateSetting({ [item.key]: e.target.checked })}
                className="mt-1 h-5 w-5 shrink-0 accent-violet-400"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Keyboard Controls Quick Reference */}
      <section className="arcane-panel rounded-2xl p-6">
        <div className="flex items-center gap-2.5">
          <Keyboard className="h-5 w-5 text-amber-300" />
          <h2 className="font-display text-xl font-bold text-white">
            Keyboard & Mouse Controls Reference
          </h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-slate-800 bg-midnight-950/85 p-3">
            <p className="font-bold text-cyan-300">Movement & Pause</p>
            <p className="mt-1 text-slate-300">W A S D or Arrow Keys to move • P or Esc to pause</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-midnight-950/85 p-3">
            <p className="font-bold text-amber-300">Combat & Defense</p>
            <p className="mt-1 text-slate-300">Space or 1 = Shield • J or 2 = Ember Bolt</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-midnight-950/85 p-3">
            <p className="font-bold text-violet-300">Runes & Portals</p>
            <p className="mt-1 text-slate-300">K or 3 = Astral Pulse • L or 4 = Portal Invocation</p>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span>
            Note: SIGNVERSE game gestures are custom control gestures designed
            for gameplay ergonomics and do not claim to represent standardized
            Indian Sign Language (ISL).
          </span>
        </p>
      </section>
    </div>
  );
};
