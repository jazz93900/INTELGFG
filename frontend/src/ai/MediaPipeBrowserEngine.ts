import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { GestureClassifier, GestureClassifierConfig } from "./GestureClassifier";
import { EngineStatus, IGestureInferenceEngine } from "./GestureInferenceEngine";
import { GestureFrameResult, HandLandmark } from "../types";

const MEDIAPIPE_WASM_ROOT =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";
const HAND_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export class MediaPipeBrowserEngine implements IGestureInferenceEngine {
  public readonly backend = "mediapipe-browser" as const;
  private landmarker: HandLandmarker | null = null;
  private classifier: GestureClassifier;
  private lastVideoTime = -1;
  private status: EngineStatus = {
    backend: "mediapipe-browser",
    ready: false,
    initializing: false,
    deviceLabel: "Browser WebGL / WASM (MediaPipe HandLandmarker)",
    error: null,
  };

  constructor(config?: Partial<GestureClassifierConfig>) {
    this.classifier = new GestureClassifier(config);
  }

  public async initialize(config?: Partial<GestureClassifierConfig>): Promise<void> {
    if (config) {
      this.classifier.updateConfig(config);
    }
    if (this.landmarker) {
      this.status.ready = true;
      return;
    }
    if (this.status.initializing) return;

    this.status = {
      ...this.status,
      initializing: true,
      error: null,
    };

    try {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_ROOT);
      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_LANDMARKER_MODEL_URL,
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
        this.status.deviceLabel = "Browser GPU Delegate (MediaPipe HandLandmarker)";
      } catch {
        // Fallback to CPU WASM delegate if WebGL delegate isn't available
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_LANDMARKER_MODEL_URL,
            delegate: "CPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
        this.status.deviceLabel = "Browser CPU WASM (MediaPipe HandLandmarker)";
      }

      this.status.ready = true;
      this.status.initializing = false;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to load MediaPipe HandLandmarker assets.";
      this.status.ready = false;
      this.status.initializing = false;
      this.status.error = msg;
      throw err;
    }
  }

  public updateConfig(config: Partial<GestureClassifierConfig>): void {
    this.classifier.updateConfig(config);
  }

  public async processFrame(
    video: HTMLVideoElement,
    nowMs = performance.now()
  ): Promise<GestureFrameResult> {
    if (!this.landmarker || video.readyState < 2) {
      return {
        gesture: "none",
        rawGesture: "none",
        confidence: 0,
        landmarks: [],
        trailPoints: [],
        inferenceLatencyMs: 0,
        handDetected: false,
        timestamp: nowMs,
      };
    }

    if (video.currentTime === this.lastVideoTime) {
      return {
        gesture: "none",
        rawGesture: "none",
        confidence: 0,
        landmarks: [],
        trailPoints: this.classifier.getTrailPoints(),
        inferenceLatencyMs: 0,
        handDetected: false,
        timestamp: nowMs,
      };
    }
    this.lastVideoTime = video.currentTime;

    const t0 = performance.now();
    const result = this.landmarker.detectForVideo(video, nowMs);
    const rawLandmarks = result.landmarks?.[0] ?? [];
    const landmarks: HandLandmark[] = rawLandmarks.map((pt) => ({
      x: pt.x,
      y: pt.y,
      z: pt.z ?? 0,
    }));

    const classified = this.classifier.classify(landmarks, nowMs);
    const inferenceLatencyMs = Number((performance.now() - t0).toFixed(2));

    return {
      gesture: classified.gesture,
      rawGesture: classified.rawGesture,
      confidence: classified.confidence,
      landmarks,
      trailPoints: classified.trailPoints,
      inferenceLatencyMs,
      handDetected: landmarks.length === 21,
      timestamp: nowMs,
      movement: classified.movement,
    };
  }

  public getStatus(): EngineStatus {
    return { ...this.status };
  }

  public async dispose(): Promise<void> {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    this.classifier.resetBuffers();
    this.status.ready = false;
  }
}
