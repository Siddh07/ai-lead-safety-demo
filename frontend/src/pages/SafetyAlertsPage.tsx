import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, RefreshCw, AlertCircle } from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import {
  Badge,
  formatDateTime,
  formatStatus,
  statusTone,
} from "../components/StatusBadge";
import { api, ApiError } from "../lib/api";
import { SafetyAlertDetail, SafetyAlertRecord } from "../lib/types";

export function SafetyAlertsPage() {
  const [alerts, setAlerts] = useState<SafetyAlertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SafetyAlertDetail | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ alerts: SafetyAlertRecord[] }>("/api/safety-alerts");
      setAlerts(res.alerts);
      if (!selectedId && res.alerts.length > 0) {
        setSelectedId(res.alerts[0].id);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load safety alerts."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setFeedback(null);
    api
      .get<{ alert: SafetyAlertDetail }>(`/api/safety-alerts/${selectedId}`)
      .then((res) => setDetail(res.alert))
      .catch(() => setDetail(null));
  }, [selectedId]);

  const handleAction = async (decision: "approve" | "reject") => {
    if (!detail) return;
    setBusy(true);
    setFeedback(null);
    setError(null);
    try {
      await api.post(`/api/safety-alerts/${detail.id}/${decision}`, {
        note: note.trim() || undefined,
      });
      setNote("");
      setFeedback(`Safety alert ${decision === "approve" ? "approved" : "rejected"}.`);
      const [listRes, detRes] = await Promise.all([
        api.get<{ alerts: SafetyAlertRecord[] }>("/api/safety-alerts"),
        api.get<{ alert: SafetyAlertDetail }>(`/api/safety-alerts/${detail.id}`),
      ]);
      setAlerts(listRes.alerts);
      setDetail(detRes.alert);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Alert action failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Safety alerts"
      subtitle="Human review queue for frames where detected person count exceeded helmet count. Verify visually before acting."
      actions={
        <button
          type="button"
          onClick={loadAlerts}
          className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      }
    >
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs text-[#991B1B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Alerts table */}
        <section className="panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-3">Image name</th>
                  <th className="px-3 py-3 text-right">Persons</th>
                  <th className="px-3 py-3 text-right">Helmets</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                      Loading alerts...
                    </td>
                  </tr>
                ) : alerts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                      No safety alerts recorded. Upload an image on YOLO detection to test.
                    </td>
                  </tr>
                ) : (
                  alerts.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => setSelectedId(a.id)}
                      className={`cursor-pointer transition-colors hover:bg-[var(--surface-canvas)] ${
                        selectedId === a.id ? "bg-[#FEF3C7]/45" : ""
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono-tech font-medium text-[var(--ink-primary)]">
                          {a.detectionRecord?.imageName ?? a.detectionRecordId}
                        </div>
                        {a.detectionRecord?.modelMode === "demo_mock" && (
                          <div className="mt-1">
                            <Badge tone="amber">Demo mock data</Badge>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {a.detectionRecord?.personCount ?? 0}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {a.detectionRecord?.helmetCount ?? 0}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={statusTone(a.status)}>{formatStatus(a.status)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-[var(--ink-muted)]">
                        {formatDateTime(a.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Alert detail panel */}
        <section className="panel p-5">
          {!detail ? (
            <p className="text-xs text-[var(--ink-muted)]">
              Select a safety alert from the table to inspect detections, draft message,
              and audit history.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <h2 className="font-mono-tech text-sm font-semibold text-[var(--ink-primary)]">
                    {detail.detectionRecord.imageName}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    {detail.detectionRecord.personCount} person(s) ·{" "}
                    {detail.detectionRecord.helmetCount} helmet(s) ·{" "}
                    {formatStatus(detail.detectionRecord.modelMode)}
                  </p>
                </div>
                <Badge tone={statusTone(detail.status)}>{formatStatus(detail.status)}</Badge>
              </div>

              {feedback && (
                <div className="rounded-md border border-[#99F6E4] bg-[#CCFBF1]/50 px-3 py-2 text-xs text-[#0F5149]">
                  {feedback}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                  Prepared alert message draft
                </h3>
                <pre className="mt-1.5 whitespace-pre-wrap rounded-md bg-[var(--surface-canvas)] p-3 font-sans text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {detail.messageDraft}
                </pre>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                  Detected bounding boxes
                </h3>
                <div className="mt-1.5 overflow-x-auto rounded-md border border-[var(--border-hairline)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                      <tr>
                        <th className="px-2.5 py-1.5">Class</th>
                        <th className="px-2.5 py-1.5">Confidence</th>
                        <th className="px-2.5 py-1.5">Coordinates</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {detail.detectionRecord.detections.map((d, idx) => (
                        <tr key={idx}>
                          <td className="px-2.5 py-1.5 font-mono-tech font-medium">
                            {d.className}
                          </td>
                          <td className="px-2.5 py-1.5 tabular-nums">
                            {(d.confidence * 100).toFixed(1)}%
                          </td>
                          <td className="px-2.5 py-1.5 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                            [{d.xMin}, {d.yMin}, {d.xMax}, {d.yMax}]
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {detail.status === "pending_approval" ? (
                <div className="space-y-2.5 rounded-lg border border-[var(--border-strong)] p-3.5">
                  <input
                    type="text"
                    className="input-field text-xs"
                    placeholder="Optional reviewer note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction("approve")}
                      className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve alert draft
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction("reject")}
                      className="btn-danger inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject alert
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[var(--ink-muted)]">
                  Resolved {formatDateTime(detail.approvedAt)}
                  {detail.approvedBy ? ` by ${detail.approvedBy.email}` : ""}.
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                  Audit history
                </h3>
                <div className="mt-1.5 divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
                  {detail.auditLogs.length === 0 ? (
                    <p className="p-3 text-xs text-[var(--ink-muted)]">No entries yet.</p>
                  ) : (
                    detail.auditLogs.map((log) => (
                      <div key={log.id} className="px-3 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tech font-medium">{log.action}</span>
                          <span className="text-[var(--ink-muted)]">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <div className="text-[var(--ink-muted)]">
                          Actor: {log.actor?.email ?? "system"}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
