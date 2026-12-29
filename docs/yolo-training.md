# YOLO Training Guide (`person` and `helmet`)

> **Honesty notice:** This demo repository does **not** include a trained model file, a dataset, or claimed accuracy numbers. Until you train your own model on legally sourced images and record real validation output, the Python FastAPI service runs in **DEMO MOCK mode** for UI testing only.

---

## 1. Choose target classes

Keep the first learning version small and clear with two classes:

| Class ID | Class name | Description |
| --- | --- | --- |
| `0` | `person` | Visible person / worker in the frame |
| `1` | `helmet` | Safety helmet / hard hat worn on a head (or held/visible) |

> Note on the demo alert rule: The current backend checks `personCount > 0 && helmetCount < personCount`. This is a simple learning heuristic, **not** spatial person-to-helmet matching (IoU / head-region association). If two people stand in a frame and one holds two helmets, the count rule can be fooled. Add spatial matching before relying on it for real work.

---

## 2. Collect images with legal use only

- Only use photos you took yourself **with permission**, or public datasets with a clear open license permitting your use (for example CC BY / CC0).
- **Do not** scrape random private site photos, CCTV footage, or copyrighted images.
- **Do not** commit raw photos, personal faces, or trained `.pt` weights to Git. (`.gitignore` already excludes `datasets/`, `uploads/`, and `*.pt`.)
- Aim for varied lighting, camera angles, indoor/outdoor backgrounds, hard-hat colors, and both helmet-on and helmet-off examples.

---

## 3. Label bounding boxes

Use a labeling tool that exports standard YOLO detection format:

- [Roboflow](https://roboflow.com) (browser-based, dataset splits, YOLO export)
- [Label Studio](https://labelstud.io) (self-hosted open source)
- [makesense.ai](https://www.makesense.ai) (free browser tool, local-only option)

Labeling consistency tips:
- Draw tight boxes around the full visible `person`.
- Draw tight boxes around each visible `helmet` (skip blurry blobs you cannot verify).
- Keep class names exact (`person`, `helmet`).
- Include negative examples (empty scenes or persons without helmets) so the model learns when `helmet` is absent.

---

## 4. Export YOLO format labels

Each image gets a matching `.txt` file with the same base filename. Every line represents one box with normalized coordinates in `[0, 1]`:

```text
<class_id> <x_center> <y_center> <width> <height>
```

Example `frame_001.txt`:

```text
0 0.320 0.540 0.240 0.720
1 0.322 0.215 0.110 0.130
```

---

## 5. Folder structure

Create a dataset folder outside Git tracking (for example `datasets/helmet_demo/`):

```text
datasets/
  helmet_demo/
    data.yaml
    images/
      train/
        frame_001.jpg
        frame_002.jpg
      val/
        frame_101.jpg
    labels/
      train/
        frame_001.txt
        frame_002.txt
      val/
        frame_101.txt
```

A common starting split is 80% `train` and 20% `val` (plus a separate held-out `test` folder you never touch during tuning).

---

## 6. `data.yaml` example

```yaml
path: ./datasets/helmet_demo
train: images/train
val: images/val

names:
  0: person
  1: helmet
```

---

## 7. Install YOLO dependencies and train

Inside a Python virtual environment:

```bash
cd vision-service
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
pip install -r requirements-yolo.txt
```

Run training (starting from the lightweight `yolo11n.pt` base model):

```bash
yolo detect train data=datasets/helmet_demo/data.yaml model=yolo11n.pt epochs=50 imgsz=640
```

Training outputs land under `runs/detect/train/` (weights in `runs/detect/train/weights/best.pt`).

---

## 8. Validate and understand metrics

Run validation against the `val` split:

```bash
yolo detect val model=runs/detect/train/weights/best.pt data=datasets/helmet_demo/data.yaml
```

Key metrics Ultralytics prints (record **your actual output**; do not estimate or copy someone else's numbers):

- **Precision (`P`)**: Out of all boxes the model predicted as `helmet`, how many were actually helmets? Low precision means many false alarms.
- **Recall (`R`)**: Out of all real helmets in the images, how many did the model find? Low recall means missed objects.
- **mAP50**: Mean Average Precision at IoU threshold 0.50 across classes. Higher means predicted boxes both classify correctly and overlap ground truth at least 50%.
- **Confusion matrix**: Grid showing which classes were confused with each other or missed as background (for example `helmet` predicted as background = missed helmet; yellow cap predicted as `helmet` = false positive).

---

## 9. Test on new unseen images

Test on fresh images **not** used in `train` or `val`:

```bash
yolo detect predict model=runs/detect/train/weights/best.pt source=path/to/new_test_images conf=0.25 save=True
```

Inspect every saved image visually.

---

## 10. Place `best.pt` and set `YOLO_MODEL_PATH`

Copy the trained weights locally (never commit `.pt` to Git):

```bash
cp runs/detect/train/weights/best.pt vision-service/models/best.pt
```

Configure `.env`:

```env
YOLO_MODEL_PATH=./models/best.pt
YOLO_CONFIDENCE_THRESHOLD=0.25
```

Restart `vision-service` and check `GET http://localhost:8000/health` (or the **System & settings** page). It should switch from `demo_mock` to `real_yolo`.

---

## 11. Common failure modes to watch for

- **False positive**: Model draws a `helmet` box on a yellow bucket, cap, glare, or rounded object.
- **False negative**: Model fails to detect a real `person` or real `helmet` (lighting, backlight, occlusion, small distance scale).
- **Missed helmet**: Worker is wearing a helmet partially turned away or behind equipment, triggering a false missing-helmet safety alert.
- **Wrong box**: Box covers the whole upper body or drifts off the head, lowering IoU overlap.
- **Low confidence**: Real object scored below `YOLO_CONFIDENCE_THRESHOLD` (for example `0.18` when threshold is `0.25`), so it gets dropped.

---

## 12. Accuracy honesty rule

Do **not** state percentages like "95% accurate" anywhere in a demo, resume, or README unless you can attach the exact dataset description, split counts, validation command, and real `runs/detect/val/` output generated from that dataset.
