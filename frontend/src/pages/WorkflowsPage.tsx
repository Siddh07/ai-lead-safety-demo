import React, { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw, AlertCircle, UserCheck } from "lucide-react";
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

const SAFETY_FLOW_STEPS = [
  { key: "image_uploaded", label: "Image uploaded", gate: false },
  { key: "yolo_detection", label: "YOLO detection", gate: false },
  { key: "helmet_check", label: "Helmet check", gate: false },
  { key: "alert_created", label: "Alert created", gate: false },
  { key: "message_draft_prepared", label: "Message draft prepared", gate: false },
  { key: "human_approval", label: "Human approval", gate: true },
  { key: "audit_log", label: "Audit log", gate: false },
];

function FlowDiagram({
  title,
  description,
  steps,
}: {
  title: string;
  description: string;
  steps: Array<{ key: string; label: string; gate: boolean }>;
}) {
  return (
    <section className="panel p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">{title}</h2>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">{description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {steps.map((step, idx) => (
          <React.Fragment key={step.key}>
            <div
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                step.gate
                  ? "border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]"
                  : "border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
              }`}
            >
              <span className="tabular-nums text-[11px] opacity-65">{idx + 1}.</span>
              {step.gate && <UserCheck className="h-3.5 w-3.5 shrink-0" />}
              <span>{step.label}</span>
            </div>
            {idx < steps.length - 1 && (
              <span className="text-xs text-[var(--ink-muted)]" aria-hidden="true">
                →
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}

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
      subtitle="Step-by-step orchestration runs stored in PostgreSQL by the backend service layer. Highlighted steps pause for human approval."
      actions={
        <button
          type="button"
          onClick={loadRuns}
          className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh runs
        </button>
      }
    >
      <div className="space-y-5">
        <FlowDiagram
          title="Lead workflow"
          description="Triggered by public landing page form submissions. Never sends email automatically."
          steps={LEAD_FLOW_STEPS}
        />

        <FlowDiagram
          title="Safety detection workflow"
          description="Triggered when a logged-in manager uploads a site photo on the YOLO detection page."
          steps={SAFETY_FLOW_STEPS}
        />

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section className="panel overflow-hidden">
          <div className="border-b border-[var(--border-hairline)] px-5 py-4">
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Recent workflow runs
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Click any run to inspect its recorded step trace, timestamps, and error details.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-medium text-[var(--ink-secondary)]">
                <tr>
                  <th className="w-8 px-4 py-3" />
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3">Finished</th>
                  <th className="px-4 py-3">Error / note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-[var(--ink-muted)]">
                      Loading workflow runs...
                    </td>
                  </tr>
                ) : runs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-[var(--ink-muted)]">
                      No workflow runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  runs.map((run) => {
                    const isOpen = expandedId === run.id;
                    return (
                      <React.Fragment key={run.id}>
                        <tr
                          onClick={() => setExpandedId(isOpen ? null : run.id)}
                          className="cursor-pointer transition-colors hover:bg-[var(--surface-canvas)]"
                        >
                          <td className="px-4 py-3 text-[var(--ink-muted)]">
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-xs font-medium text-[var(--ink-primary)]">
                              {run.type === "lead_capture"
                                ? "Lead capture"
                                : "Safety detection"}
                            </div>
                            <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                              {run.id}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={statusTone(run.status)}>
                              {formatStatus(run.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                            {formatDateTime(run.startedAt)}
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                            {formatDateTime(run.finishedAt)}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-xs text-[#991B1B]">
                            {run.errorMessage ?? "—"}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-[var(--surface-canvas)]">
                            <td colSpan={6} className="px-6 py-4">
                              <div className="space-y-2">
                                {run.steps.map((step, i) => (
                                  <div
                                    key={`${step.key}-${i}`}
                                    className="flex flex-col gap-1 rounded-md border border-[var(--border-hairline)] bg-white px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="tabular-nums text-[var(--ink-muted)]">
                                        {i + 1}.
                                      </span>
                                      <span className="font-medium text-[var(--ink-primary)]">
                                        {step.label}
                                      </span>
                                      <Badge tone={statusTone(step.status)}>
                                        {formatStatus(step.status)}
                                      </Badge>
                                      <span className="text-[var(--ink-secondary)]">
                                        {step.detail}
                                      </span>
                                    </div>
                                    <span className="shrink-0 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                                      {formatDateTime(step.timestamp)}
                                    </span>
                                  </div>
                                ))}
                              </div>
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
