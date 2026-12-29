from __future__ import annotations

import io
import os
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
TARGET_CLASSES = {"person", "helmet"}

ModelMode = Literal["real_yolo", "demo_mock"]


class DetectionBox(BaseModel):
    className: str
    confidence: float
    xMin: float
    yMin: float
    xMax: float
    yMax: float


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    modelMode: ModelMode
    modelFileExists: bool
    modelPathConfigured: str
    ultralyticsAvailable: bool
    opencvAvailable: bool
    message: str


class DetectResponse(BaseModel):
    modelMode: ModelMode
    detections: list[DetectionBox]
    personCount: int
    helmetCount: int
    imageWidth: int
    imageHeight: int
    notice: str


def _library_available(module_name: str) -> bool:
    try:
        __import__(module_name)
        return True
    except ImportError:
        return False


def get_settings() -> dict[str, Any]:
    raw_path = os.getenv("YOLO_MODEL_PATH", "./models/best.pt").strip()
    max_mb = float(os.getenv("MAX_UPLOAD_MB", "5"))
    conf = float(os.getenv("YOLO_CONFIDENCE_THRESHOLD", "0.25"))
    cors_origin = os.getenv("CORS_ORIGIN", "http://localhost:5173")
    return {
        "model_path": raw_path,
        "max_bytes": int(max_mb * 1024 * 1024),
        "confidence": conf,
        "cors_origins": [o.strip() for o in cors_origin.split(",") if o.strip()],
    }


def _model_exists(model_path: str) -> bool:
    if not model_path:
        return False
    return Path(model_path).is_file()


_cached_model: Any = None
_cached_model_path: str | None = None


def _load_yolo_model(model_path: str) -> Any:
    global _cached_model, _cached_model_path
    if _cached_model is not None and _cached_model_path == model_path:
        return _cached_model

    from ultralytics import YOLO  # type: ignore[import-not-found]

    _cached_model = YOLO(model_path)
    _cached_model_path = model_path
    return _cached_model


def _build_demo_mock_detections(width: int, height: int) -> list[DetectionBox]:
    """Return deterministic, clearly labelled mock boxes for UI testing only.

    Produces 2 persons and 1 helmet so the missing-helmet safety alert flow
    can be demonstrated safely without a trained .pt model file.
    """
    return [
        DetectionBox(
            className="person",
            confidence=0.91,
            xMin=round(width * 0.10, 1),
            yMin=round(height * 0.14, 1),
            xMax=round(width * 0.40, 1),
            yMax=round(height * 0.90, 1),
        ),
        DetectionBox(
            className="helmet",
            confidence=0.84,
            xMin=round(width * 0.17, 1),
            yMin=round(height * 0.14, 1),
            xMax=round(width * 0.33, 1),
            yMax=round(height * 0.31, 1),
        ),
        DetectionBox(
            className="person",
            confidence=0.86,
            xMin=round(width * 0.56, 1),
            yMin=round(height * 0.16, 1),
            xMax=round(width * 0.86, 1),
            yMax=round(height * 0.90, 1),
        ),
    ]


def _run_real_yolo(
    image: Image.Image, model_path: str, confidence: float
) -> list[DetectionBox]:
    import cv2  # type: ignore[import-not-found]
    import numpy as np  # type: ignore[import-not-found]

    model = _load_yolo_model(model_path)
    rgb = np.array(image.convert("RGB"))
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

    results = model.predict(source=bgr, conf=confidence, verbose=False)
    detections: list[DetectionBox] = []

    if not results:
        return detections

    result = results[0]
    names = result.names or {}
    boxes = result.boxes
    if boxes is None:
        return detections

    for box in boxes:
        cls_id = int(box.cls[0].item())
        raw_name = str(names.get(cls_id, "")).strip().lower()
        # Allow minor synonym mapping from common hardhat datasets
        if raw_name in {"hardhat", "safety helmet", "safety_helmet"}:
            normalized = "helmet"
        elif raw_name in TARGET_CLASSES:
            normalized = raw_name
        else:
            continue

        x1, y1, x2, y2 = [round(float(v), 1) for v in box.xyxy[0].tolist()]
        conf_val = round(float(box.conf[0].item()), 3)
        detections.append(
            DetectionBox(
                className=normalized,
                confidence=conf_val,
                xMin=x1,
                yMin=y1,
                xMax=x2,
                yMax=y2,
            )
        )
    return detections


app = FastAPI(
    title="AI Lead and Safety Workflow Demo — Vision Service",
    version="0.1.0",
    description=(
        "Local demo FastAPI service for person and helmet detection. "
        "Loads an Ultralytics YOLO model when YOLO_MODEL_PATH exists; otherwise "
        "returns explicitly labelled demo mock detections for UI testing."
    ),
)

_initial = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=_initial["cors_origins"] or ["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    settings = get_settings()
    model_path = settings["model_path"]
    model_exists = _model_exists(model_path)
    ultra_ok = _library_available("ultralytics")
    cv2_ok = _library_available("cv2")

    if model_exists and ultra_ok and cv2_ok:
        return HealthResponse(
            status="ok",
            modelMode="real_yolo",
            modelFileExists=True,
            modelPathConfigured=model_path,
            ultralyticsAvailable=True,
            opencvAvailable=True,
            message="Model file found and Ultralytics YOLO + OpenCV are available.",
        )

    reasons: list[str] = []
    if not model_exists:
        reasons.append(f"model file not found at '{model_path}'")
    if not ultra_ok:
        reasons.append("ultralytics package not installed")
    if not cv2_ok:
        reasons.append("opencv (cv2) package not installed")

    return HealthResponse(
        status="ok",
        modelMode="demo_mock",
        modelFileExists=model_exists,
        modelPathConfigured=model_path,
        ultralyticsAvailable=ultra_ok,
        opencvAvailable=cv2_ok,
        message=(
            "Running in DEMO MOCK mode ("
            + ", ".join(reasons)
            + "). Mock boxes are for UI workflow testing only."
        ),
    )


@app.post("/detect", response_model=DetectResponse)
async def detect(file: UploadFile = File(...)) -> DetectResponse:
    settings = get_settings()

    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image type. Upload JPEG, PNG, or WEBP.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    if len(raw_bytes) > settings["max_bytes"]:
        max_mb = round(settings["max_bytes"] / (1024 * 1024), 1)
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds max upload size of {max_mb} MB.",
        )

    try:
        image = Image.open(io.BytesIO(raw_bytes))
        image.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Uploaded file could not be decoded as a valid image.",
        )

    width, height = image.size
    model_path = settings["model_path"]
    model_exists = _model_exists(model_path)
    ultra_ok = _library_available("ultralytics")
    cv2_ok = _library_available("cv2")

    if model_exists and ultra_ok and cv2_ok:
        try:
            detections = _run_real_yolo(image, model_path, settings["confidence"])
            mode: ModelMode = "real_yolo"
            notice = (
                "Real YOLO inference executed using the configured local model file. "
                "Human verification is still required before acting on safety alerts."
            )
        except Exception as exc:  # pragma: no cover - runtime model failure
            raise HTTPException(
                status_code=500,
                detail=f"Failed to run YOLO inference on model file: {exc}",
            )
    else:
        detections = _build_demo_mock_detections(width, height)
        mode = "demo_mock"
        notice = (
            "DEMO MOCK — Not a real YOLO result. No trained .pt model file or "
            "Ultralytics runtime is active; returned fixed sample boxes for UI testing."
        )

    person_count = sum(1 for d in detections if d.className == "person")
    helmet_count = sum(1 for d in detections if d.className == "helmet")

    return DetectResponse(
        modelMode=mode,
        detections=detections,
        personCount=person_count,
        helmetCount=helmet_count,
        imageWidth=width,
        imageHeight=height,
        notice=notice,
    )
