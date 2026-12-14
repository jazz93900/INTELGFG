import React from "react";
import { useGame } from "../context/GameContext";

export const FantasyBackground: React.FC = () => {
  const { accessibility } = useGame();

  if (accessibility.highContrast) {
    return <div className="pointer-events-none fixed inset-0 -z-10 bg-black" />;
  }

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-midnight-950">
      <div
        className={`absolute -left-32 -top-32 h-[500px] w-[500px] rounded-full bg-violet-700/20 blur-[130px] ${
          accessibility.animationIntensity === "full" ? "animate-pulse" : ""
        }`}
      />
      <div className="absolute right-[-120px] top-1/4 h-[460px] w-[460px] rounded-full bg-cyan-500/15 blur-[130px]" />
      <div className="absolute bottom-[-140px] left-1/3 h-[420px] w-[420px] rounded-full bg-amber-500/10 blur-[140px]" />
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.8) 1px, transparent 0)",
          backgroundSize: "36px 36px",
        }}
      />
    </div>
  );
};
