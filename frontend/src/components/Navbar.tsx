import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Accessibility,
  BarChart3,
  Compass,
  FlaskConical,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { soundEngine } from "../audio/SoundEngine";
import { useGame } from "../context/GameContext";

export const Navbar: React.FC = () => {
  const location = useLocation();
  const { profile, apiOnline } = useGame();
  const [audioPrefs, setAudioPrefs] = useState(soundEngine.getPrefs());

  useEffect(() => {
    return soundEngine.subscribe(setAudioPrefs);
  }, []);

  const navItems = [
    { to: "/lobby", label: "Lobby", icon: Compass },
    { to: "/lab", label: "Gesture Lab", icon: FlaskConical },
    { to: "/settings", label: "Accessibility", icon: Accessibility },
    { to: "/dashboard", label: "Results", icon: BarChart3 },
    { to: "/setup", label: "Player Setup", icon: UserCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-violet-500/25 bg-midnight-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-arcane-cyan via-arcane-violet to-arcane-gold p-[1px] shadow-arcane-cyan">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-midnight-950">
              <Sparkles className="h-5 w-5 text-arcane-cyan transition-transform group-hover:rotate-12" />
            </div>
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-wider arcane-text-gradient">
              SIGNVERSE
            </span>
            <p className="hidden text-[10px] uppercase tracking-[0.2em] text-slate-400 sm:block">
              AccessQuest 2026
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary Navigation">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-violet-600/30 text-arcane-cyan border border-arcane-cyan/40 shadow-arcane-cyan"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              const muted = soundEngine.toggleMute();
              if (!muted) soundEngine.playSfx("ui");
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              audioPrefs.muted
                ? "border-slate-700 bg-slate-900/80 text-slate-400 hover:text-white"
                : "border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
            }`}
            title={audioPrefs.muted ? "Unmute game audio" : "Mute game audio"}
            aria-label={audioPrefs.muted ? "Unmute game audio" : "Mute game audio"}
          >
            {audioPrefs.muted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{audioPrefs.muted ? "Muted" : "Audio"}</span>
          </button>

          <div
            className="hidden items-center gap-1.5 rounded-full border border-slate-700/70 bg-midnight-900/90 px-2.5 py-1 text-xs sm:flex"
            title={apiOnline ? "Connected to PostgreSQL backend" : "Local browser session mode"}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span className="text-slate-300">{apiOnline ? "Synced" : "Local"}</span>
          </div>

          {profile && (
            <Link
              to="/lobby"
              className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <span>✦ {profile.sigilsCollected}/5 Sigils</span>
              <span className="hidden text-slate-400 sm:inline">|</span>
              <span className="hidden max-w-[110px] truncate text-cyan-200 sm:inline">
                {profile.displayName}
              </span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex items-center justify-around border-t border-slate-800/70 px-2 py-1.5 md:hidden">
        {navItems.map(({ to, label, icon: Icon }) => {
          const active = location.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center gap-0.5 rounded-md px-2 py-1 text-[11px] ${
                active ? "text-arcane-cyan" : "text-slate-400"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </div>
    </header>
  );
};
