import React from "react";
import { BrainCircuit, SlidersHorizontal, X } from "lucide-react";
import { AdaptiveIntervention } from "../types";
import { HandDiagram } from "./HandDiagram";

interface AdaptiveInsightBannerProps {
  intervention: AdaptiveIntervention | null;
  onDismiss: () => void;
  onApplyRemapOrCalibrate?: (intervention: AdaptiveIntervention) => void;
}

export const AdaptiveInsightBanner: React.FC<AdaptiveInsightBannerProps> = ({
  intervention,
  onDismiss,
  onApplyRemapOrCalibrate,
}) => {
  if (!intervention) return null;

  return (
    <div
      className="arcane-panel flex items-start gap-3 rounded-2xl border-cyan-400/50 p-3.5 shadow-arcane-cyan"
      role="status"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-arcane-cyan">
        <BrainCircuit className="h-5 w-5" />
      </div>

      {intervention.targetGesture && (
        <HandDiagram gesture={intervention.targetGesture} size={56} className="shrink-0" />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-arcane-cyan">
            Adaptive Assistance • {intervention.title}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Dismiss adaptive insight"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-0.5 text-sm text-slate-100">{intervention.message}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-slate-400">
            Metric: {intervention.metricSummary}
          </span>
          {onApplyRemapOrCalibrate && (
            <button
              type="button"
              onClick={() => onApplyRemapOrCalibrate(intervention)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Adjust Sensitivity</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
