import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Search,
  X,
  CheckCircle2,
  XCircle,
  MessageSquarePlus,
  Clock,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { AdminLayout } from "../components/AdminLayout";
import {
  HatchedLeadChart,
  ScoreArcGauge,
  VerticalBarChart,
} from "../components/AnalyticsCharts";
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

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [scoreRange, setScoreRange] = useState("");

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
      setActionError(
        err instanceof ApiError ? err.message : "Failed to update status."
      );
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

  // Real derived analytics strictly from live API records (zero fabricated stats)
  const metrics = useMemo(() => {
    const avgScore =
      leads.length === 0
        ? 0
        : leads.reduce((sum, l) => sum + l.score, 0) / leads.length;

    const totalAll = summary?.totals.totalLeads ?? leads.length;
    const qualifiedPct =
      totalAll === 0
        ? 0
        : Math.round(((summary?.totals.qualifiedLeads ?? 0) / totalAll) * 100);

    const topSource = summary?.leadsBySource[0];
    const topSourcePct =
      topSource && totalAll > 0
        ? `${Math.round((topSource.count / totalAll) * 100)}%`
        : "0%";

    const topCampaign = summary?.leadsByCampaign[0];

    return {
      avgScore,
      qualifiedPct,
      topSourceLabel: topSource ? topSourcePct : "—",
      topSourceSub: topSource ? `from ${topSource.label}` : "No leads yet",
      topCampaignNote: topCampaign
        ? `Top campaign: ${topCampaign.label} (${topCampaign.count})`
        : undefined,
    };
  }, [leads, summary]);

  const hasFilters = Boolean(search || statusFilter || sourceFilter || scoreRange);

  return (
    <AdminLayout
      title="Leads insights"
      subtitle="Live local database records including seeded demo data."
      counts={
        summary
          ? {
              totalLeads: summary.totals.totalLeads,
              qualified: summary.totals.qualifiedLeads,
              pendingEmails: summary.totals.pendingEmails,
            }
          : undefined
      }
      onQuickSearch={(q) => setSearch(q)}
      onRefresh={fetchData}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5"
              strokeWidth={1.6}
              style={{ color: "var(--ink-muted)" }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, company"
              aria-label="Search leads"
              className="field-pill w-56 py-2 pl-8 pr-3 text-xs"
            />
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("");
                setSourceFilter("");
                setScoreRange("");
              }}
              className="btn-pill h-8 px-3 text-xs"
            >
              Reset filters
            </button>
          )}
        </div>
      }
    >
      {error && (
        <div
          className="mb-5 flex items-start gap-2 rounded-[var(--radius-md)] border p-3.5 text-sm"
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

      {/* Row 1: Reference-inspired frosted quick insight cards + dashed add-lead slot */}
      <div className="mb-5 grid gap-4 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
        <Link
          to="/"
          className="icon-circle hidden h-10 w-10 self-center md:inline-flex"
          title="Submit new demo lead"
          aria-label="Submit new demo lead"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
        </Link>

        <div className="glass-tile flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <div className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
              Qualified share
            </div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
              {summary?.totals.qualifiedLeads ?? 0} of {summary?.totals.totalLeads ?? 0} leads
            </div>
          </div>
          <span className="display-figure text-2xl">{metrics.qualifiedPct}%</span>
        </div>

        <div className="glass-tile flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <div className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
              Approval queue
            </div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
              {summary?.totals.approvedEmails ?? 0} simulated sent
            </div>
          </div>
          <span className="display-figure text-2xl">
            {summary?.totals.pendingEmails ?? 0}
          </span>
        </div>

        <Link
          to="/?utm_source=linkedin&utm_medium=organic&utm_campaign=ai_workflow_demo"
          className="dashed-slot flex items-center justify-center px-5 py-4 text-center text-xs font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          Open campaign link with LinkedIn UTM
        </Link>
      </div>

      {/* Row 2: Signature wide frosted Engagement card (KPI numeral + 2x2 stats + Hatched SVG chart) */}
      <section className="glass-card mb-5 p-6">
        <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-medium">Lead engagement</h2>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Scores across recent CRM entries (sample demo data)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="field-pill cursor-pointer"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="">Status: All</option>
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {formatStatus(st)}
                </option>
              ))}
            </select>

            <select
              className="field-pill cursor-pointer"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by source"
            >
              <option value="">Source: All</option>
              <option value="linkedin">LinkedIn</option>
              <option value="google">Google</option>
              <option value="facebook">Facebook</option>
            </select>

            <select
              className="field-pill cursor-pointer"
              value={scoreRange}
              onChange={(e) => setScoreRange(e.target.value)}
              aria-label="Filter by score range"
            >
              <option value="">Score: Any</option>
              <option value="70-100">70–100 (Qualified)</option>
              <option value="40-69">40–69 (Follow up)</option>
              <option value="0-39">0–39 (New)</option>
            </select>

            <span className="icon-circle" title="Real-time local DB" aria-hidden="true">
              <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:items-center">
          <div className="space-y-5">
            <div>
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Total leads
              </div>
              <div className="display-figure mt-1 text-5xl">
                {summary?.totals.totalLeads ?? 0}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  New
                </div>
                <div
                  className="tabular-nums mt-0.5 text-lg font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  {summary?.totals.newLeads ?? 0}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Qualified
                </div>
                <div
                  className="tabular-nums mt-0.5 text-lg font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  {summary?.totals.qualifiedLeads ?? 0}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Follow-ups due
                </div>
                <div
                  className="tabular-nums mt-0.5 text-lg font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  {summary?.totals.followUpDue ?? 0}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Approved
                </div>
                <div
                  className="tabular-nums mt-0.5 text-lg font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  {summary?.totals.approvedEmails ?? 0}
                </div>
              </div>
            </div>
          </div>

          <HatchedLeadChart
            leads={leads}
            calloutLabel={metrics.topSourceLabel}
            calloutSub={metrics.topSourceSub}
          />
        </div>
      </section>

      {/* Row 3: Two-column charts echoing Session Duration arc + Page Views vertical bars */}
      <div className="mb-6 grid gap-5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className="sheet-solid p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-medium">Average score</h2>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Across currently shown leads
              </p>
            </div>
            <Badge tone="slate">Rule-based</Badge>
          </div>
          <ScoreArcGauge averageScore={metrics.avgScore} leadCount={leads.length} />
        </section>

        <section className="sheet-solid p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-medium">Leads by source</h2>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                UTM attribution counts
              </p>
            </div>
            <Badge tone="slate">Campaign data</Badge>
          </div>
          <VerticalBarChart
            items={summary?.leadsBySource ?? []}
            highlightNote={metrics.topCampaignNote}
          />
        </section>
      </div>

      {/* Row 4: Full Leads Ledger Table */}
      <section className="sheet-solid overflow-hidden">
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <h2 className="text-base font-medium">Leads directory</h2>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Click any lead to inspect score reasons, draft email, and audit history
            </p>
          </div>
          <span className="count-pill">{leads.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead
              className="text-xs"
              style={{
                backgroundColor: "var(--surface-subtle)",
                color: "var(--ink-secondary)",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Interest</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Campaign</th>
                <th className="px-4 py-3 text-right font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-sm"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    Loading leads…
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-sm"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    No leads match these filters. Reset filters or submit the lead form.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const selected = selectedLeadId === lead.id;
                  return (
                    <tr
                      key={lead.id}
                      tabIndex={0}
                      onClick={() => openLead(lead.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openLead(lead.id);
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-[var(--surface-subtle)]"
                      style={{
                        borderBottom: "1px solid var(--line)",
                        backgroundColor: selected ? "var(--accent-soft)" : "transparent",
                      }}
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium" style={{ color: "var(--ink)" }}>
                          {lead.name}
                        </div>
                        <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                          {lead.email}
                        </div>
                      </td>
                      <td
                        className="px-4 py-3 text-xs"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {lead.company ?? "—"}
                      </td>
                      <td
                        className="px-4 py-3 text-xs"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {lead.serviceInterest}
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "var(--ink)" }}>
                        {lead.utmSource ?? "direct"}
                      </td>
                      <td
                        className="px-4 py-3 text-xs"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {lead.utmCampaign ?? "—"}
                      </td>
                      <td
                        className="tabular-nums px-4 py-3 text-right font-semibold"
                        style={{ color: "var(--ink)" }}
                      >
                        {lead.score}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(lead.status)}>
                          {formatStatus(lead.status)}
                        </Badge>
                      </td>
                      <td
                        className="tabular-nums px-5 py-3 text-xs"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {formatDate(lead.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Slide-over Approval Drawer */}
      {selectedLeadId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            className="flex-1"
            style={{ backgroundColor: "var(--backdrop)" }}
            onClick={() => setSelectedLeadId(null)}
            aria-label="Close lead detail drawer"
          />
          <aside
            className="drawer-enter relative h-full w-full max-w-2xl overflow-y-auto"
            style={{
              backgroundColor: "var(--surface-solid)",
              borderLeft: "1px solid var(--line)",
              boxShadow: "var(--shadow-drawer)",
            }}
          >
            <div
              className="sticky top-0 z-10 flex items-center justify-between px-6 py-4"
              style={{
                backgroundColor: "var(--surface-solid)",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div className="min-w-0">
                <h2 className="truncate text-lg font-medium">
                  {leadDetail?.name ?? "Lead detail"}
                </h2>
                {leadDetail && (
                  <p className="truncate text-xs" style={{ color: "var(--ink-secondary)" }}>
                    {leadDetail.email}
                    {leadDetail.company ? `, ${leadDetail.company}` : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="icon-circle"
                aria-label="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="divide-y" style={{ borderColor: "var(--line)" }}>
              {detailLoading && (
                <p className="p-6 text-sm" style={{ color: "var(--ink-muted)" }}>
                  Loading record…
                </p>
              )}

              {(actionMessage || actionError) && (
                <div className="space-y-2 px-6 py-4">
                  {actionMessage && (
                    <div
                      className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: "var(--ok-wash)",
                        borderColor: "var(--ok-line)",
                        color: "var(--ok)",
                      }}
                    >
                      {actionMessage}
                    </div>
                  )}
                  {actionError && (
                    <div
                      className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: "var(--danger-wash)",
                        borderColor: "var(--danger-line)",
                        color: "var(--danger)",
                      }}
                    >
                      {actionError}
                    </div>
                  )}
                </div>
              )}

              {leadDetail && (
                <>
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                    style={{
                      backgroundColor: "var(--surface-subtle)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xs font-medium"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        Status
                      </span>
                      <select
                        value={leadDetail.status}
                        disabled={busyAction}
                        onChange={(e) =>
                          handleStatusChange(e.target.value as LeadStatus)
                        }
                        className="field-pill cursor-pointer py-1.5 text-xs font-medium"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {formatStatus(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="display-figure text-2xl">
                        {leadDetail.score}/100
                      </span>
                      {leadDetail.status !== "contacted" && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleStatusChange("contacted")}
                          className="btn-secondary h-8 px-3 text-xs"
                        >
                          Mark contacted
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-5" style={{ borderColor: "var(--line)" }}>
                    <h3 className="text-xs font-semibold">Submitted message</h3>
                    <p
                      className="mt-2 max-w-prose text-sm leading-relaxed"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {leadDetail.message}
                    </p>
                  </div>

                  <div
                    className="grid gap-6 px-6 py-5 sm:grid-cols-2"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <div>
                      <h3 className="text-xs font-semibold">Score reasons</h3>
                      <ul
                        className="mt-2 space-y-1.5 text-xs"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {leadDetail.scoreReasons.map((reason, idx) => (
                          <li key={idx} className="leading-snug">
                            {reason}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold">UTM attribution</h3>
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
                            <dt style={{ color: "var(--ink-muted)" }}>{k}</dt>
                            <dd
                              className="mono-data truncate"
                              style={{ color: "var(--ink)" }}
                            >
                              {v ?? "—"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>

                  <div className="px-6 py-5" style={{ borderColor: "var(--line)" }}>
                    <h3 className="text-xs font-semibold">Follow-up tasks</h3>
                    <div className="mt-2 space-y-2">
                      {leadDetail.followUpTasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-1.5 text-xs"
                        >
                          <div
                            className="flex items-center gap-2"
                            style={{ color: "var(--ink)" }}
                          >
                            <Clock
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.5}
                              style={{ color: "var(--ink-muted)" }}
                            />
                            <span>{task.title}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className="tabular-nums"
                              style={{ color: "var(--ink-muted)" }}
                            >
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

                  {leadDetail.emailDrafts[0] &&
                    (() => {
                      const draft = leadDetail.emailDrafts[0];
                      return (
                        <div
                          className="px-6 py-5"
                          style={{
                            borderColor: "var(--line)",
                            backgroundColor:
                              draft.status === "pending_approval"
                                ? "var(--gate-wash)"
                                : "transparent",
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold">
                              Welcome email draft
                            </h3>
                            <Badge tone={statusTone(draft.status)}>
                              {formatStatus(draft.status)}
                            </Badge>
                          </div>
                          <div
                            className="mt-2 text-xs font-medium"
                            style={{ color: "var(--ink)" }}
                          >
                            Subject: {draft.subject}
                          </div>
                          <pre
                            className="mt-2 whitespace-pre-wrap rounded-[var(--radius-sm)] p-3 text-xs leading-relaxed"
                            style={{
                              fontFamily: "var(--font-sans)",
                              backgroundColor: "var(--surface-solid)",
                              border: "1px solid var(--line)",
                              color: "var(--ink-secondary)",
                            }}
                          >
                            {draft.body}
                          </pre>

                          {draft.status === "pending_approval" ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleDraftDecision("approve")}
                                className="btn-primary h-9 whitespace-nowrap px-4 text-xs"
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                Approve and simulate send
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleDraftDecision("reject")}
                                className="btn-danger h-9 px-4 text-xs"
                              >
                                <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                                Reject draft
                              </button>
                            </div>
                          ) : (
                            <div
                              className="mt-2 text-xs"
                              style={{ color: "var(--ink-muted)" }}
                            >
                              Recorded {formatDateTime(draft.approvedAt)}
                              {draft.approvedBy ? ` by ${draft.approvedBy.email}` : ""}
                              {draft.sentAt ? " (simulated send only)" : ""}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  <div className="px-6 py-5" style={{ borderColor: "var(--line)" }}>
                    <h3 className="text-xs font-semibold">Internal notes</h3>
                    <form onSubmit={handleAddNote} className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Add a note for the next reviewer"
                        className="field text-xs"
                      />
                      <button
                        type="submit"
                        disabled={busyAction || !noteBody.trim()}
                        className="btn-secondary h-9 shrink-0 px-3.5 text-xs"
                      >
                        <MessageSquarePlus
                          className="h-3.5 w-3.5"
                          strokeWidth={1.5}
                        />
                        Save note
                      </button>
                    </form>
                    <div className="mt-3 space-y-2">
                      {leadDetail.notes.length === 0 ? (
                        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                          No notes yet
                        </p>
                      ) : (
                        leadDetail.notes.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-[var(--radius-sm)] px-3 py-2.5 text-xs"
                            style={{ backgroundColor: "var(--surface-subtle)" }}
                          >
                            <div style={{ color: "var(--ink)" }}>{n.body}</div>
                            <div
                              className="mt-1 flex flex-wrap justify-between gap-2"
                              style={{ color: "var(--ink-muted)" }}
                            >
                              <span>{n.author?.email ?? "Admin"}</span>
                              <span className="tabular-nums">
                                {formatDateTime(n.createdAt)}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-5" style={{ borderColor: "var(--line)" }}>
                    <h3 className="text-xs font-semibold">Audit history</h3>
                    <div className="mt-2 divide-y" style={{ borderColor: "var(--line)" }}>
                      {leadDetail.auditLogs.length === 0 ? (
                        <p className="py-2 text-xs" style={{ color: "var(--ink-muted)" }}>
                          No audit logs recorded
                        </p>
                      ) : (
                        leadDetail.auditLogs.map((log) => (
                          <div
                            key={log.id}
                            className="py-2.5 text-xs"
                            style={{ borderColor: "var(--line)" }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="mono-data font-medium"
                                style={{ color: "var(--ink)" }}
                              >
                                {log.action}
                              </span>
                              <span
                                className="tabular-nums"
                                style={{ color: "var(--ink-muted)" }}
                              >
                                {formatDateTime(log.createdAt)}
                              </span>
                            </div>
                            <div
                              className="mt-0.5"
                              style={{ color: "var(--ink-muted)" }}
                            >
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
