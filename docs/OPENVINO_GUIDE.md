# Intel OpenVINO Local Inference Guide

SIGNVERSE uses a modular AI inference abstraction (`frontend/src/ai/GestureInferenceEngine.ts`) so the browser-hosted MediaPipe engine can be complemented or replaced by a local **Intel OpenVINO** inference service on Intel-powered laptops (Intel Core / Core Ultra / Iris Xe / Arc GPU).

## Architecture Comparison

| Mode | Engine | Where It Runs | Use Case |
| :--- | :--- | :--- | :--- |
| **Browser Hosted** | `MediaPipeBrowserEngine` | Browser WebGL / WASM | Public web link, zero installation |
| **Local Intel OpenVINO** | `OpenVINOBridgeEngine` | Local Python FastAPI (`localhost:8001`) + OpenVINO Runtime | Offline laptop demo, Intel CPU / GPU acceleration |

## Running the Local OpenVINO Service

1. **Create a Python 3.10+ environment** inside `openvino-service/`:
   ```bash
   cd openvino-service
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. **Place an OpenVINO IR 21-point Hand Landmark Model**:
   Convert a compatible 21-keypoint hand landmark model (ONNX / TFLite) to OpenVINO IR using `ovc` (`openvino.convert_model`):
   ```bash
   mkdir models
   # Example conversion:
   # ovc hand_landmark.onnx --output_model models/hand_landmark.xml
   ```

3. **Start the OpenVINO Inference Server**:
   ```bash
   # Use CPU, GPU (Intel Iris Xe / Arc), or AUTO:
   set OPENVINO_DEVICE=CPU
   uvicorn server:app --host 127.0.0.1 --port 8001
   ```

4. **Enable in SIGNVERSE UI**:
   Open **Gesture Laboratory** (`/lab`) in SIGNVERSE and select **Intel OpenVINO Local** under *Inference Backend Abstraction*. If the local service is reachable and has a loaded model, SIGNVERSE routes frames locally to `http://127.0.0.1:8001/infer`; otherwise it safely falls back to the browser MediaPipe engine.
