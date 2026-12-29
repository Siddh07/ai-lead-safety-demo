import {
  DetectionBox,
  ModelMode,
  VisionDetectResponse,
  VisionHealthResponse,
} from "../domain/types";

export interface VisionClient {
  checkHealth(): Promise<VisionHealthResponse>;
  detectImage(
    buffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<VisionDetectResponse>;
}

export class HttpVisionClient implements VisionClient {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number
  ) {}

  private normalizeUrl(pathSegment: string): string {
    return `${this.baseUrl.replace(/\/+$/, "")}${pathSegment}`;
  }

  async checkHealth(): Promise<VisionHealthResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(this.timeoutMs, 5000));
    try {
      const response = await fetch(this.normalizeUrl("/health"), {
        signal: controller.signal,
      });
      if (!response.ok) {
        return {
          reachable: false,
          status: "degraded",
          modelMode: "unknown",
          modelFileExists: false,
          modelPathConfigured: "",
          message: `Python vision service returned HTTP ${response.status}.`,
        };
      }
      const data = (await response.json()) as {
        status?: string;
        modelMode?: ModelMode;
        modelFileExists?: boolean;
        modelPathConfigured?: string;
        message?: string;
      };

      const modelMode: ModelMode | "unknown" =
        data.modelMode === "real_yolo" || data.modelMode === "demo_mock"
          ? data.modelMode
          : "unknown";

      return {
        reachable: true,
        status: data.status === "ok" ? "ok" : "degraded",
        modelMode,
        modelFileExists: Boolean(data.modelFileExists),
        modelPathConfigured: data.modelPathConfigured ?? "",
        message:
          data.message ??
          (modelMode === "demo_mock"
            ? "Vision service running in demo mock mode (model file missing)."
            : "Vision service running with loaded YOLO model."),
      };
    } catch (err) {
      return {
        reachable: false,
        status: "unreachable",
        modelMode: "unknown",
        modelFileExists: false,
        modelPathConfigured: "",
        message:
          "Python YOLO detection service is unreachable. Start vision-service on port 8000 or check VISION_SERVICE_URL.",
        error: err instanceof Error ? err.message : "Network error",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async detectImage(
    buffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<VisionDetectResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
      formData.append("file", blob, filename);

      const response = await fetch(this.normalizeUrl("/detect"), {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        let detail = `Vision service returned HTTP ${response.status}.`;
        try {
          const payload = (await response.json()) as { detail?: string };
          if (payload?.detail) detail = payload.detail;
        } catch {
          // ignore non-JSON body
        }
        throw new Error(detail);
      }

      const data = (await response.json()) as {
        modelMode: ModelMode;
        detections: DetectionBox[];
        personCount: number;
        helmetCount: number;
        imageWidth?: number;
        imageHeight?: number;
        notice?: string;
      };

      return {
        modelMode: data.modelMode === "real_yolo" ? "real_yolo" : "demo_mock",
        detections: Array.isArray(data.detections) ? data.detections : [],
        personCount: Number(data.personCount ?? 0),
        helmetCount: Number(data.helmetCount ?? 0),
        imageWidth: data.imageWidth,
        imageHeight: data.imageHeight,
        notice: data.notice,
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(
          `Vision service request timed out after ${this.timeoutMs}ms.`
        );
      }
      throw err instanceof Error
        ? err
        : new Error("Failed to contact Python YOLO detection service.");
    } finally {
      clearTimeout(timer);
    }
  }
}
