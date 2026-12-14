import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  BrainCircuit,
  Clock,
  Cpu,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { useGame } from "../context/GameContext";
import { LEVELS } from "../game/levelData";
import { api } from "../services/api";

export const ResultsDashboardPage: React.FC = () => {
  const { profile } = useGame();
  const [leaderboard, setLeaderboard] = useState<
    Array<{
      id: string;
      displayName: string;
      totalScore: number;
      sigilsCollected: number;
    }>
  >([]);

  useEffect(() => {
    api
      .getLeaderboard()
      .then((res) => setLeaderboard(res.leaderboard))
      .catch(() => {});
  }, []);

  const stats = profile?.statistics;
  const completions = profile?.completions ?? [];
  const scores = profile?.scores ?? [];

  const completedCount = completions.filter((c) => c.completed).length;
  const attempted = stats?.totalGesturesAttempted ?? 0;
  const succeeded = stats?.totalGesturesSucceeded ?? 0;
  const recognitionAccuracy =
    attempted > 0 ? Math.round((succeeded / attempted) * 100) : 100;

  const history = stats?.recentHistory ?? [];
  const maxChartScore = Math.max(1500, ...history.map((h) => h.score));

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Spellcaster Results & AI Telemetry Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Track completed trials, sigils recovered, gesture recognition
            accuracy, inference latency, and adaptive assistance metrics.
          </p>
        </div>
        <Link
          to="/lobby"
          className="rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-arcane-cyan"
        >
          Back to Trials
        </Link>
      </div>

      {/* Primary KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          {
            label: "Levels Completed",
            value: `${completedCount} / 4`,
            icon: Sparkles,
            color: "text-cyan-300",
          },
          {
            label: "Total Best Score",
            value: String(profile?.totalScore ?? 0),
            icon: Trophy,
            color: "text-amber-300",
          },
          {
            label: "Recognition Accuracy",
            value: `${recognitionAccuracy}%`,
            icon: Target,
            color: "text-emerald-300",
          },
          {
            label: "Avg Response Time",
            value: `${Math.round(stats?.avgResponseTimeMs ?? 0)} ms`,
            icon: Clock,
            color: "text-violet-300",
          },
          {
            label: "Spells Succeeded",
            value: String(succeeded),
            icon: Activity,
            color: "text-sky-300",
          },
          {
            label: "Assisted Interactions",
            value: String(stats?.adaptiveInterventionsCount ?? 0),
            icon: BrainCircuit,
            color: "text-pink-300",
          },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="arcane-panel rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">{label}</span>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-white">{value}</p>
          </div>
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Session Score & Accuracy Chart */}
        <div className="arcane-panel rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Trial Score & Accuracy Progression
              </h2>
              <p className="text-xs text-slate-400">
                Recent completed sessions persisted in PostgreSQL
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />
              Avg Inference: {(stats?.avgInferenceLatencyMs ?? 0).toFixed(1)} ms
            </span>
          </div>

          {history.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-700 text-xs text-slate-400">
              Complete any trial to visualize your session score & accuracy chart.
            </div>
          ) : (
            <div className="space-y-3">
              <svg viewBox="0 0 600 200" className="w-full overflow-visible">
                {/* Grid lines */}
                {[0, 50, 100, 150].map((y) => (
                  <line
                    key={y}
                    x1="36"
                    y1={y + 15}
                    x2="585"
                    y2={y + 15}
                    stroke="rgba(148,163,184,0.15)"
                    strokeDasharray="4 4"
                  />
                ))}

                {history.map((pt, idx) => {
                  const barWidth = Math.min(42, 460 / Math.max(1, history.length) - 10);
                  const step = 520 / Math.max(1, history.length);
                  const x = 48 + idx * step;
                  const barH = Math.max(8, (pt.score / maxChartScore) * 140);
                  const y = 165 - barH;
                  return (
                    <g key={`${pt.label}-${idx}`}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barH}
                        rx="6"
                        fill="url(#barGrad)"
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill="#FDE68A"
                        fontSize="10"
                      >
                        {pt.score}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y={184}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="10"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}

                <defs>
                  <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="100%" stopColor="#7C3AED" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          )}
        </div>

        {/* Level Breakdown */}
        <div className="arcane-panel rounded-2xl p-6 lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">
            Level Mastery Breakdown
          </h2>

          <div className="space-y-3">
            {LEVELS.map((lvl) => {
              const c = completions.find((item) => item.levelNumber === lvl.levelNumber);
              const pct = c?.completed ? Math.min(100, Math.round((c.bestScore / 1500) * 100)) : 0;
              return (
                <div
                  key={lvl.levelNumber}
                  className="rounded-xl border border-slate-800 bg-midnight-950/80 p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      L{lvl.levelNumber}: {lvl.title}
                    </span>
                    <span className="font-mono text-cyan-300">
                      {c?.completed ? `${c.bestScore} pts • ${c.stars}★` : "Not Completed"}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: lvl.accentColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Runs & Hall of Spellcasters */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="arcane-panel rounded-2xl p-6 lg:col-span-7">
          <h2 className="mb-3 font-display text-lg font-bold text-white">
            Recent Trial Runs
          </h2>
          {scores.length === 0 ? (
            <p className="text-xs text-slate-400">No completed runs recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2">Level</th>
                    <th className="py-2">Score</th>
                    <th className="py-2">Accuracy</th>
                    <th className="py-2">Response</th>
                    <th className="py-2">Spells</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-200">
                  {scores.slice(0, 8).map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 font-semibold">Level {s.levelNumber}</td>
                      <td className="py-2 font-mono text-amber-300">{s.score}</td>
                      <td className="py-2 font-mono text-emerald-300">
                        {Math.round(s.accuracy)}%
                      </td>
                      <td className="py-2 font-mono">{s.avgResponseMs} ms</td>
                      <td className="py-2">{s.spellsCast}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="arcane-panel rounded-2xl p-6 lg:col-span-5">
          <h2 className="mb-3 font-display text-lg font-bold text-white">
            Sanctum Leaderboard
          </h2>
          <div className="space-y-2">
            {leaderboard.length === 0 ? (
              <p className="text-xs text-slate-400">Leaderboard will appear when synced with backend.</p>
            ) : (
              leaderboard.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-midnight-950/80 px-3.5 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-display font-bold text-amber-300">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-white">{row.displayName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-cyan-300">✦ {row.sigilsCollected}/5</span>
                    <span className="font-mono font-bold text-white">{row.totalScore}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
