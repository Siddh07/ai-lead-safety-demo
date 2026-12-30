import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  X,
  CheckCircle2,
  XCircle,
  MessageSquarePlus,
  Clock,
  AlertCircle,
} from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import {
  Badge,
  formatDate,
  formatDateTime,
  formatStatus,
  statusTone,
} from "../components/StatusBadge";
import { api, ApiError } from "../lib/api";
import {
  DashboardSummary,
  LeadDetail,
  LeadRecord,
  LeadStatus,
} from "../lib/types";

const LEAD_STATUSES: LeadStatus[] = [
  "new",
  "qualified",
  "contacted",
  "follow_up",
  "converted",
  "rejected",
];

function BarList({
  title,
  items,
  barColor,
}: {
  title: string;
  items: Array<{ label: string; count: number }>;
  barColor: string;
}) {
  const max = Math.max(...items.map((i) => i.count), 1);
  return (
    <div className="panel p-4">
      <h2 className="text-sm font-semibold text-[var(--ink-primary)]">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-[var(--ink-muted)]">No records yet.</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-mono-tech text-[var(--ink-primary)]">
                  {item.label}
                </span>
                <span className="tabular-nums font-medium text-[var(--ink-secondary)]">
                  {item.count}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.round((item.count / max) * 100)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [scoreRange, setScoreRange] = useState("");

  // Drawer state
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [leadDetail, setLeadDetail] = useState<LeadDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [noteBody, setNoteBody] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (sourceFilter) params.set("source", sourceFilter);
      if (search.trim()) params.set("search", search.trim());
      if (scoreRange === "70-100") {
        params.set("minScore", "70");
        params.set("maxScore", "100");
      } else if (scoreRange === "40-69") {
        params.set("minScore", "40");
        params.set("maxScore", "69");
      } else if (scoreRange === "0-39") {
        params.set("minScore", "0");
        params.set("maxScore", "39");
      }

      const [sumRes, leadRes] = await Promise.all([
        api.get<DashboardSummary>("/api/dashboard/summary"),
        api.get<{ leads: LeadRecord[] }>(`/api/leads?${params.toString()}`),
      ]);
      setSummary(sumRes);
      setLeads(leadRes.leads);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sourceFilter, scoreRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openLead = async (id: string) => {
    setSelectedLeadId(id);
    setLeadDetail(null);
    setActionMessage(null);
    setActionError(null);
    setDetailLoading(true);
    try {
      const res = await api.get<{ lead: LeadDetail }>(`/api/leads/${id}`);
      setLeadDetail(res.lead);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Could not load lead detail."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshSelectedLead = async (id: string) => {
    const res = await api.get<{ lead: LeadDetail }>(`/api/leads/${id}`);
    setLeadDetail(res.lead);
    await fetchData();
  };

  const handleStatusChange = async (newStatus: LeadStatus) => {
    if (!leadDetail) return;
    setBusyAction(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await api.patch(`/api/leads/${leadDetail.id}/status`, { status: newStatus });
      setActionMessage(`Status updated to ${formatStatus(newStatus)}.`);
      await refreshSelectedLead(leadDetail.id);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to update status.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDraftDecision = async (decision: "approve" | "reject") => {
    if (!leadDetail) return;
    setBusyAction(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await api.post<{ simulationMessage?: string }>(
        `/api/leads/${leadDetail.id}/email-draft/${decision}`,
        {}
      );
      setActionMessage(
        decision === "approve"
          ? res.simulationMessage ?? "Draft approved and simulated send logged."
          : "Email draft rejected and audit entry recorded."
      );
      await refreshSelectedLead(leadDetail.id);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to process draft action."
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadDetail || !noteBody.trim()) return;
    setBusyAction(true);
    setActionError(null);
    try {
      await api.post(`/api/leads/${leadDetail.id}/notes`, {
        body: noteBody.trim(),
      });
      setNoteBody("");
      setActionMessage("Note saved.");
      await refreshSelectedLead(leadDetail.id);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not save note.");
    } finally {
      setBusyAction(false);
    }
  };

  const kpis = summary
    ? [
        { label: "Total leads", value: summary.totals.totalLeads },
        { label: "New leads", value: summary.totals.newLeads },
        { label: "Qualified leads", value: summary.totals.qualifiedLeads },
        { label: "Follow-ups due", value: summary.totals.followUpDue },
        { label: "Pending emails", value: summary.totals.pendingEmails },
        { label: "Approved emails", value: summary.totals.approvedEmails },
      ]
    : [];

  return (
    <AdminLayout
      title="CRM dashboard"
      subtitle="Sample and submitted leads tracked by campaign source, transparent score, and human approval state."
      actions={
        <button
          type="button"
          onClick={fetchData}
          className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      }
    >
      {error && (
        <div className="mb-5 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Demo data honesty strip */}
      {summary && (
        <div className="mb-4 text-xs text-[var(--ink-secondary)]">
          <Badge tone="amber">Demo data</Badge>{" "}
          <span className="ml-1.5">{summary.isDemoDataNotice}</span>
        </div>
      )}

      {/* 6 KPI cells */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="panel px-4 py-3.5">
            <div className="text-xs text-[var(--ink-secondary)]">{kpi.label}</div>
            <div className="mt-1 tabular-nums font-['Space_Grotesk'] text-2xl font-semibold text-[var(--ink-primary)]">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Source & Campaign attribution bars */}
      {summary && (
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <BarList
            title="Leads by source"
            items={summary.leadsBySource}
            barColor="#0F766E"
          />
          <BarList
            title="Leads by campaign"
            items={summary.leadsByCampaign}
            barColor="#B45309"
          />
        </div>
      )}

      {/* Filters toolbar */}
      <div className="panel mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or company"
              className="input-field pl-9"
            />
          </div>

          <select
            className="input-field"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {formatStatus(st)}
              </option>
            ))}
          </select>

          <select
            className="input-field"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            aria-label="Filter by source"
          >
            <option value="">All sources</option>
            <option value="linkedin">linkedin</option>
            <option value="google">google</option>
            <option value="facebook">facebook</option>
          </select>

          <select
            className="input-field"
            value={scoreRange}
            onChange={(e) => setScoreRange(e.target.value)}
            aria-label="Filter by score range"
          >
            <option value="">All score ranges</option>
            <option value="70-100">70–100 (Qualified)</option>
            <option value="40-69">40–69 (Follow up)</option>
            <option value="0-39">0–39 (New)</option>
          </select>
        </div>
      </div>

      {/* Leads table */}
      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-medium text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Interest</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[var(--ink-muted)]">
                    Loading leads...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[var(--ink-muted)]">
                    No leads match the current filters. Submit the landing page form or clear filters.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => openLead(lead.id)}
                    className={`cursor-pointer transition-colors hover:bg-[var(--surface-canvas)] ${
                      selectedLeadId === lead.id ? "bg-[#CCFBF1]/25" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--ink-primary)]">{lead.name}</div>
                      <div className="text-xs text-[var(--ink-muted)]">{lead.email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                      {lead.company ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                      {lead.serviceInterest}
                    </td>
                    <td className="px-4 py-3 font-mono-tech text-xs text-[var(--ink-primary)]">
                      {lead.utmSource ?? "direct"}
                    </td>
                    <td className="px-4 py-3 font-mono-tech text-xs text-[var(--ink-secondary)]">
                      {lead.utmCampaign ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-[var(--ink-primary)]">
                      {lead.score}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(lead.status)}>{formatStatus(lead.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                      {formatDate(lead.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Lead detail slide-over drawer */}
      {selectedLeadId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            className="flex-1 bg-black/25"
            onClick={() => setSelectedLeadId(null)}
            aria-label="Close lead detail drawer"
          />
          <aside className="relative h-full w-full max-w-2xl overflow-y-auto border-l border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
                  {leadDetail?.name ?? "Lead detail"}
                </h2>
                {leadDetail && (
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {leadDetail.email}
                    {leadDetail.company ? ` · ${leadDetail.company}` : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-6 p-6">
              {detailLoading && (
                <p className="text-sm text-[var(--ink-muted)]">Loading record...</p>
              )}

              {actionMessage && (
                <div className="rounded-md border border-[#99F6E4] bg-[#CCFBF1]/50 px-3 py-2 text-xs text-[#0F5149]">
                  {actionMessage}
                </div>
              )}

              {actionError && (
                <div className="rounded-md border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs text-[#991B1B]">
                  {actionError}
                </div>
              )}

              {leadDetail && (
                <>
                  {/* Status & Quick Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        Status
                      </span>
                      <select
                        value={leadDetail.status}
                        disabled={busyAction}
                        onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
                        className="rounded-md border border-[var(--border-strong)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {formatStatus(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        Score:
                      </span>
                      <span className="tabular-nums font-['Space_Grotesk'] text-lg font-semibold text-[var(--ink-primary)]">
                        {leadDetail.score}/100
                      </span>
                      {leadDetail.status !== "contacted" && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleStatusChange("contacted")}
                          className="btn-secondary ml-2 px-2.5 py-1 text-xs"
                        >
                          Mark contacted
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                      Submitted message
                    </h3>
                    <p className="mt-1.5 rounded-md border border-[var(--border-hairline)] bg-white p-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {leadDetail.message}
                    </p>
                  </div>

                  {/* Score reasons & UTM attribution */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-[var(--border-hairline)] p-4">
                      <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                        Score reasons
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-xs text-[var(--ink-secondary)]">
                        {leadDetail.scoreReasons.map((reason, idx) => (
                          <li key={idx} className="leading-snug">
                            {reason}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-[var(--border-hairline)] p-4">
                      <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                        UTM attribution
                      </h3>
                      <dl className="mt-2 space-y-1.5 text-xs">
                        {[
                          ["utm_source", leadDetail.utmSource],
                          ["utm_medium", leadDetail.utmMedium],
                          ["utm_campaign", leadDetail.utmCampaign],
                          ["utm_content", leadDetail.utmContent],
                          ["utm_term", leadDetail.utmTerm],
                          ["Phone", leadDetail.phone],
                        ].map(([k, v]) => (
                          <div key={String(k)} className="flex justify-between gap-2">
                            <dt className="text-[var(--ink-muted)]">{k}</dt>
                            <dd className="font-mono-tech text-[var(--ink-primary)]">
                              {v ?? "—"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>

                  {/* Follow-up tasks */}
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                      Follow-up tasks
                    </h3>
                    <div className="mt-2 space-y-2">
                      {leadDetail.followUpTasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-hairline)] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                            <Clock className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                            <span>{task.title}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[var(--ink-muted)]">
                              Due {formatDate(task.dueAt)}
                            </span>
                            <Badge tone={statusTone(task.status)}>
                              {formatStatus(task.status)}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Email draft + human approval gate */}
                  {leadDetail.emailDrafts[0] && (() => {
                    const draft = leadDetail.emailDrafts[0];
                    return (
                      <div className="rounded-lg border border-[var(--border-strong)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                            Welcome email draft
                          </h3>
                          <Badge tone={statusTone(draft.status)}>
                            {formatStatus(draft.status)}
                          </Badge>
                        </div>
                        <div className="mt-2 text-xs font-medium text-[var(--ink-primary)]">
                          Subject: {draft.subject}
                        </div>
                        <pre className="mt-2 whitespace-pre-wrap rounded-md bg-[var(--surface-canvas)] p-3 font-sans text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {draft.body}
                        </pre>

                        {draft.status === "pending_approval" ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDraftDecision("approve")}
                              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve and simulate send
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDraftDecision("reject")}
                              className="btn-danger inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject draft
                            </button>
                          </div>
                        ) : (
                          <div className="mt-2 text-xs text-[var(--ink-muted)]">
                            Decision recorded {formatDateTime(draft.approvedAt)}
                            {draft.approvedBy ? ` by ${draft.approvedBy.email}` : ""}.
                            {draft.sentAt ? " (Simulated send only — no real email sent.)" : ""}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Notes */}
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                      Internal notes
                    </h3>
                    <form onSubmit={handleAddNote} className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Add a note for the next reviewer"
                        className="input-field text-xs"
                      />
                      <button
                        type="submit"
                        disabled={busyAction || !noteBody.trim()}
                        className="btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        Add note
                      </button>
                    </form>
                    <div className="mt-3 space-y-2">
                      {leadDetail.notes.length === 0 ? (
                        <p className="text-xs text-[var(--ink-muted)]">No notes yet.</p>
                      ) : (
                        leadDetail.notes.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-2.5 text-xs"
                          >
                            <div className="text-[var(--ink-primary)]">{n.body}</div>
                            <div className="mt-1 text-[var(--ink-muted)]">
                              {n.author?.email ?? "Admin"} · {formatDateTime(n.createdAt)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Audit history */}
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                      Audit history
                    </h3>
                    <div className="mt-2 divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
                      {leadDetail.auditLogs.length === 0 ? (
                        <p className="p-3 text-xs text-[var(--ink-muted)]">
                          No audit logs recorded.
                        </p>
                      ) : (
                        leadDetail.auditLogs.map((log) => (
                          <div key={log.id} className="px-3 py-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tech font-medium text-[var(--ink-primary)]">
                                {log.action}
                              </span>
                              <span className="text-[var(--ink-muted)]">
                                {formatDateTime(log.createdAt)}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[var(--ink-muted)]">
                              Actor: {log.actor?.email ?? "system workflow"}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </AdminLayout>
  );
}
