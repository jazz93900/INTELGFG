import {
  GestureId,
  GestureMovementVector,
  HandLandmark,
  SupportedGestureId,
} from "../types";

export interface GestureClassifierConfig {
  confidenceThreshold: number;
  smoothingFrames: number;
  sensitivity: number;
}

export const DEFAULT_CLASSIFIER_CONFIG: GestureClassifierConfig = {
  confidenceThreshold: 0.68,
  smoothingFrames: 4,
  sensitivity: 1.0,
};

export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

function dist2D(a: HandLandmark, b: HandLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

interface TrajectoryPoint {
  x: number;
  y: number;
  t: number;
}

/**
 * Geometric & kinematic classifier operating on 21 MediaPipe hand landmarks.
 * Classifies SIGNVERSE's custom game control gestures (not ISL signs):
 * - open_palm
 * - closed_fist
 * - two_fingers
 * - circular_motion (sliding-window angular sweep)
 */
export class GestureClassifier {
  private config: GestureClassifierConfig;
  private history: Array<{ gesture: GestureId; confidence: number }> = [];
  private trajectory: TrajectoryPoint[] = [];
  private thumbUpFrames = 0;

  constructor(config: Partial<GestureClassifierConfig> = {}) {
    this.config = { ...DEFAULT_CLASSIFIER_CONFIG, ...config };
  }

  public updateConfig(config: Partial<GestureClassifierConfig>) {
    this.config = { ...this.config, ...config };
  }

  public getTrailPoints(): Array<{ x: number; y: number }> {
    return this.trajectory.map(({ x, y }) => ({ x, y }));
  }

  public resetBuffers() {
    this.history = [];
    this.trajectory = [];
    this.thumbUpFrames = 0;
  }

  public classify(landmarks: HandLandmark[], nowMs = performance.now()): {
    gesture: GestureId;
    rawGesture: GestureId;
    confidence: number;
    trailPoints: Array<{ x: number; y: number }>;
    movement: GestureMovementVector;
  } {
    const neutralMovement: GestureMovementVector = {
      x: 0,
      z: 0,
      jump: false,
      palmX: 0.5,
      palmY: 0.54,
      directionLabel: "Center (Hold)",
    };

    if (!landmarks || landmarks.length < 21) {
      this.history = [];
      this.thumbUpFrames = 0;
      return {
        gesture: "none",
        rawGesture: "none",
        confidence: 0,
        trailPoints: this.getTrailPoints(),
        movement: neutralMovement,
      };
    }

    const wrist = landmarks[0];
    const middleMcp = landmarks[9];
    const palmSize = Math.max(0.05, dist2D(wrist, middleMcp));

    // Track index tip / palm anchor for circular motion detection
    const anchor = landmarks[8]; // index fingertip gives crisp circular sweeps
    this.trajectory.push({ x: anchor.x, y: anchor.y, t: nowMs });
    const windowMs = 1150;
    this.trajectory = this.trajectory.filter((pt) => nowMs - pt.t <= windowMs);

    const circularScore = this.detectCircularMotion();

    // Compute finger extension ratios relative to PIP joint
    const isExtended = (tipIdx: number, pipIdx: number, mcpIdx: number) => {
      const tipDist = dist2D(wrist, landmarks[tipIdx]);
      const pipDist = dist2D(wrist, landmarks[pipIdx]);
      const mcpDist = dist2D(wrist, landmarks[mcpIdx]);
      const ratio = tipDist / Math.max(0.02, pipDist);
      return {
        extended: tipDist > pipDist * 1.12 && tipDist > mcpDist * 1.25,
        curled: tipDist < pipDist * 1.02 || tipDist < palmSize * 1.15,
        ratio,
      };
    };

    const index = isExtended(8, 6, 5);
    const middle = isExtended(12, 10, 9);
    const ring = isExtended(16, 14, 13);
    const pinky = isExtended(20, 18, 17);

    // Thumb abduction from palm center (landmark 9) & pinky MCP (17)
    const thumbSpread = dist2D(landmarks[4], landmarks[17]) / palmSize;
    const thumbExtended = thumbSpread > 1.05;

    const scores: Record<SupportedGestureId, number> = {
      open_palm: 0,
      closed_fist: 0,
      two_fingers: 0,
      circular_motion: circularScore,
    };

    // Open Palm: all four main fingers extended (+ thumb boosts confidence)
    const extendedCount = [index.extended, middle.extended, ring.extended, pinky.extended].filter(Boolean).length;
    if (extendedCount === 4) {
      scores.open_palm = thumbExtended ? 0.94 : 0.84;
    } else if (extendedCount === 3 && thumbExtended) {
      scores.open_palm = 0.64;
    }

    // Closed Fist vs Thumbs-Up Jump: all four fingers curled
    const curledCount = [index.curled, middle.curled, ring.curled, pinky.curled].filter(Boolean).length;
    const anyMainExtended = index.extended || middle.extended || ring.extended || pinky.extended;
    const thumbUp =
      !anyMainExtended &&
      curledCount >= 3 &&
      thumbSpread > 0.72 &&
      landmarks[4].y < landmarks[2].y - palmSize * 0.42 &&
      landmarks[4].y < landmarks[5].y - palmSize * 0.2;

    if (thumbUp) {
      this.thumbUpFrames = Math.min(10, this.thumbUpFrames + 1);
    } else {
      this.thumbUpFrames = 0;
      if (curledCount === 4) {
        scores.closed_fist = thumbSpread < 1.05 ? 0.93 : 0.82;
      } else if (curledCount === 3 && !index.extended && !middle.extended) {
        scores.closed_fist = 0.66;
      }
    }

    // Two-Finger Focus: index & middle extended, ring & pinky curled
    if (index.extended && middle.extended && ring.curled && pinky.curled) {
      const spread = dist2D(landmarks[8], landmarks[12]) / palmSize;
      scores.two_fingers = spread > 0.18 ? 0.93 : 0.85;
    } else if (index.extended && middle.extended && !ring.extended && !pinky.extended) {
      scores.two_fingers = 0.72;
    }

    // Apply sensitivity scaling slightly to static confidence without exceeding 0.99
    const sensitivityBoost = (this.config.sensitivity - 1.0) * 0.1;

    let bestGesture: GestureId = "none";
    let bestConfidence = 0;

    // Circular motion takes precedence when clearly performed (dynamic gesture)
    if (scores.circular_motion >= 0.72) {
      bestGesture = "circular_motion";
      bestConfidence = Math.min(0.98, scores.circular_motion + sensitivityBoost);
    } else {
      for (const [g, s] of Object.entries(scores) as Array<[SupportedGestureId, number]>) {
        const adj = Math.min(0.99, Math.max(0, s + sensitivityBoost));
        if (adj > bestConfidence) {
          bestConfidence = adj;
          bestGesture = g;
        }
      }
    }

    if (bestConfidence < 0.45) {
      bestGesture = "none";
    }

    // Temporal smoothing across recent frames
    const maxFrames = Math.max(1, Math.min(12, this.config.smoothingFrames));
    this.history.push({ gesture: bestGesture, confidence: bestConfidence });
    if (this.history.length > maxFrames) {
      this.history.shift();
    }

    const counts = new Map<GestureId, { count: number; totalConf: number }>();
    for (const item of this.history) {
      const entry = counts.get(item.gesture) ?? { count: 0, totalConf: 0 };
      entry.count += 1;
      entry.totalConf += item.confidence;
      counts.set(item.gesture, entry);
    }

    let smoothedGesture: GestureId = "none";
    let smoothedConfidence = 0;
    const requiredMajority = bestGesture === "circular_motion" ? 1 : Math.ceil(this.history.length * 0.6);

    for (const [g, info] of counts.entries()) {
      if (g !== "none" && info.count >= requiredMajority) {
        const avgConf = info.totalConf / info.count;
        if (avgConf >= this.config.confidenceThreshold && avgConf > smoothedConfidence) {
          smoothedGesture = g;
          smoothedConfidence = avgConf;
        }
      }
    }

    const movement = this.computeMovement(
      wrist,
      middleMcp,
      this.thumbUpFrames >= 2,
      bestGesture === "circular_motion" || scores.circular_motion >= 0.65
    );

    return {
      gesture: smoothedGesture,
      rawGesture: bestGesture,
      confidence: Number((smoothedGesture !== "none" ? smoothedConfidence : bestConfidence).toFixed(3)),
      trailPoints: this.getTrailPoints(),
      movement,
    };
  }

  private computeMovement(
    wrist: HandLandmark,
    middleMcp: HandLandmark,
    jump: boolean,
    suppressSteering: boolean
  ): GestureMovementVector {
    // Webcam preview is mirrored horizontally (1 - x)
    const palmX = 1 - (wrist.x + middleMcp.x) * 0.5;
    const palmY = (wrist.y + middleMcp.y) * 0.5;

    let x = 0;
    let z = 0;

    if (!suppressSteering) {
      const centerX = 0.5;
      const centerY = 0.54;
      const deadzone = 0.11 / Math.max(0.65, this.config.sensitivity);
      const maxSpan = 0.24;

      const dx = palmX - centerX;
      const dy = palmY - centerY;
      const mag = Math.hypot(dx, dy);

      if (mag > deadzone) {
        const strength = Math.min(1, (mag - deadzone) / maxSpan);
        x = Number(((dx / mag) * strength).toFixed(3));
        z = Number(((dy / mag) * strength).toFixed(3));
      }
    }

    const parts: string[] = [];
    if (z < -0.22) parts.push("Forward");
    else if (z > 0.22) parts.push("Backward");
    if (x < -0.22) parts.push("Left");
    else if (x > 0.22) parts.push("Right");
    if (jump) parts.push("Jump");

    return {
      x,
      z,
      jump,
      palmX,
      palmY,
      directionLabel: parts.length > 0 ? parts.join(" + ") : "Center (Hold)",
    };
  }

  private detectCircularMotion(): number {
    if (this.trajectory.length < 10) return 0;

    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    let sumX = 0, sumY = 0;
    for (const pt of this.trajectory) {
      minX = Math.min(minX, pt.x);
      maxX = Math.max(maxX, pt.x);
      minY = Math.min(minY, pt.y);
      maxY = Math.max(maxY, pt.y);
      sumX += pt.x;
      sumY += pt.y;
    }

    const width = maxX - minX;
    const height = maxY - minY;
    const minExtent = 0.085 / Math.max(0.6, this.config.sensitivity);

    // Must cover meaningful 2D area (not just a horizontal/vertical shake)
    if (width < minExtent || height < minExtent) return 0;
    const aspectRatio = Math.min(width, height) / Math.max(width, height);
    if (aspectRatio < 0.35) return 0;

    const cx = sumX / this.trajectory.length;
    const cy = sumY / this.trajectory.length;

    let totalAngle = 0;
    let prevAngle = Math.atan2(this.trajectory[0].y - cy, this.trajectory[0].x - cx);
    for (let i = 1; i < this.trajectory.length; i++) {
      const angle = Math.atan2(this.trajectory[i].y - cy, this.trajectory[i].x - cx);
      let delta = angle - prevAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      totalAngle += delta;
      prevAngle = angle;
    }

    const absSweepDeg = (Math.abs(totalAngle) * 180) / Math.PI;
    if (absSweepDeg >= 240) {
      const normalized = Math.min(0.96, 0.74 + ((absSweepDeg - 240) / 180) * 0.22);
      return normalized;
    }
    return 0;
  }
}
