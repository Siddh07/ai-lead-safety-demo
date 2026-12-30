import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  UserCheck,
} from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import {
  Badge,
  formatDateTime,
  formatStatus,
  statusTone,
} from "../components/StatusBadge";
import { api, ApiError } from "../lib/api";
import { WorkflowRunRecord } from "../lib/types";

const LEAD_FLOW_STEPS = [
  { key: "form_submitted", label: "Form submitted", gate: false },
  { key: "validate_email", label: "Validate email", gate: false },
  { key: "check_duplicate", label: "Check duplicate", gate: false },
  { key: "score_lead", label: "Score lead", gate: false },
  { key: "save_crm_record", label: "Save CRM record", gate: false },
  { key: "create_follow_up_task", label: "Create follow-up task", gate: false },
  { key: "prepare_email_draft", label: "Prepare email draft", gate: false },
  { key: "human_approval", label: "Human approval", gate: true },
  { key: "simulate_send", label: "Send or simulate send", gate: false },
  { key: "audit_log", label: "Audit log", gate: false },
];

export function WorkflowsPage() {
  const [runs, setRuns] = useState<WorkflowRunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ workflowRuns: WorkflowRunRecord[] }>(
        "/api/workflow-runs?limit=50"
      );
      setRuns(res.workflowRuns);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load workflow runs."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  return (
    <AdminLayout
      title="Workflows"
      subtitle="Recorded lead workflow runs executed by the backend service layer. Step 8 pauses for human approval."
      actions={
        <button
          type="button"
          onClick={loadRuns}
          className="btn-secondary h-8 px-3 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
          Refresh runs
        </button>
      }
    >
      <div className="space-y-6">
        {/* Sequence rail without glued arrow characters */}
        <section className="sheet overflow-hidden">
          <div
            className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <h2 className="text-base">Lead capture sequence</h2>
            <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
              Never sends email automatically
            </p>
          </div>

          <ol className="grid gap-px sm:grid-cols-2 lg:grid-cols-5" style={{ backgroundColor: "var(--line)" }}>
            {LEAD_FLOW_STEPS.map((step, idx) => (
              <li
                key={step.key}
                className="flex items-start gap-2.5 px-4 py-3.5 text-xs"
                style={{
                  backgroundColor: step.gate ? "var(--gate-wash)" : "var(--surface)",
                  color: step.gate ? "var(--gate)" : "var(--ink)",
                }}
              >
                <span
                  className="tabular-nums font-medium"
                  style={{ color: step.gate ? "var(--gate)" : "var(--ink-muted)" }}
                >
                  {idx + 1}.
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  {step.gate && (
                    <UserCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  )}
                  {step.label}
                </span>
              </li>
            ))}
          </ol>
        </section>

        {error && (
          <div
            className="flex items-start gap-2 rounded-[var(--radius-md)] border p-3.5 text-sm"
            style={{
              backgroundColor: "var(--danger-wash)",
              borderColor: "var(--danger-line)",
              color: "var(--danger)",
            }}
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}

        <section className="sheet overflow-hidden">
          <div
            className="px-5 py-4"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <h2 className="text-base">Recent workflow runs</h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
              Select any run to inspect recorded step details and timestamps
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead
                className="text-xs"
                style={{
                  backgroundColor: "var(--surface-subtle)",
                  color: "var(--ink-secondary)",
                  borderBottom: "1px solid var(--line)",
                }}
              >
                <tr>
                  <th className="w-10 px-4 py-3 font-medium" />
                  <th className="px-4 py-3 font-medium">Run ID</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Started</th>
                  <th className="px-4 py-3 font-medium">Finished</th>
                  <th className="px-4 py-3 font-medium">Error</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      Loading workflow runs…
                    </td>
                  </tr>
                ) : runs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      No workflow runs recorded yet
                    </td>
                  </tr>
                ) : (
                  runs.map((run) => {
                    const isOpen = expandedId === run.id;
                    return (
                      <React.Fragment key={run.id}>
                        <tr
                          tabIndex={0}
                          onClick={() => setExpandedId(isOpen ? null : run.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setExpandedId(isOpen ? null : run.id);
                            }
                          }}
                          className="cursor-pointer transition-colors hover:bg-[var(--surface-subtle)]"
                          style={{ borderBottom: "1px solid var(--line)" }}
                        >
                          <td
                            className="px-4 py-3"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
                            ) : (
                              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div
                              className="text-xs font-medium"
                              style={{ color: "var(--ink)" }}
                            >
                              Lead capture
                            </div>
                            <div
                              className="mono-data text-xs"
                              style={{ color: "var(--ink-muted)" }}
                            >
                              {run.id}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={statusTone(run.status)}>
                              {formatStatus(run.status)}
                            </Badge>
                          </td>
                          <td
                            className="tabular-nums px-4 py-3 text-xs"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            {formatDateTime(run.startedAt)}
                          </td>
                          <td
                            className="tabular-nums px-4 py-3 text-xs"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            {formatDateTime(run.finishedAt)}
                          </td>
                          <td
                            className="max-w-xs truncate px-4 py-3 text-xs"
                            style={{ color: "var(--danger)" }}
                          >
                            {run.errorMessage ?? "—"}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr
                            style={{
                              backgroundColor: "var(--surface-subtle)",
                              borderBottom: "1px solid var(--line)",
                            }}
                          >
                            <td colSpan={6} className="px-6 py-4">
                              <ol className="divide-y" style={{ borderColor: "var(--line)" }}>
                                {run.steps.map((step, i) => (
                                  <li
                                    key={`${step.key}-${i}`}
                                    className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                                    style={{ borderColor: "var(--line)" }}
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className="tabular-nums"
                                        style={{ color: "var(--ink-muted)" }}
                                      >
                                        {i + 1}.
                                      </span>
                                      <span
                                        className="font-medium"
                                        style={{ color: "var(--ink)" }}
                                      >
                                        {step.label}
                                      </span>
                                      <Badge tone={statusTone(step.status)}>
                                        {formatStatus(step.status)}
                                      </Badge>
                                      <span style={{ color: "var(--ink-secondary)" }}>
                                        {step.detail}
                                      </span>
                                    </div>
                                    <span
                                      className="mono-data tabular-nums shrink-0 text-xs"
                                      style={{ color: "var(--ink-muted)" }}
                                    >
                                      {formatDateTime(step.timestamp)}
                                    </span>
                                  </li>
                                ))}
                              </ol>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
