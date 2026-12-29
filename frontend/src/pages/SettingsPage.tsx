import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Copy, Check } from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import { Badge, formatDateTime, formatStatus, statusTone } from "../components/StatusBadge";
import { api, ApiError } from "../lib/api";
import { HealthResponse } from "../lib/types";

const EXAMPLE_CAMPAIGN_PATH =
  "/?utm_source=linkedin&utm_medium=organic&utm_campaign=ai_workflow_demo";

export function SettingsPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<HealthResponse>("/api/health", false);
      setHealth(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Backend API unreachable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const fullExampleUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${EXAMPLE_CAMPAIGN_PATH}`
      : EXAMPLE_CAMPAIGN_PATH;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullExampleUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AdminLayout
      title="System & settings"
      subtitle="Live health checks and active demo configuration flags. Secrets and API keys are never exposed."
      actions={
        <button
          type="button"
          onClick={loadHealth}
          className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Recheck health
        </button>
      }
    >
      {error && (
        <div className="mb-5 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {loading && !health ? (
        <p className="text-sm text-[var(--ink-muted)]">Checking services...</p>
      ) : health ? (
        <div className="space-y-6">
          {/* Health cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Backend API
                </h2>
                <Badge tone={statusTone(health.services.backend.status)}>
                  {formatStatus(health.services.backend.status)}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                Express + TypeScript service responding cleanly.
              </p>
              <div className="mt-3 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                Checked: {formatDateTime(health.timestamp)}
              </div>
            </div>

            <div className="panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  PostgreSQL database
                </h2>
                <Badge tone={statusTone(health.services.database.status)}>
                  {formatStatus(health.services.database.status)}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                {health.services.database.status === "ok"
                  ? "Connected via Prisma ORM."
                  : health.services.database.message ?? "Database connection failed."}
              </p>
            </div>

            <div className="panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Python YOLO service
                </h2>
                <Badge
                  tone={statusTone(
                    health.services.visionService.reachable
                      ? health.services.visionService.status
                      : "unreachable"
                  )}
                >
                  {health.services.visionService.reachable ? "Reachable" : "Unreachable"}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                {health.services.visionService.message}
              </p>
            </div>
          </div>

          {/* Runtime mode summary */}
          <section className="panel overflow-hidden">
            <div className="border-b border-[var(--border-hairline)] px-5 py-4">
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Runtime modes and safety defaults
              </h2>
            </div>
            <dl className="divide-y divide-[var(--border-hairline)] text-sm">
              {[
                {
                  label: "Demo mode status",
                  value: health.demoMode ? "Enabled (learning demo)" : "Disabled",
                  tone: health.demoMode ? "amber" : "slate",
                },
                {
                  label: "YOLO model file status",
                  value: health.services.visionService.reachable
                    ? `${
                        health.services.visionService.modelFileExists
                          ? "Model file found"
                          : "Model file missing"
                      } (${formatStatus(health.services.visionService.modelMode)})`
                    : "Unknown (vision service offline)",
                  tone: statusTone(health.services.visionService.modelMode),
                },
                {
                  label: "Email mode status",
                  value:
                    health.emailMode === "simulate"
                      ? "Simulate (default — no real email sent)"
                      : health.emailMode,
                  tone: "teal",
                },
                {
                  label: "AI provider interface",
                  value: health.aiProvider.name,
                  tone: "amber",
                },
                {
                  label: "Optional n8n webhook",
                  value: health.n8nWebhookEnabled
                    ? "Configured"
                    : "Off (backend service layer standalone)",
                  tone: "slate",
                },
                {
                  label: "Max upload limit",
                  value: `${health.maxUploadMb} MB (JPEG, PNG, WEBP)`,
                  tone: "slate",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <dt className="text-xs font-medium text-[var(--ink-secondary)]">
                    {row.label}
                  </dt>
                  <dd>
                    <Badge tone={row.tone as "teal" | "amber" | "slate" | "red"}>
                      {row.value}
                    </Badge>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* GTM test link */}
          <section className="panel p-5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Campaign attribution test URL
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Open the landing page with UTM query values to verify attribution capture and
              LinkedIn score bonus (+10).
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="flex-1 truncate rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                {fullExampleUrl}
              </code>
              <button
                type="button"
                onClick={copyUrl}
                className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </AdminLayout>
  );
}
