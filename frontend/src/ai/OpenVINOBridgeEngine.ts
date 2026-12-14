import { GestureClassifier, GestureClassifierConfig } from "./GestureClassifier";
import { EngineStatus, IGestureInferenceEngine } from "./GestureInferenceEngine";
import { GestureFrameResult, HandLandmark } from "../types";

/**
 * Modular adapter for local Intel OpenVINO inference service (e.g. FastAPI + OpenVINO Runtime).
 * In browser-hosted deployments, MediaPipeBrowserEngine runs client-side with zero setup.
 * On an Intel-powered laptop running `openvino-service/server.py`, this adapter sends frames
 * locally to localhost:8001 for Intel CPU / iGPU OpenVINO execution.
 */
export class OpenVINOBridgeEngine implements IGestureInferenceEngine {
  public readonly backend = "openvino-local" as const;
  private endpointUrl: string;
  private classifier: GestureClassifier;
  private canvas: HTMLCanvasElement | null = null;
  private status: EngineStatus = {
    backend: "openvino-local",
    ready: false,
    initializing: false,
    deviceLabel: "Intel OpenVINO Local Service (Disconnected)",
    error: null,
  };

  constructor(
    endpointUrl = import.meta.env.VITE_OPENVINO_URL || "http://localhost:8001",
    config?: Partial<GestureClassifierConfig>
  ) {
    this.endpointUrl = endpointUrl.replace(/\/$/, "");
    this.classifier = new GestureClassifier(config);
  }

  public async initialize(config?: Partial<GestureClassifierConfig>): Promise<void> {
    if (config) this.classifier.updateConfig(config);
    this.status.initializing = true;
    this.status.error = null;

    try {
      const res = await fetch(`${this.endpointUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        device?: string;
        openvino_available?: boolean;
        model_loaded?: boolean;
      };
      this.status.ready = Boolean(data.model_loaded || data.openvino_available);
      this.status.deviceLabel = `Intel OpenVINO (${data.device || "CPU"})`;
      if (!this.status.ready) {
        this.status.error =
          "OpenVINO service reachable, but IR model is not loaded yet. See docs/OPENVINO_GUIDE.md.";
      }
    } catch {
      this.status.ready = false;
      this.status.error =
        "Local Intel OpenVINO service is not running on this machine. Using MediaPipe Browser Engine instead.";
    } finally {
      this.status.initializing = false;
    }
  }

  public updateConfig(config: Partial<GestureClassifierConfig>): void {
    this.classifier.updateConfig(config);
  }

  public async processFrame(
    video: HTMLVideoElement,
    nowMs = performance.now()
  ): Promise<GestureFrameResult> {
    if (!this.status.ready || video.readyState < 2) {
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

    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 320;
      this.canvas.height = 240;
    }
    const ctx = this.canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to create 2D canvas context for OpenVINO frame capture.");
    }
    ctx.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
    const dataUrl = this.canvas.toDataURL("image/jpeg", 0.72);

    const t0 = performance.now();
    const res = await fetch(`${this.endpointUrl}/infer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: dataUrl }),
    });
    if (!res.ok) {
      throw new Error(`OpenVINO inference HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      landmarks?: HandLandmark[];
      latency_ms?: number;
    };
    const landmarks = payload.landmarks ?? [];
    const classified = this.classifier.classify(landmarks, nowMs);

    return {
      gesture: classified.gesture,
      rawGesture: classified.rawGesture,
      confidence: classified.confidence,
      landmarks,
      trailPoints: classified.trailPoints,
      inferenceLatencyMs: payload.latency_ms ?? Number((performance.now() - t0).toFixed(2)),
      handDetected: landmarks.length === 21,
      timestamp: nowMs,
      movement: classified.movement,
    };
  }

  public getStatus(): EngineStatus {
    return { ...this.status };
  }

  public async dispose(): Promise<void> {
    this.classifier.resetBuffers();
    this.status.ready = false;
  }
}
