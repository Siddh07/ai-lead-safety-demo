import io

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

client = TestClient(app)


def _make_png_bytes(width: int = 320, height: int = 240) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color=(210, 218, 226))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_reports_mode_cleanly():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["modelMode"] in {"real_yolo", "demo_mock"}
    assert "modelFileExists" in body


def test_detect_returns_demo_mock_when_model_missing(monkeypatch):
    monkeypatch.setenv("YOLO_MODEL_PATH", "./models/does_not_exist.pt")
    png_bytes = _make_png_bytes(400, 300)

    response = client.post(
        "/detect",
        files={"file": ("test.png", png_bytes, "image/png")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["modelMode"] == "demo_mock"
    assert body["personCount"] == 2
    assert body["helmetCount"] == 1
    assert len(body["detections"]) == 3
    assert "DEMO MOCK" in body["notice"]
    assert body["imageWidth"] == 400
    assert body["imageHeight"] == 300


def test_detect_rejects_invalid_mime_type():
    response = client.post(
        "/detect",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert response.status_code == 400


def test_detect_rejects_corrupted_image_bytes():
    response = client.post(
        "/detect",
        files={"file": ("broken.png", b"not-a-real-png", "image/png")},
    )
    assert response.status_code == 400
