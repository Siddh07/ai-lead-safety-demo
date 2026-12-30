import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Copy, Check } from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import {
  Badge,
  formatDateTime,
  formatStatus,
  statusTone,
} from "../components/StatusBadge";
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
      setError(
        err instanceof ApiError ? err.message : "Backend API unreachable."
      );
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
      title="System"
      subtitle="Live health checks and active demo defaults. Secrets are never exposed."
      actions={
        <button
          type="button"
          onClick={loadHealth}
          className="btn-secondary h-8 px-3 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
          Recheck health
        </button>
      }
    >
      {error && (
        <div
          className="mb-5 rounded-[var(--radius-md)] border p-3.5 text-sm"
          style={{
            backgroundColor: "var(--danger-wash)",
            borderColor: "var(--danger-line)",
            color: "var(--danger)",
          }}
        >
          {error}
        </div>
      )}

      {loading && !health ? (
        <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
          Checking services…
        </p>
      ) : health ? (
        <div className="space-y-6">
          <div
            className="sheet grid gap-px overflow-hidden md:grid-cols-2"
            style={{ backgroundColor: "var(--line)" }}
          >
            <div className="p-5" style={{ backgroundColor: "var(--surface)" }}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Backend API</h2>
                <Badge tone={statusTone(health.services.backend.status)}>
                  {formatStatus(health.services.backend.status)}
                </Badge>
              </div>
              <p
                className="mt-2 text-xs"
                style={{ color: "var(--ink-secondary)" }}
              >
                Express and TypeScript service responding cleanly.
              </p>
              <div
                className="mono-data tabular-nums mt-3 text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                Checked {formatDateTime(health.timestamp)}
              </div>
            </div>

            <div className="p-5" style={{ backgroundColor: "var(--surface)" }}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">PostgreSQL database</h2>
                <Badge tone={statusTone(health.services.database.status)}>
                  {formatStatus(health.services.database.status)}
                </Badge>
              </div>
              <p
                className="mt-2 text-xs"
                style={{ color: "var(--ink-secondary)" }}
              >
                {health.services.database.status === "ok"
                  ? "Connected via Prisma ORM."
                  : health.services.database.message ?? "Database connection failed."}
              </p>
            </div>
          </div>

          <section className="sheet overflow-hidden">
            <div
              className="px-5 py-4"
              style={{ borderBottom: "1px solid var(--line)" }}
            >
              <h2 className="text-base">Runtime modes</h2>
            </div>
            <dl className="divide-y" style={{ borderColor: "var(--line)" }}>
              {[
                {
                  label: "Demo mode",
                  value: health.demoMode ? "Enabled (learning demo)" : "Disabled",
                  tone: health.demoMode ? "amber" : "slate",
                },
                {
                  label: "Email mode",
                  value:
                    health.emailMode === "simulate"
                      ? "Simulate (no real email sent)"
                      : health.emailMode,
                  tone: "teal",
                },
                {
                  label: "AI provider",
                  value: health.aiProvider.name,
                  tone: "amber",
                },
                {
                  label: "Optional n8n webhook",
                  value: health.n8nWebhookEnabled
                    ? "Configured"
                    : "Off (standalone mode)",
                  tone: "slate",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                  style={{ borderColor: "var(--line)" }}
                >
                  <dt
                    className="text-xs font-medium"
                    style={{ color: "var(--ink-secondary)" }}
                  >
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

          <section className="sheet p-5">
            <h2 className="text-sm font-semibold">Campaign test URL</h2>
            <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
              Open the landing page with UTM parameters to verify attribution capture
              and the LinkedIn score bonus.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code
                className="mono-data flex-1 truncate rounded-[var(--radius-sm)] px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--surface-subtle)",
                  border: "1px solid var(--line)",
                  color: "var(--ink)",
                }}
              >
                {fullExampleUrl}
              </code>
              <button
                type="button"
                onClick={copyUrl}
                className="btn-secondary h-9 px-3 text-xs"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </AdminLayout>
  );
}
