import { describe, expect, it } from "vitest";
import { AdaptiveEngine } from "../AdaptiveEngine";
import { GestureClassifier } from "../GestureClassifier";
import { HandLandmark } from "../../types";

function makeBaseHand(): HandLandmark[] {
  // 21 landmarks centered around (0.5, 0.7) wrist
  const pts: HandLandmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  pts[0] = { x: 0.5, y: 0.8, z: 0 }; // wrist
  pts[9] = { x: 0.5, y: 0.6, z: 0 }; // middle MCP (palmSize = 0.2)
  pts[5] = { x: 0.44, y: 0.62, z: 0 };
  pts[13] = { x: 0.56, y: 0.62, z: 0 };
  pts[17] = { x: 0.61, y: 0.65, z: 0 };
  return pts;
}

function makeOpenPalm(): HandLandmark[] {
  const pts = makeBaseHand();
  // Thumb spread out
  pts[1] = { x: 0.43, y: 0.75, z: 0 };
  pts[2] = { x: 0.39, y: 0.69, z: 0 };
  pts[3] = { x: 0.36, y: 0.64, z: 0 };
  pts[4] = { x: 0.32, y: 0.59, z: 0 };
  // All 4 fingers extended upward
  pts[6] = { x: 0.44, y: 0.52, z: 0 }; pts[8] = { x: 0.44, y: 0.36, z: 0 };
  pts[10] = { x: 0.50, y: 0.50, z: 0 }; pts[12] = { x: 0.50, y: 0.33, z: 0 };
  pts[14] = { x: 0.56, y: 0.52, z: 0 }; pts[16] = { x: 0.56, y: 0.36, z: 0 };
  pts[18] = { x: 0.62, y: 0.56, z: 0 }; pts[20] = { x: 0.63, y: 0.42, z: 0 };
  return pts;
}

function makeClosedFist(): HandLandmark[] {
  const pts = makeBaseHand();
  pts[4] = { x: 0.52, y: 0.64, z: 0 };
  pts[6] = { x: 0.44, y: 0.56, z: 0 }; pts[8] = { x: 0.45, y: 0.67, z: 0 };
  pts[10] = { x: 0.50, y: 0.55, z: 0 }; pts[12] = { x: 0.50, y: 0.67, z: 0 };
  pts[14] = { x: 0.56, y: 0.56, z: 0 }; pts[16] = { x: 0.56, y: 0.68, z: 0 };
  pts[18] = { x: 0.61, y: 0.59, z: 0 }; pts[20] = { x: 0.60, y: 0.70, z: 0 };
  return pts;
}

function makeTwoFingers(): HandLandmark[] {
  const pts = makeClosedFist();
  pts[6] = { x: 0.43, y: 0.52, z: 0 }; pts[8] = { x: 0.41, y: 0.35, z: 0 };
  pts[10] = { x: 0.50, y: 0.50, z: 0 }; pts[12] = { x: 0.52, y: 0.34, z: 0 };
  return pts;
}

describe("GestureClassifier", () => {
  it("classifies open_palm reliably after smoothing frames", () => {
    const classifier = new GestureClassifier({ smoothingFrames: 3, confidenceThreshold: 0.65 });
    const palm = makeOpenPalm();
    let res = classifier.classify(palm, 100);
    res = classifier.classify(palm, 133);
    res = classifier.classify(palm, 166);
    expect(res.gesture).toBe("open_palm");
    expect(res.confidence).toBeGreaterThan(0.7);
  });

  it("classifies closed_fist reliably", () => {
    const classifier = new GestureClassifier({ smoothingFrames: 3, confidenceThreshold: 0.65 });
    const fist = makeClosedFist();
    let res = classifier.classify(fist, 100);
    res = classifier.classify(fist, 133);
    res = classifier.classify(fist, 166);
    expect(res.gesture).toBe("closed_fist");
  });

  it("classifies two_fingers reliably", () => {
    const classifier = new GestureClassifier({ smoothingFrames: 3, confidenceThreshold: 0.65 });
    const two = makeTwoFingers();
    let res = classifier.classify(two, 100);
    res = classifier.classify(two, 133);
    res = classifier.classify(two, 166);
    expect(res.gesture).toBe("two_fingers");
  });

  it("detects circular_motion over a 1-second sweep", () => {
    const classifier = new GestureClassifier({ smoothingFrames: 3, confidenceThreshold: 0.65 });
    let lastGesture = "none";
    for (let i = 0; i < 18; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const pts = makeTwoFingers();
      pts[8] = {
        x: 0.5 + Math.cos(angle) * 0.14,
        y: 0.45 + Math.sin(angle) * 0.14,
        z: 0,
      };
      const res = classifier.classify(pts, 100 + i * 45);
      lastGesture = res.gesture;
    }
    expect(lastGesture).toBe("circular_motion");
  });

  it("computes palm steering movement (forward/back/sideways) and thumbs-up jump", () => {
    const classifier = new GestureClassifier({ smoothingFrames: 3, confidenceThreshold: 0.65 });

    // Shift open palm to top-right in mirrored view (raw x near 0.15 => mirroredX ~ 0.85, y near 0.25 => Forward)
    const shifted = makeOpenPalm().map((pt) => ({
      x: pt.x - 0.35,
      y: pt.y - 0.45,
      z: pt.z,
    }));
    const moveRes = classifier.classify(shifted, 100);
    expect(moveRes.movement.x).toBeGreaterThan(0.4);
    expect(moveRes.movement.z).toBeLessThan(-0.4);
    expect(moveRes.movement.directionLabel).toContain("Forward");
    expect(moveRes.movement.directionLabel).toContain("Right");

    // Thumbs-up pose: 4 fingers curled, thumb tip extended upward
    const thumbUp = makeClosedFist();
    thumbUp[2] = { x: 0.42, y: 0.64, z: 0 };
    thumbUp[3] = { x: 0.39, y: 0.54, z: 0 };
    thumbUp[4] = { x: 0.37, y: 0.43, z: 0 };
    classifier.classify(thumbUp, 133);
    const jumpRes = classifier.classify(thumbUp, 166);
    expect(jumpRes.movement.jump).toBe(true);
    expect(jumpRes.gesture).not.toBe("closed_fist");
  });
});

describe("AdaptiveEngine", () => {
  it("triggers posture_guide on repeated misses and extend_timing on slow responses", () => {
    const emitted: string[] = [];
    const engine = new AdaptiveEngine(true, (i) => emitted.push(i.kind));

    engine.recordMiss("two_fingers", "open_palm");
    engine.recordMiss("two_fingers", "open_palm");
    expect(emitted).toContain("posture_guide");

    engine.recordMiss("two_fingers", "open_palm");
    expect(emitted).toContain("remap_suggestion");

    engine.recordSuccess("closed_fist", 1900);
    engine.recordSuccess("closed_fist", 2100);
    engine.recordSuccess("closed_fist", 1850);
    expect(emitted).toContain("extend_timing");
    expect(engine.isExtendedTimingActive()).toBe(true);
  });
});
