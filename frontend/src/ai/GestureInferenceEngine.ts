import { GestureClassifierConfig } from "./GestureClassifier";
import { GestureFrameResult } from "../types";

export type EngineBackendType = "mediapipe-browser" | "openvino-local";

export interface EngineStatus {
  backend: EngineBackendType;
  ready: boolean;
  initializing: boolean;
  deviceLabel: string;
  error: string | null;
}

export interface IGestureInferenceEngine {
  readonly backend: EngineBackendType;
  initialize(config?: Partial<GestureClassifierConfig>): Promise<void>;
  updateConfig(config: Partial<GestureClassifierConfig>): void;
  processFrame(video: HTMLVideoElement, nowMs?: number): Promise<GestureFrameResult>;
  getStatus(): EngineStatus;
  dispose(): Promise<void>;
}
