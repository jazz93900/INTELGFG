# Optional Local Intel OpenVINO Inference Service (FastAPI)
# Install inside a Python 3.10+ virtual environment on an Intel-powered system:
#   pip install -r requirements.txt
# Run:
#   uvicorn server:app --host 127.0.0.1 --port 8001

import base64
import io
import os
import time
from typing import List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    import openvino as ov  # type: ignore
    OPENVINO_AVAILABLE = True
except ImportError:
    ov = None
    OPENVINO_AVAILABLE = False

try:
    import numpy as np
    from PIL import Image
except ImportError:
    np = None
    Image = None

app = FastAPI(title="SIGNVERSE Intel OpenVINO Local Inference Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

OPENVINO_DEVICE = os.getenv("OPENVINO_DEVICE", "CPU")
MODEL_XML_PATH = os.getenv("OPENVINO_HAND_MODEL", "./models/hand_landmark.xml")

compiled_model = None
if OPENVINO_AVAILABLE and os.path.exists(MODEL_XML_PATH):
    core = ov.Core()
    model = core.read_model(MODEL_XML_PATH)
    compiled_model = core.compile_model(model, OPENVINO_DEVICE)


class InferRequest(BaseModel):
    image_base64: str


class Landmark(BaseModel):
    x: float
    y: float
    z: float


class InferResponse(BaseModel):
    landmarks: List[Landmark]
    latency_ms: float
    device: str


@app.get("/health")
def health():
    available_devices: List[str] = []
    if OPENVINO_AVAILABLE:
        available_devices = ov.Core().available_devices
    return {
        "status": "ok",
        "openvino_available": OPENVINO_AVAILABLE,
        "available_devices": available_devices,
        "device": OPENVINO_DEVICE,
        "model_loaded": compiled_model is not None,
        "model_path": MODEL_XML_PATH,
    }


@app.post("/infer", response_model=InferResponse)
def infer(req: InferRequest):
    if not OPENVINO_AVAILABLE or compiled_model is None:
        raise HTTPException(
            status_code=503,
            detail="OpenVINO runtime or IR model (.xml/.bin) is not configured locally. "
            "Use the browser MediaPipe engine or follow docs/OPENVINO_GUIDE.md.",
        )

    if np is None or Image is None:
        raise HTTPException(status_code=500, detail="numpy and pillow are required.")

    t0 = time.perf_counter()
    raw_b64 = req.image_base64.split(",")[-1]
    img_bytes = base64.b64decode(raw_b64)
    image = Image.open(io.BytesIO(img_bytes)).convert("RGB").resize((224, 224))
    arr = np.asarray(image, dtype=np.float32) / 255.0
    tensor = np.transpose(arr, (2, 0, 1))[None, ...]

    infer_request = compiled_model.create_infer_request()
    outputs = infer_request.infer({0: tensor})
    first_out = next(iter(outputs.values())).reshape(-1, 3)

    landmarks = [
        Landmark(x=float(pt[0]), y=float(pt[1]), z=float(pt[2]))
        for pt in first_out[:21]
    ]
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return InferResponse(landmarks=landmarks, latency_ms=latency_ms, device=OPENVINO_DEVICE)
