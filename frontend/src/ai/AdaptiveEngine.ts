import {
  AdaptiveIntervention,
  GameActionId,
  GESTURE_LABELS,
  GestureMappings,
  SupportedGestureId,
} from "../types";

export interface AdaptiveMetricsSnapshot {
  gesturesAttempted: number;
  gesturesSucceeded: number;
  falseActivations: number;
  avgResponseMs: number;
  interventionsTriggered: number;
  extendedTimingActive: boolean;
}

/**
 * Transparent, rule-grounded adaptive gameplay engine.
 * Observes real interaction telemetry (missed gestures, response latency,
 * puzzle stalls, confusion pairs) and emits actionable, observable adaptations
 * without assuming anything about the player's physical abilities.
 */
export class AdaptiveEngine {
  private enabled = true;
  private attempts = 0;
  private successes = 0;
  private falseActivations = 0;
  private responseTimes: number[] = [];
  private consecutiveMisses = new Map<SupportedGestureId, number>();
  private confusionCounts = new Map<string, number>();
  private interventionsTriggered = 0;
  private extendedTimingActive = false;
  private lastInterventionAt = new Map<string, number>();
  private onIntervention?: (intervention: AdaptiveIntervention) => void;

  constructor(
    enabled = true,
    onIntervention?: (intervention: AdaptiveIntervention) => void
  ) {
    this.enabled = enabled;
    this.onIntervention = onIntervention;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public setCallback(cb: (intervention: AdaptiveIntervention) => void) {
    this.onIntervention = cb;
  }

  public resetSession() {
    this.attempts = 0;
    this.successes = 0;
    this.falseActivations = 0;
    this.responseTimes = [];
    this.consecutiveMisses.clear();
    this.confusionCounts.clear();
    this.interventionsTriggered = 0;
    this.extendedTimingActive = false;
    this.lastInterventionAt.clear();
  }

  public recordSuccess(
    expectedGesture: SupportedGestureId,
    responseTimeMs: number
  ) {
    this.attempts += 1;
    this.successes += 1;
    this.consecutiveMisses.set(expectedGesture, 0);

    if (responseTimeMs > 0 && responseTimeMs < 20000) {
      this.responseTimes.push(responseTimeMs);
      if (this.responseTimes.length > 20) this.responseTimes.shift();
    }

    if (!this.enabled) return;

    const avg = this.getAvgResponseMs();
    if (
      !this.extendedTimingActive &&
      this.responseTimes.length >= 3 &&
      avg > 1650 &&
      this.canEmit("extend_timing", 30000)
    ) {
      this.extendedTimingActive = true;
      this.emit({
        id: `adapt-${Date.now()}`,
        kind: "extend_timing",
        title: "Adaptive Pacing Activated",
        message:
          "Spell telegraph and interaction windows have been extended by 35% to give you comfortable reaction time.",
        metricSummary: `Observed avg response: ${Math.round(avg)}ms across ${this.responseTimes.length} casts`,
        timestamp: Date.now(),
      });
    }
  }

  public recordMiss(
    expectedGesture: SupportedGestureId,
    detectedInstead?: SupportedGestureId,
    mappings?: GestureMappings
  ) {
    this.attempts += 1;
    const prev = this.consecutiveMisses.get(expectedGesture) ?? 0;
    const next = prev + 1;
    this.consecutiveMisses.set(expectedGesture, next);

    if (detectedInstead && detectedInstead !== expectedGesture) {
      this.falseActivations += 1;
      const pairKey = `${expectedGesture}->${detectedInstead}`;
      const pairCount = (this.confusionCounts.get(pairKey) ?? 0) + 1;
      this.confusionCounts.set(pairKey, pairCount);

      if (
        this.enabled &&
        pairCount >= 3 &&
        this.canEmit(`remap:${pairKey}`, 45000)
      ) {
        const action: GameActionId = mappings?.[expectedGesture] ?? "special";
        this.emit({
          id: `adapt-${Date.now()}`,
          kind: "remap_suggestion",
          title: "Gesture Overlap Detected",
          message: `"${GESTURE_LABELS[expectedGesture].name}" is often reading as "${GESTURE_LABELS[detectedInstead].name}". You can remap or adjust sensitivity in one click.`,
          targetGesture: expectedGesture,
          suggestedAction: action,
          metricSummary: `${pairCount} overlapping classifications observed`,
          timestamp: Date.now(),
        });
      }
    }

    if (
      this.enabled &&
      next >= 2 &&
      this.canEmit(`posture:${expectedGesture}`, 25000)
    ) {
      this.emit({
        id: `adapt-${Date.now()}`,
        kind: "posture_guide",
        title: `Visual Guide: ${GESTURE_LABELS[expectedGesture].name}`,
        message: `${GESTURE_LABELS[expectedGesture].shortDesc}. Hold steady in front of the camera or use the keyboard shortcut.`,
        targetGesture: expectedGesture,
        metricSummary: `${next} consecutive missed attempts for ${GESTURE_LABELS[expectedGesture].name}`,
        timestamp: Date.now(),
      });
    }
  }

  public recordPuzzleStall(levelNumber: number, hintText: string) {
    if (!this.enabled) return;
    if (!this.canEmit(`stall:${levelNumber}:${hintText}`, 22000)) return;

    this.emit({
      id: `adapt-${Date.now()}`,
      kind: "puzzle_hint",
      title: "Progressive Trial Hint",
      message: hintText,
      metricSummary: `Triggered after prolonged idle/retry on Level ${levelNumber}`,
      timestamp: Date.now(),
    });
  }

  public recordFalseActivation() {
    this.falseActivations += 1;
  }

  public isExtendedTimingActive(): boolean {
    return this.extendedTimingActive;
  }

  public getAvgResponseMs(): number {
    if (this.responseTimes.length === 0) return 0;
    return (
      this.responseTimes.reduce((sum, v) => sum + v, 0) /
      this.responseTimes.length
    );
  }

  public getSnapshot(): AdaptiveMetricsSnapshot {
    return {
      gesturesAttempted: this.attempts,
      gesturesSucceeded: this.successes,
      falseActivations: this.falseActivations,
      avgResponseMs: Math.round(this.getAvgResponseMs()),
      interventionsTriggered: this.interventionsTriggered,
      extendedTimingActive: this.extendedTimingActive,
    };
  }

  private canEmit(key: string, cooldownMs: number): boolean {
    const now = Date.now();
    const last = this.lastInterventionAt.get(key) ?? 0;
    if (now - last < cooldownMs) return false;
    this.lastInterventionAt.set(key, now);
    return true;
  }

  private emit(intervention: AdaptiveIntervention) {
    this.interventionsTriggered += 1;
    this.onIntervention?.(intervention);
  }
}
