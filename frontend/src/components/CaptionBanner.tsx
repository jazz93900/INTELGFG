import React from "react";
import { AlertTriangle, MessageSquare, Sparkles, Volume2 } from "lucide-react";
import { useGame } from "../context/GameContext";
import { DirectionalThreat } from "../game/scenes/BaseLevelScene";
import { VisualCaption } from "../types";

interface CaptionBannerProps {
  captions: VisualCaption[];
  activeThreat: DirectionalThreat | null;
}

export const CaptionBanner: React.FC<CaptionBannerProps> = ({
  captions,
  activeThreat,
}) => {
  const { accessibility } = useGame();

  const visibleCaptions = captions.filter((c) => {
    if (c.type === "sound" || c.type === "danger") {
      return accessibility.visualSoundIndicators || accessibility.captionsEnabled;
    }
    return accessibility.captionsEnabled;
  });

  return (
    <>
      {/* Directional Edge Threat Indicators (Deaf / HoH accessibility) */}
      {accessibility.directionalIndicators && activeThreat && (
        <div
          className={`pointer-events-none absolute z-30 flex items-center gap-2 rounded-full border-2 border-rose-400 bg-rose-950/90 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-rose-100 shadow-lg animate-pulse ${
            activeThreat.direction === "left"
              ? "left-3 top-1/2 -translate-y-1/2"
              : activeThreat.direction === "right"
              ? "right-3 top-1/2 -translate-y-1/2"
              : "left-1/2 top-3 -translate-x-1/2"
          }`}
          role="status"
          aria-live="assertive"
        >
          <AlertTriangle className="h-4 w-4 text-amber-300" />
          <span>{activeThreat.label}</span>
        </div>
      )}

      {/* Visual Sound & Dialogue Captions */}
      {visibleCaptions.length > 0 && (
        <div
          className="pointer-events-none absolute bottom-3 left-1/2 z-30 flex w-[92%] max-w-xl -translate-x-1/2 flex-col gap-1.5"
          aria-live="polite"
        >
          {visibleCaptions.slice(-2).map((cap) => {
            const isDanger = cap.type === "danger";
            const isSound = cap.type === "sound";
            const isSpell = cap.type === "spell";
            return (
              <div
                key={cap.id}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium shadow-lg backdrop-blur-md ${
                  isDanger
                    ? "border-rose-400/70 bg-rose-950/90 text-rose-100"
                    : isSound
                    ? "border-amber-400/60 bg-amber-950/85 text-amber-100"
                    : isSpell
                    ? "border-cyan-400/60 bg-midnight-900/90 text-cyan-100"
                    : "border-violet-400/60 bg-midnight-900/90 text-slate-100"
                }`}
              >
                {isDanger ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                ) : isSound ? (
                  <Volume2 className="h-4 w-4 shrink-0 text-amber-300" />
                ) : isSpell ? (
                  <Sparkles className="h-4 w-4 shrink-0 text-cyan-300" />
                ) : (
                  <MessageSquare className="h-4 w-4 shrink-0 text-violet-300" />
                )}
                <span>{cap.text}</span>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};
