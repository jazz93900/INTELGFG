import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Accessibility,
  BarChart3,
  FlaskConical,
  Lock,
  Play,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { useGame } from "../context/GameContext";
import { ALL_SIGILS, LEVELS } from "../game/levelData";

export const GameLobbyPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, loading } = useGame();

  const highestUnlocked = profile?.progress?.highestUnlockedLevel ?? 1;
  const unlockedSigils = profile?.progress?.sigilsUnlocked ?? [];
  const completions = profile?.completions ?? [];

  if (loading && !profile) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="arcane-panel rounded-2xl px-6 py-4 text-sm text-cyan-200">
          Awakening Sanctum Lobby...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Player Sanctuary Header */}
      <section className="arcane-panel rounded-3xl p-6 sm:p-8 shadow-arcane-violet">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-arcane-cyan">
              Sanctum Hub • The Awakening of the Five Sigils
            </span>
            <h1 className="font-display text-3xl font-bold text-white">
              Welcome, {profile?.displayName ?? "Arcane Apprentice"}
            </h1>
            <p className="text-sm text-slate-300">
              Complete each magical trial to recover the five lost Elemental
              Sigils. Play via webcam gestures, keyboard/mouse, or both together.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-amber-200">
                <Trophy className="h-4 w-4" />
                <span>Total Score</span>
              </div>
              <p className="mt-0.5 font-display text-2xl font-bold text-white">
                {profile?.totalScore ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-cyan-200">
                <Sparkles className="h-4 w-4" />
                <span>Sigils</span>
              </div>
              <p className="mt-0.5 font-display text-2xl font-bold text-white">
                {unlockedSigils.length} / 5
              </p>
            </div>
          </div>
        </div>

        {/* Five Sigils Collection Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {ALL_SIGILS.map((sigil) => {
            const owned = unlockedSigils.includes(sigil.id);
            return (
              <div
                key={sigil.id}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition ${
                  owned
                    ? "border-amber-400/50 bg-midnight-950/90"
                    : "border-slate-800/80 bg-midnight-950/40 opacity-55"
                }`}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                  style={{
                    backgroundColor: owned ? `${sigil.color}25` : "#0f172a",
                    color: owned ? sigil.color : "#64748b",
                    border: `1px solid ${owned ? sigil.color : "#334155"}`,
                  }}
                >
                  ✦
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{sigil.name}</p>
                  <p className="text-[10px] text-slate-400">
                    {owned ? "Awakened" : `Level ${sigil.level}`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Level Select Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">
            Elemental Trials
          </h2>
          <span className="text-xs text-slate-400">
            Highest Unlocked: Level {highestUnlocked} / 4
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {LEVELS.map((lvl) => {
            const unlocked = lvl.levelNumber <= highestUnlocked;
            const comp = completions.find((c) => c.levelNumber === lvl.levelNumber);

            return (
              <div
                key={lvl.levelNumber}
                className={`arcane-panel relative flex flex-col justify-between rounded-2xl p-6 transition ${
                  unlocked
                    ? "hover:border-cyan-400/60"
                    : "opacity-65 grayscale-[30%]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: `${lvl.accentColor}22`,
                          color: lvl.accentColor,
                        }}
                      >
                        Level {lvl.levelNumber} • {lvl.difficulty}
                      </span>
                      <h3 className="mt-2 font-display text-2xl font-bold text-white">
                        {lvl.title}
                      </h3>
                      <p className="text-xs font-medium text-slate-400">
                        {lvl.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-4 w-4 ${
                            (comp?.stars ?? 0) >= s
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-700"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {lvl.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                  <div className="text-xs text-slate-400">
                    {comp?.completed ? (
                      <span>
                        Best Score:{" "}
                        <strong className="text-cyan-300">{comp.bestScore}</strong>{" "}
                        • {comp.bestTimeSec}s
                      </span>
                    ) : (
                      <span>
                        Rewards:{" "}
                        <strong className="text-amber-300">
                          {lvl.sigilsRewarded.map((s) => s.name).join(" & ")}
                        </strong>
                      </span>
                    )}
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/play/${lvl.levelNumber}`)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-4 py-2 text-xs font-bold text-white shadow-arcane-cyan hover:brightness-110"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{comp?.completed ? "Replay Trial" : "Enter Trial"}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-400">
                      <Lock className="h-3.5 w-3.5" />
                      <span>Complete Level {lvl.levelNumber - 1}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Utility Links */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/lab"
          className="arcane-panel flex items-center gap-3 rounded-2xl p-4 hover:border-cyan-400/50"
        >
          <FlaskConical className="h-6 w-6 text-arcane-cyan" />
          <div>
            <p className="text-sm font-bold text-white">Gesture Laboratory</p>
            <p className="text-xs text-slate-400">Test landmarks & remap spells</p>
          </div>
        </Link>
        <Link
          to="/settings"
          className="arcane-panel flex items-center gap-3 rounded-2xl p-4 hover:border-cyan-400/50"
        >
          <Accessibility className="h-6 w-6 text-violet-300" />
          <div>
            <p className="text-sm font-bold text-white">Accessibility Settings</p>
            <p className="text-xs text-slate-400">Captions, contrast, pacing</p>
          </div>
        </Link>
        <Link
          to="/dashboard"
          className="arcane-panel flex items-center gap-3 rounded-2xl p-4 hover:border-cyan-400/50"
        >
          <BarChart3 className="h-6 w-6 text-amber-300" />
          <div>
            <p className="text-sm font-bold text-white">Results Dashboard</p>
            <p className="text-xs text-slate-400">Accuracy, latency & progress</p>
          </div>
        </Link>
      </section>
    </div>
  );
};
