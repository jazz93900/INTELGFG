import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Accessibility,
  ArrowRight,
  Cpu,
  Eye,
  Hand,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { HandDiagram } from "../components/HandDiagram";
import { useGame } from "../context/GameContext";
import {
  ACTION_LABELS,
  GESTURE_LABELS,
  SupportedGestureId,
} from "../types";

export const LandingPage: React.FC = () => {
  const { accessibility, gesturePrefs } = useGame();
  const reduceMotion = accessibility.animationIntensity !== "full";

  const gestures: SupportedGestureId[] = [
    "open_palm",
    "closed_fist",
    "two_fingers",
    "circular_motion",
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-20 px-4 pb-20 pt-10 sm:px-6">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-br from-midnight-900/95 via-midnight-950/95 to-indigo-950/90 p-8 shadow-arcane-violet sm:p-14">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="space-y-6 lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-arcane-cyan">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Intel Game for Good 2026 • AccessQuest</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-wide text-white sm:text-5xl lg:text-6xl">
              <span className="arcane-text-gradient">SIGNVERSE</span>
              <span className="mt-2 block text-2xl font-semibold text-slate-200 sm:text-3xl">
                The Awakening of the Five Sigils
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              <strong className="text-arcane-amber">
                "Your hands are your controller. Your gestures are your magic."
              </strong>{" "}
              Enter a luminous fantasy adventure built from the ground up for
              deaf, hard-of-hearing, and alternative-input players—powered by
              real-time webcam AI hand tracking, visual sound indicators, and
              adaptive gameplay assistance.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/lobby"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-600 to-amber-500 px-6 py-3.5 text-sm font-bold text-white shadow-arcane-cyan transition hover:scale-[1.02]"
              >
                <Wand2 className="h-4 w-4" />
                <span>Play Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/setup"
                className="inline-flex items-center gap-2 rounded-xl border border-violet-400/40 bg-midnight-900/80 px-5 py-3.5 text-sm font-semibold text-slate-100 hover:border-cyan-400 hover:text-white"
              >
                <Hand className="h-4 w-4 text-arcane-cyan" />
                <span>Calibrate & Setup</span>
              </Link>
              <Link
                to="/lab"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-5 py-3.5 text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <span>Open Gesture Lab</span>
              </Link>
            </div>
          </motion.div>

          {/* Mystical Crest Card */}
          <div className="lg:col-span-5">
            <div className="arcane-panel relative rounded-2xl p-6 text-center shadow-arcane-cyan">
              <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full border-2 border-cyan-400/60 bg-gradient-to-br from-violet-700/40 to-cyan-500/20 shadow-arcane-cyan">
                <Sparkles className="h-11 w-11 text-arcane-amber" />
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                5 Elemental Sigils Await
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Play instantly with your webcam or keyboard & mouse—no downloads
                or mandatory accounts required.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5 text-left text-xs">
                <div className="rounded-xl border border-slate-800 bg-midnight-950/80 p-3">
                  <p className="font-semibold text-arcane-cyan">21-Point AI</p>
                  <p className="mt-0.5 text-slate-400">Live browser hand landmarks</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-midnight-950/80 p-3">
                  <p className="font-semibold text-amber-300">100% Visual</p>
                  <p className="mt-0.5 text-slate-400">Zero audio-only cues</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-midnight-950/80 p-3">
                  <p className="font-semibold text-violet-300">Adaptive AI</p>
                  <p className="mt-0.5 text-slate-400">Dynamic timing & hints</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-midnight-950/80 p-3">
                  <p className="font-semibold text-emerald-300">OpenVINO Ready</p>
                  <p className="mt-0.5 text-slate-400">Modular local Intel path</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How to Play — Custom Game Control Gestures */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">
              How to Play: Spellcasting Gestures
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              SIGNVERSE uses four intuitive custom game control gestures (fully
              remappable, with full keyboard & mouse support).
            </p>
          </div>
          <Link
            to="/lab"
            className="text-sm font-semibold text-arcane-cyan hover:underline"
          >
            Customize Mappings in Gesture Lab →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {gestures.map((g) => {
            const action = gesturePrefs.mappings[g];
            const actionInfo = ACTION_LABELS[action];
            return (
              <div
                key={g}
                className="arcane-panel flex flex-col items-center rounded-2xl p-5 text-center transition hover:border-cyan-400/50"
              >
                <HandDiagram gesture={g} size={84} />
                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  {GESTURE_LABELS[g].name}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {GESTURE_LABELS[g].shortDesc}
                </p>
                <div className="mt-4 w-full rounded-xl border border-slate-800 bg-midnight-950/90 px-3 py-2">
                  <span
                    className="block text-xs font-bold uppercase tracking-wider"
                    style={{ color: actionInfo.color }}
                  >
                    {actionInfo.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] text-slate-400">
                    Fallback: {actionInfo.keyHint}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Accessibility & Intel AI Architecture */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="arcane-panel rounded-2xl p-7">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-500/15 p-2.5 text-arcane-cyan">
              <Accessibility className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Accessibility Built Into Every Trial
            </h2>
          </div>
          <ul className="mt-5 space-y-3 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <Eye className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
              <span>
                <strong>Deaf & Hard-of-Hearing Ready:</strong> Real-time dialogue
                captions, visual sound event badges, and directional enemy
                attack warning arcs ensure zero audio dependency.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                <strong>Alternative Controls & Adaptive Pacing:</strong> Full
                keyboard & mouse fallback, customizable gesture sensitivity,
                extended timing windows, simplified interaction mode, and
                high-contrast/scalable text.
              </span>
            </li>
          </ul>
          <Link
            to="/settings"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-arcane-cyan hover:underline"
          >
            Configure Accessibility Preferences →
          </Link>
        </div>

        <div className="arcane-panel rounded-2xl p-7">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-violet-500/20 p-2.5 text-violet-300">
              <Cpu className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Intel-Oriented Modular AI Architecture
            </h2>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Core hand landmark inference runs locally in your browser using
            MediaPipe Tasks Vision—protecting privacy by never transmitting raw
            camera frames to external cloud APIs.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            A clean{" "}
            <code className="rounded bg-slate-900 px-1.5 py-0.5 text-cyan-300">
              IGestureInferenceEngine
            </code>{" "}
            abstraction layer pairs with our modular{" "}
            <code className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300">
              openvino-service
            </code>{" "}
            scaffold for offline Intel CPU / iGPU OpenVINO acceleration during
            local demonstrations.
          </p>
          <div className="mt-5 rounded-xl border border-slate-800 bg-midnight-950/90 p-3.5 text-xs text-slate-400">
            <strong>About & Credits:</strong> Crafted for Intel's Game for Good
            2026 Hackathon (Track 1 – PS02: AccessQuest). Built with React,
            TypeScript, Three.js 3D WebGL, MediaPipe Tasks Vision, Express, Prisma &
            PostgreSQL.
          </div>
        </div>
      </section>
    </div>
  );
};
