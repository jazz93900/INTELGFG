import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Cpu,
  Hand,
  Keyboard,
  RefreshCw,
} from "lucide-react";
import { HAND_CONNECTIONS } from "../ai/GestureClassifier";
import { IGestureInferenceEngine } from "../ai/GestureInferenceEngine";
import { MediaPipeBrowserEngine } from "../ai/MediaPipeBrowserEngine";
import { OpenVINOBridgeEngine } from "../ai/OpenVINOBridgeEngine";
import { useGame } from "../context/GameContext";
import {
  ACTION_LABELS,
  GameActionId,
  GESTURE_LABELS,
  GestureFrameResult,
  GestureMovementVector,
  SupportedGestureId,
} from "../types";

interface GestureOverlayProps {
  active?: boolean;
  compact?: boolean;
  onGestureAction?: (action: GameActionId, frame: GestureFrameResult) => void;
  onMovementChange?: (movement: GestureMovementVector) => void;
  onFrameResult?: (frame: GestureFrameResult) => void;
  onLatencySample?: (ms: number) => void;
}

const NEUTRAL_MOVEMENT: GestureMovementVector = {
  x: 0,
  z: 0,
  jump: false,
  palmX: 0.5,
  palmY: 0.54,
  directionLabel: "Center (Hold)",
};

export const GestureOverlay: React.FC<GestureOverlayProps> = ({
  active = true,
  compact = false,
  onGestureAction,
  onMovementChange,
  onFrameResult,
  onLatencySample,
}) => {
  const { gesturePrefs, inferenceBackend } = useGame();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<IGestureInferenceEngine | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const onActionRef = useRef(onGestureAction);
  const onMovementRef = useRef(onMovementChange);
  const onFrameRef = useRef(onFrameResult);
  const onLatencyRef = useRef(onLatencySample);
  onActionRef.current = onGestureAction;
  onMovementRef.current = onMovementChange;
  onFrameRef.current = onFrameResult;
  onLatencyRef.current = onLatencySample;

  const [gestureMoveEnabled, setGestureMoveEnabled] = useState(true);
  const gestureMoveEnabledRef = useRef(gestureMoveEnabled);
  gestureMoveEnabledRef.current = gestureMoveEnabled;

  const prefsRef = useRef(gesturePrefs);
  prefsRef.current = gesturePrefs;

  const [cameraState, setCameraState] = useState<
    "initializing" | "active" | "denied" | "unavailable"
  >("initializing");
  const [statusLabel, setStatusLabel] = useState("Initializing AI Hand Tracking...");
  const [deviceLabel, setDeviceLabel] = useState("MediaPipe HandLandmarker");
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [frameState, setFrameState] = useState<GestureFrameResult>({
    gesture: "none",
    rawGesture: "none",
    confidence: 0,
    landmarks: [],
    trailPoints: [],
    inferenceLatencyMs: 0,
    handDetected: false,
    timestamp: 0,
  });
  const [restartNonce, setRestartNonce] = useState(0);

  useEffect(() => {
    engineRef.current?.updateConfig({
      confidenceThreshold: gesturePrefs.confidenceThreshold,
      smoothingFrames: gesturePrefs.smoothingFrames,
      sensitivity: gesturePrefs.sensitivity,
    });
  }, [
    gesturePrefs.confidenceThreshold,
    gesturePrefs.smoothingFrames,
    gesturePrefs.sensitivity,
  ]);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    async function acquireCameraStream(preferredDeviceId?: string): Promise<MediaStream> {
      const candidates: MediaStreamConstraints[] = preferredDeviceId
        ? [
            { video: { deviceId: { exact: preferredDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
            { video: { deviceId: { exact: preferredDeviceId } }, audio: false },
            { video: true, audio: false },
          ]
        : [
            { video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false },
            { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
            { video: true, audio: false },
          ];

      let lastErr: unknown;
      for (const constraints of candidates) {
        try {
          return await navigator.mediaDevices.getUserMedia(constraints);
        } catch (err) {
          lastErr = err;
          const name = err instanceof DOMException ? err.name : "";
          // Stop immediately on permission denial; only retry on device/constraint errors
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            throw err;
          }
        }
      }

      // Final fallback: enumerate video inputs and try first available deviceId explicitly
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      const cams = devices.filter((d) => d.kind === "videoinput");
      setVideoDevices(cams);
      if (cams.length > 0) {
        return await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: cams[0].deviceId } },
          audio: false,
        });
      }

      throw lastErr instanceof Error ? lastErr : new Error("No camera device found");
    }

    async function start() {
      setCameraState("initializing");
      setStatusLabel("Requesting webcam access...");

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState("unavailable");
        setStatusLabel("Webcam API unavailable — Keyboard & Mouse ready");
        return;
      }

      try {
        const stream = await acquireCameraStream(selectedDeviceId || undefined);

        // Refresh camera list with labels now that permission is granted
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        const cams = devices.filter((d) => d.kind === "videoinput");
        if (!cancelled) {
          setVideoDevices(cams);
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setStatusLabel("Loading Hand Landmark AI model...");

        let engine: IGestureInferenceEngine;
        if (inferenceBackend === "openvino-local") {
          const ov = new OpenVINOBridgeEngine(undefined, prefsRef.current);
          await ov.initialize(prefsRef.current);
          if (ov.getStatus().ready) {
            engine = ov;
          } else {
            engine = new MediaPipeBrowserEngine(prefsRef.current);
            await engine.initialize(prefsRef.current);
          }
        } else {
          engine = new MediaPipeBrowserEngine(prefsRef.current);
          await engine.initialize(prefsRef.current);
        }

        if (cancelled) {
          await engine.dispose();
          return;
        }

        engineRef.current = engine;
        setDeviceLabel(engine.getStatus().deviceLabel);
        setCameraState("active");
        setStatusLabel("Ready — Show your hand to cast spells");

        let lastUiUpdate = 0;
        let lastTriggeredAt = 0;
        let lastHandSeenAt = performance.now();

        const loop = async () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (video && engineRef.current && video.readyState >= 2) {
            try {
              const res = await engineRef.current.processFrame(video, performance.now());

              if (res.inferenceLatencyMs > 0) {
                onLatencyRef.current?.(res.inferenceLatencyMs);
              }

              // Emit movement steering (forward/back/sideways + jump)
              const nowPerf = performance.now();
              if (res.handDetected) {
                lastHandSeenAt = nowPerf;
                if (gestureMoveEnabledRef.current && res.movement) {
                  onMovementRef.current?.(res.movement);
                } else {
                  onMovementRef.current?.(NEUTRAL_MOVEMENT);
                }
              } else if (nowPerf - lastHandSeenAt > 200) {
                onMovementRef.current?.(NEUTRAL_MOVEMENT);
              }

              // Draw mirrored landmarks & trail on canvas
              if (canvas) {
                const ctx = canvas.getContext("2d");
                if (ctx) {
                  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
                    canvas.width = video.videoWidth || 640;
                    canvas.height = video.videoHeight || 480;
                  }
                  ctx.clearRect(0, 0, canvas.width, canvas.height);

                  // Virtual joystick guide for palm steering
                  if (gestureMoveEnabledRef.current) {
                    const cx = canvas.width * 0.5;
                    const cy = canvas.height * 0.54;
                    const deadR = Math.min(canvas.width, canvas.height) * 0.11;
                    ctx.beginPath();
                    ctx.arc(cx, cy, deadR, 0, Math.PI * 2);
                    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
                    ctx.lineWidth = 1.5;
                    ctx.setLineDash([4, 4]);
                    ctx.stroke();
                    ctx.setLineDash([]);

                    if (res.handDetected && res.movement) {
                      const px = res.movement.palmX * canvas.width;
                      const py = res.movement.palmY * canvas.height;
                      ctx.beginPath();
                      ctx.moveTo(cx, cy);
                      ctx.lineTo(px, py);
                      ctx.strokeStyle = res.movement.jump
                        ? "rgba(253, 230, 138, 0.85)"
                        : "rgba(34, 211, 238, 0.65)";
                      ctx.lineWidth = 2;
                      ctx.stroke();

                      ctx.beginPath();
                      ctx.arc(px, py, 6, 0, Math.PI * 2);
                      ctx.fillStyle = res.movement.jump ? "#FDE68A" : "#38BDF8";
                      ctx.fill();
                    }
                  }

                  // Circular trajectory trail
                  if (res.trailPoints.length > 2) {
                    ctx.beginPath();
                    res.trailPoints.forEach((pt, idx) => {
                      const x = (1 - pt.x) * canvas.width;
                      const y = pt.y * canvas.height;
                      if (idx === 0) ctx.moveTo(x, y);
                      else ctx.lineTo(x, y);
                    });
                    ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
                    ctx.lineWidth = 3;
                    ctx.stroke();
                  }

                  // 21 hand landmarks
                  if (res.landmarks.length === 21) {
                    ctx.strokeStyle =
                      res.gesture !== "none" ? "#22D3EE" : "rgba(192, 132, 252, 0.85)";
                    ctx.lineWidth = 2.5;
                    for (const [a, b] of HAND_CONNECTIONS) {
                      const p1 = res.landmarks[a];
                      const p2 = res.landmarks[b];
                      ctx.beginPath();
                      ctx.moveTo((1 - p1.x) * canvas.width, p1.y * canvas.height);
                      ctx.lineTo((1 - p2.x) * canvas.width, p2.y * canvas.height);
                      ctx.stroke();
                    }
                    for (let i = 0; i < res.landmarks.length; i++) {
                      const pt = res.landmarks[i];
                      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
                      ctx.beginPath();
                      ctx.arc(
                        (1 - pt.x) * canvas.width,
                        pt.y * canvas.height,
                        isTip ? 5 : 3.2,
                        0,
                        Math.PI * 2
                      );
                      ctx.fillStyle = isTip ? "#FDE68A" : "#22D3EE";
                      ctx.fill();
                    }
                  }
                }
              }

              onFrameRef.current?.(res);

              const now = performance.now();
              if (now - lastUiUpdate > 85) {
                lastUiUpdate = now;
                setFrameState(res);
                setStatusLabel(
                  res.handDetected
                    ? res.gesture !== "none"
                      ? `Recognized: ${GESTURE_LABELS[res.gesture as SupportedGestureId].name}`
                      : "Hand tracked — hold gesture steady"
                    : "Show your hand in frame"
                );
              }

              if (res.gesture !== "none" && now - lastTriggeredAt > 360) {
                lastTriggeredAt = now;
                const action = prefsRef.current.mappings[res.gesture as SupportedGestureId];
                if (action) {
                  onActionRef.current?.(action, res);
                }
              }
            } catch {
              // ignore transient single-frame errors
            }
          }

          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : "";
        const devices = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) ?? [];
        const cams = devices.filter((d) => d.kind === "videoinput");
        setVideoDevices(cams);

        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraState("denied");
          setStatusLabel("Camera permission denied — Keyboard & Mouse active");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError" || cams.length === 0) {
          setCameraState("unavailable");
          setStatusLabel("No webcam detected — check camera connection or Windows privacy (Keyboard fallback active)");
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setCameraState("unavailable");
          setStatusLabel("Camera is in use by another app — Keyboard fallback active");
        } else {
          setCameraState("unavailable");
          setStatusLabel(
            err instanceof Error
              ? `${err.message} — Keyboard fallback active`
              : "Camera unavailable — Keyboard fallback active"
          );
        }
      }
    }

    void start();

    const handleDeviceChange = () => {
      if (!cancelled) setRestartNonce((n) => n + 1);
    };
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);

    return () => {
      cancelled = true;
      onMovementRef.current?.(NEUTRAL_MOVEMENT);
      navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      void engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [active, inferenceBackend, restartNonce, selectedDeviceId]);

  const activeGesture = frameState.gesture !== "none" ? (frameState.gesture as SupportedGestureId) : null;
  const mappedAction = activeGesture ? gesturePrefs.mappings[activeGesture] : null;
  const confidencePct = Math.round(frameState.confidence * 100);

  return (
    <div className="arcane-panel overflow-hidden rounded-2xl p-3 shadow-arcane-violet">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {cameraState === "active" ? (
            <Camera className="h-4 w-4 text-arcane-cyan" />
          ) : (
            <CameraOff className="h-4 w-4 text-amber-400" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Gesture Vision
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onMovementChange && (
            <button
              type="button"
              onClick={() => {
                const next = !gestureMoveEnabled;
                setGestureMoveEnabled(next);
                if (!next) onMovementRef.current?.(NEUTRAL_MOVEMENT);
              }}
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                gestureMoveEnabled
                  ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-700 bg-slate-900/80 text-slate-400"
              }`}
              title="Toggle palm movement steering & thumbs-up jump"
            >
              Move: {gestureMoveEnabled ? "ON" : "OFF"}
            </button>
          )}
          {frameState.inferenceLatencyMs > 0 && (
            <span className="rounded-md bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
              {frameState.inferenceLatencyMs.toFixed(1)} ms
            </span>
          )}
          <button
            type="button"
            onClick={() => setRestartNonce((n) => n + 1)}
            className="rounded-md border border-slate-700 bg-slate-900/80 p-1 text-slate-300 hover:border-cyan-400 hover:text-white"
            title="Restart webcam & AI tracker"
            aria-label="Restart webcam and AI tracker"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live Video + Landmark Canvas */}
      <div
        className={`relative overflow-hidden rounded-xl border border-violet-500/30 bg-midnight-950 ${
          compact ? "aspect-[4/3]" : "aspect-video"
        }`}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          className={`h-full w-full -scale-x-100 object-cover ${
            cameraState === "active" ? "opacity-90" : "opacity-0"
          }`}
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {cameraState !== "active" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <Keyboard className="h-8 w-8 text-amber-300" />
            <p className="text-xs font-semibold text-slate-200">{statusLabel}</p>
            <p className="text-[11px] text-slate-400">
              Play seamlessly with <kbd className="rounded bg-slate-800 px-1.5 py-0.5">Space</kbd>{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">J</kbd>{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">K</kbd>{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">L</kbd> or click spell pads.
            </p>
            <button
              type="button"
              onClick={() => setRestartNonce((n) => n + 1)}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Retry Camera</span>
            </button>
          </div>
        )}

        {/* Status Pill */}
        <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-midnight-950/85 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur">
          <span
            className={`h-2 w-2 rounded-full ${
              frameState.handDetected
                ? "bg-emerald-400"
                : cameraState === "active"
                ? "bg-amber-400"
                : "bg-slate-500"
            }`}
          />
          <span className="max-w-[200px] truncate">{statusLabel}</span>
        </div>
      </div>

      {/* Telemetry Readouts */}
      <div className="mt-3 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-400">
            <Hand className="h-3.5 w-3.5 text-violet-300" />
            Recognized Gesture
          </span>
          <span className="font-semibold text-white">
            {activeGesture ? GESTURE_LABELS[activeGesture].name : "—"}
          </span>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-slate-400">Confidence</span>
            <span className="font-mono text-cyan-300">{confidencePct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-cyan-400 to-amber-300 transition-all duration-100"
              style={{ width: `${Math.min(100, confidencePct)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-midnight-950/80 px-2.5 py-1.5">
          <span className="text-slate-400">Mapped Spell</span>
          <span
            className="font-semibold"
            style={{
              color: mappedAction ? ACTION_LABELS[mappedAction].color : "#94A3B8",
            }}
          >
            {mappedAction ? ACTION_LABELS[mappedAction].name : "None"}
          </span>
        </div>

        {onMovementChange && (
          <div className="rounded-lg border border-slate-800 bg-midnight-950/80 px-2.5 py-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Gesture Move</span>
              <span className="font-semibold text-cyan-300">
                {gestureMoveEnabled
                  ? frameState.movement?.directionLabel ?? "Center (Hold)"
                  : "Disabled"}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Palm Up/Down/L/R = Move • 👍 Thumbs-Up = Jump
            </p>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
          <Cpu className="h-3 w-3 shrink-0 text-cyan-400" />
          <span className="truncate">{deviceLabel}</span>
        </div>

        {videoDevices.length > 1 && (
          <select
            value={selectedDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
            aria-label="Select webcam device"
            className="w-full rounded-lg border border-slate-700 bg-midnight-950/90 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-cyan-400"
          >
            <option value="">Default Camera</option>
            {videoDevices.map((cam, idx) => (
              <option key={cam.deviceId || idx} value={cam.deviceId}>
                {cam.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
};
