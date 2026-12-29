import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Upload, AlertTriangle, AlertCircle, ShieldCheck, RefreshCw } from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import {
  Badge,
  formatDateTime,
  formatStatus,
  statusTone,
} from "../components/StatusBadge";
import { api, ApiError } from "../lib/api";
import { DetectionBox, DetectionRecord, HealthResponse } from "../lib/types";

interface DetectionRunResponse {
  detectionRecord: DetectionRecord;
  safetyAlert: { id: string; status: string; messageDraft: string } | null;
  workflowRun: { id: string; status: string };
  imageWidth?: number;
  imageHeight?: number;
  notice: string;
}

export function DetectionsPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [history, setHistory] = useState<DetectionRecord[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DetectionRunResponse | null>(null);

  const imageRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadMeta = useCallback(async () => {
    try {
      const [hRes, dRes] = await Promise.all([
        api.get<HealthResponse>("/api/health", false),
        api.get<{ detections: DetectionRecord[] }>("/api/detections"),
      ]);
      setHealth(hRes);
      setHistory(dRes.detections);
    } catch {
      // keep existing state; upload error will show exact backend status
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const drawBoxes = useCallback((boxes: DetectionBox[]) => {
    const img = imageRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    if (!img.naturalWidth || !img.naturalHeight) return;

    canvas.width = img.clientWidth;
    canvas.height = img.clientHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = canvas.width / img.naturalWidth;
    const scaleY = canvas.height / img.naturalHeight;

    boxes.forEach((box) => {
      const x = box.xMin * scaleX;
      const y = box.yMin * scaleY;
      const w = (box.xMax - box.xMin) * scaleX;
      const h = (box.yMax - box.yMin) * scaleY;

      const isHelmet = box.className.toLowerCase() === "helmet";
      const stroke = isHelmet ? "#D97706" : "#0F766E";

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = stroke;
      ctx.strokeRect(x, y, w, h);

      const label = `${box.className} ${(box.confidence * 100).toFixed(0)}%`;
      ctx.font = "600 12px 'IBM Plex Sans', sans-serif";
      const textWidth = ctx.measureText(label).width;
      const labelY = Math.max(y - 20, 0);

      ctx.fillStyle = stroke;
      ctx.fillRect(x, labelY, textWidth + 10, 20);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(label, x + 5, labelY + 14);
    });
  }, []);

  useEffect(() => {
    if (result) {
      drawBoxes(result.detectionRecord.detections);
    } else if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, [result, drawBoxes]);

  const handleFileChange = (selected: File | null) => {
    setError(null);
    setResult(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    if (!selected) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setError("Upload a JPEG, PNG, or WEBP image file.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }

    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleRunDetection = async () => {
    if (!file) return;
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await api.post<DetectionRunResponse>("/api/detections", formData);
      setResult(res);
      await loadMeta();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to run detection against the backend API."
      );
    } finally {
      setRunning(false);
    }
  };

  const vision = health?.services.visionService;

  return (
    <AdminLayout
      title="YOLO detection"
      subtitle="Upload a sample site photo to call the Python FastAPI service. Photos are analyzed in memory and never stored in this repository."
      actions={
        <button
          type="button"
          onClick={loadMeta}
          className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Check service status
        </button>
      }
    >
      {/* Vision service live status banner */}
      {vision && (
        <div
          className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 text-xs ${
            !vision.reachable
              ? "border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]"
              : vision.modelMode === "demo_mock"
              ? "border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]"
              : "border-[#99F6E4] bg-[#CCFBF1]/50 text-[#0F5149]"
          }`}
        >
          <div className="flex items-start gap-2">
            {vision.reachable && vision.modelMode === "real_yolo" ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>
              <strong>
                {!vision.reachable
                  ? "Vision service unreachable"
                  : vision.modelMode === "demo_mock"
                  ? "Demo mock mode active"
                  : "Real YOLO model loaded"}
                :
              </strong>{" "}
              {vision.message}
            </span>
          </div>
          <Badge tone={statusTone(vision.reachable ? vision.modelMode : "unreachable")}>
            {vision.reachable ? formatStatus(vision.modelMode) : "Offline"}
          </Badge>
        </div>
      )}

      {error && (
        <div className="mb-5 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Upload + annotated canvas preview */}
        <section className="panel p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Image preview and bounding boxes
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Classes: <span className="font-mono-tech text-[#0F766E]">person</span> (teal)
                and <span className="font-mono-tech text-[#B45309]">helmet</span> (amber).
              </p>
            </div>
            <label className="btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5" />
              Choose image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          {!previewUrl ? (
            <label className="flex h-72 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-canvas)] p-6 text-center transition-colors hover:bg-[var(--surface-subtle)]">
              <Upload className="h-6 w-6 text-[var(--ink-muted)]" />
              <div className="mt-2 text-sm font-medium text-[var(--ink-primary)]">
                Select a JPEG, PNG, or WEBP image
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                Max {health?.maxUploadMb ?? 5} MB. Do not upload private photos without
                permission.
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[#0F172A]/5">
                <img
                  ref={imageRef}
                  src={previewUrl}
                  alt="Uploaded preview for helmet detection"
                  className="block max-h-[420px] w-full object-contain"
                  onLoad={() => {
                    if (result) drawBoxes(result.detectionRecord.detections);
                  }}
                />
                <canvas
                  ref={canvasRef}
                  className="pointer-events-none absolute left-0 top-0 h-full w-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="truncate text-xs text-[var(--ink-secondary)]">
                  Selected: <span className="font-mono-tech">{file?.name}</span> (
                  {file ? Math.round(file.size / 1024) : 0} KB)
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleFileChange(null)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={running || !file}
                    onClick={handleRunDetection}
                    className="btn-primary px-4 py-1.5 text-xs"
                  >
                    {running ? "Analyzing..." : "Run detection"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Results panel */}
        <section className="panel p-5">
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            Detection output
          </h2>

          {!result ? (
            <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Upload an image and click <strong>Run detection</strong>. Results will show
              the active model mode (real YOLO vs. demo mock), detected bounding box
              coordinates, counts, and whether a safety alert was created for human review.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {result.detectionRecord.modelMode === "demo_mock" && (
                <div className="rounded-md border border-[#FCD34D] bg-[#FEF3C7] p-3 text-xs text-[#92400E]">
                  <strong>DEMO MOCK RESULT (not real YOLO):</strong> {result.notice}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="panel-subtle p-3">
                  <div className="text-xs text-[var(--ink-secondary)]">Persons</div>
                  <div className="mt-0.5 tabular-nums font-['Space_Grotesk'] text-xl font-semibold text-[#0F766E]">
                    {result.detectionRecord.personCount}
                  </div>
                </div>
                <div className="panel-subtle p-3">
                  <div className="text-xs text-[var(--ink-secondary)]">Helmets</div>
                  <div className="mt-0.5 tabular-nums font-['Space_Grotesk'] text-xl font-semibold text-[#B45309]">
                    {result.detectionRecord.helmetCount}
                  </div>
                </div>
                <div className="panel-subtle p-3">
                  <div className="text-xs text-[var(--ink-secondary)]">Mode</div>
                  <div className="mt-1">
                    <Badge tone={statusTone(result.detectionRecord.modelMode)}>
                      {formatStatus(result.detectionRecord.modelMode)}
                    </Badge>
                  </div>
                </div>
              </div>

              {result.safetyAlert ? (
                <div className="rounded-md border border-[#FECACA] bg-[#FEE2E2]/65 p-3 text-xs text-[#991B1B]">
                  <div className="font-semibold">
                    Safety alert created ({formatStatus(result.safetyAlert.status)})
                  </div>
                  <p className="mt-1">
                    Person count exceeded helmet count (demo heuristic). Review and approve
                    or reject the draft message on the{" "}
                    <Link to="/safety-alerts" className="underline font-medium">
                      Safety alerts page
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div className="rounded-md border border-[#99F6E4] bg-[#CCFBF1]/45 p-3 text-xs text-[#0F5149]">
                  No safety alert created based on the current count rule.
                </div>
              )}

              <div className="overflow-x-auto rounded-md border border-[var(--border-hairline)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                    <tr>
                      <th className="px-2.5 py-2">Class</th>
                      <th className="px-2.5 py-2">Conf.</th>
                      <th className="px-2.5 py-2">Box (xMin, yMin, xMax, yMax)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {result.detectionRecord.detections.map((d, i) => (
                      <tr key={i}>
                        <td className="px-2.5 py-2 font-mono-tech font-medium">
                          {d.className}
                        </td>
                        <td className="px-2.5 py-2 tabular-nums">
                          {(d.confidence * 100).toFixed(1)}%
                        </td>
                        <td className="px-2.5 py-2 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                          [{d.xMin}, {d.yMin}, {d.xMax}, {d.yMax}]
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Saved detection records table */}
      <section className="panel mt-6 overflow-hidden">
        <div className="border-b border-[var(--border-hairline)] px-5 py-4">
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            Saved detection records
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Metadata only — image files are not persisted in the repository.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3">Image name</th>
                <th className="px-4 py-3 text-right">Persons</th>
                <th className="px-4 py-3 text-right">Helmets</th>
                <th className="px-4 py-3">Model mode</th>
                <th className="px-4 py-3">Alert status</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                    No detection records yet.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-4 py-3 font-mono-tech text-[var(--ink-primary)]">
                      {rec.imageName}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{rec.personCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{rec.helmetCount}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(rec.modelMode)}>
                        {formatStatus(rec.modelMode)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {rec.alertStatus ? (
                        <Badge tone={statusTone(rec.alertStatus)}>
                          {formatStatus(rec.alertStatus)}
                        </Badge>
                      ) : (
                        <span className="text-[var(--ink-muted)]">No alert</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-muted)]">
                      {formatDateTime(rec.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}
