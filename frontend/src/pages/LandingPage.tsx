import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertCircle, Link2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Badge, formatStatus, statusTone } from "../components/StatusBadge";

const SERVICE_OPTIONS = [
  "AI workflow",
  "GTM automation",
  "CRM setup",
  "General inquiry",
];

const HIGH_PRIORITY_INTERESTS = new Set([
  "ai workflow",
  "computer vision",
  "gtm automation",
]);

const SAMPLE_CAMPAIGNS = [
  {
    label: "LinkedIn",
    search:
      "?utm_source=linkedin&utm_medium=organic&utm_campaign=ai_workflow_demo&utm_content=intro_post&utm_term=workflow_demo",
  },
  {
    label: "Google",
    search:
      "?utm_source=google&utm_medium=cpc&utm_campaign=gtm_workflow_sandbox&utm_content=ad_variant_a&utm_term=lead_scoring",
  },
  {
    label: "Facebook",
    search:
      "?utm_source=facebook&utm_medium=paid_social&utm_campaign=gtm_attribution_demo&utm_content=short_clip&utm_term=crm_demo",
  },
];

interface SubmitResult {
  message: string;
  lead: {
    id: string;
    name: string;
    email: string;
    score: number;
    status: string;
    scoreReasons: string[];
    utmSource: string | null;
    utmCampaign: string | null;
  };
  followUpTask: { id: string; title: string; dueAt: string };
  emailDraft: { id: string; status: string; subject: string };
  workflowRun: { id: string; status: string };
  aiNotice: string;
}

export function LandingPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const utm = useMemo(
    () => ({
      utmSource: searchParams.get("utm_source") ?? "",
      utmMedium: searchParams.get("utm_medium") ?? "",
      utmCampaign: searchParams.get("utm_campaign") ?? "",
      utmContent: searchParams.get("utm_content") ?? "",
      utmTerm: searchParams.get("utm_term") ?? "",
    }),
    [searchParams]
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceInterest, setServiceInterest] = useState("AI workflow");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const hasUtm = Boolean(
    utm.utmSource || utm.utmMedium || utm.utmCampaign || utm.utmContent || utm.utmTerm
  );

  // Live preview mirroring backend/src/domain/scoring.ts (deterministic rules)
  const livePreview = useMemo(() => {
    const companyPts = company.trim().length > 0 ? 30 : 0;
    const interestPts = HIGH_PRIORITY_INTERESTS.has(serviceInterest.trim().toLowerCase())
      ? 25
      : 0;
    const msgPts = message.trim().length > 80 ? 20 : 0;
    const phonePts = phone.trim().length > 0 ? 15 : 0;
    const sourcePts = utm.utmSource.trim().toLowerCase() === "linkedin" ? 10 : 0;
    const total = companyPts + interestPts + msgPts + phonePts + sourcePts;
    const projectedStatus =
      total >= 70 ? "qualified" : total >= 40 ? "follow_up" : "new";

    return {
      total,
      projectedStatus,
      rules: [
        { label: "Company provided", pts: 30, met: companyPts > 0 },
        { label: "Priority service", pts: 25, met: interestPts > 0 },
        { label: "Message over 80 chars", pts: 20, met: msgPts > 0 },
        { label: "Phone provided", pts: 15, met: phonePts > 0 },
        { label: "Source is LinkedIn", pts: 10, met: sourcePts > 0 },
      ],
    };
  }, [company, serviceInterest, message, phone, utm.utmSource]);

  const validateClient = () => {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Enter at least 2 characters";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address";
    }
    if (message.trim().length < 10) {
      errs.message = "Write at least 10 characters";
    }
    if (!consent) {
      errs.consent = "Confirm demo consent before submitting";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setResult(null);

    if (!validateClient()) return;

    setSubmitting(true);
    try {
      const response = await api.post<SubmitResult>(
        "/api/leads",
        {
          name: name.trim(),
          email: email.trim(),
          company: company.trim() || null,
          phone: phone.trim() || null,
          serviceInterest,
          message: message.trim(),
          consent,
          utmSource: utm.utmSource || null,
          utmMedium: utm.utmMedium || null,
          utmCampaign: utm.utmCampaign || null,
          utmContent: utm.utmContent || null,
          utmTerm: utm.utmTerm || null,
        },
        false
      );
      setResult(response);
      setName("");
      setEmail("");
      setCompany("");
      setPhone("");
      setMessage("");
      setConsent(false);
      setFieldErrors({});
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError("Backend unreachable. Start the Express server and retry.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--canvas)" }}>
      <header
        style={{
          backgroundColor: "var(--surface)",
          borderBottom: "1px solid var(--line)",
        }}
      >
        <div
          className="mx-auto flex h-14 items-center justify-between px-4 sm:px-6"
          style={{ maxWidth: "var(--container-max)" }}
        >
          <div className="flex items-center gap-2.5">
            <span className="brand-mark">LW</span>
            <span
              className="text-sm font-semibold"
              style={{ fontFamily: "var(--font-display)", color: "var(--ink)" }}
            >
              AI Lead Workflow Demo
            </span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="#how-it-works"
              className="hidden text-sm font-medium transition-colors sm:inline"
              style={{ color: "var(--ink-secondary)" }}
            >
              How it works
            </a>
            <Link
              to={user ? "/dashboard" : "/login"}
              className="btn-secondary h-8 px-3 text-xs"
            >
              {user ? "Open dashboard" : "Sign in"}
            </Link>
          </div>
        </div>
      </header>

      <main
        className="mx-auto px-4 py-8 sm:px-6 lg:py-10"
        style={{ maxWidth: "var(--container-max)" }}
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:items-start">
          {/* Left column: concise hero + live deterministic score ledger (signature moment) */}
          <section className="flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <h1
                className="text-3xl sm:text-4xl lg:text-[2.6rem]"
                style={{ maxWidth: "16ch", lineHeight: 1.08 }}
              >
                Campaign leads scored and held for human approval
              </h1>

              <p
                className="max-w-lg text-base leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                Test a local workflow that reads UTM links, scores inquiries with five
                visible rules, saves a CRM task, and pauses before simulated sending.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  <Link2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Campaign preset
                </span>
                {SAMPLE_CAMPAIGNS.map((c) => {
                  const active = utm.utmSource.toLowerCase() === c.label.toLowerCase();
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => setSearchParams(new URLSearchParams(c.search))}
                      className="h-7 rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active ? "var(--ink)" : "var(--surface)",
                        color: active ? "var(--ink-inverse)" : "var(--ink)",
                        borderColor: active ? "var(--ink)" : "var(--line-strong)",
                      }}
                    >
                      {c.label}
                    </button>
                  );
                })}
                {hasUtm && (
                  <button
                    type="button"
                    onClick={() => setSearchParams(new URLSearchParams())}
                    className="h-7 rounded-[var(--radius-sm)] px-2 text-xs font-medium"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Signature moment: Live deterministic score ledger matching backend scoring.ts */}
            <div className="sheet overflow-hidden">
              <div
                className="flex items-center justify-between gap-4 px-5 py-4"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                <div>
                  <h2 className="text-sm font-semibold">Live score preview</h2>
                  <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                    Updates as you fill the form using exact backend rules
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={statusTone(livePreview.projectedStatus)}>
                    {formatStatus(livePreview.projectedStatus)}
                  </Badge>
                  <span
                    className="tabular-nums text-2xl font-semibold"
                    style={{
                      fontFamily: "var(--font-display)",
                      color: "var(--ink)",
                    }}
                  >
                    {livePreview.total}
                  </span>
                </div>
              </div>

              <div className="px-5 py-3">
                <div
                  className="mb-3 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--surface-subtle)" }}
                >
                  <div
                    className="bar-fill rounded-full"
                    style={{
                      transform: `scaleX(${livePreview.total / 100})`,
                      backgroundColor:
                        livePreview.total >= 70
                          ? "var(--accent)"
                          : livePreview.total >= 40
                          ? "var(--gate)"
                          : "var(--ink-muted)",
                    }}
                  />
                </div>

                <ul className="divide-y" style={{ borderColor: "var(--line)" }}>
                  {livePreview.rules.map((rule) => (
                    <li
                      key={rule.label}
                      className="flex h-9 items-center justify-between text-xs"
                      style={{ borderColor: "var(--line)" }}
                    >
                      <span
                        style={{
                          color: rule.met ? "var(--ink)" : "var(--ink-muted)",
                          fontWeight: rule.met ? 500 : 400,
                        }}
                      >
                        {rule.label}
                      </span>
                      <span
                        className="tabular-nums font-medium"
                        style={{
                          color: rule.met ? "var(--accent-ink)" : "var(--ink-muted)",
                        }}
                      >
                        {rule.met ? `+${rule.pts}` : "+0"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className="flex items-center justify-between px-5 py-3 text-xs"
                style={{
                  backgroundColor: "var(--surface-subtle)",
                  borderTop: "1px solid var(--line)",
                  color: "var(--ink-secondary)",
                }}
              >
                <span>Automation creates a task and mock draft</span>
                <span className="font-medium" style={{ color: "var(--gate)" }}>
                  Human gate before send
                </span>
              </div>
            </div>
          </section>

          {/* Right column: flat hairline-divided lead capture sheet (no nested card-in-card) */}
          <section className="sheet overflow-hidden">
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
              style={{
                backgroundColor: "var(--surface-subtle)",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div>
                <h2 className="text-base font-semibold">Demo inquiry form</h2>
                <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                  Sample data only. Mock AI draft, simulated email.
                </p>
              </div>
              <Badge tone={hasUtm ? "teal" : "slate"}>
                {hasUtm ? `UTM: ${utm.utmSource || "detected"}` : "Direct visit"}
              </Badge>
            </div>

            {hasUtm && (
              <dl
                className="grid grid-cols-2 gap-x-4 gap-y-2 px-6 py-3 text-xs sm:grid-cols-4"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                {[
                  ["source", utm.utmSource],
                  ["medium", utm.utmMedium],
                  ["campaign", utm.utmCampaign],
                  ["term", utm.utmTerm || utm.utmContent],
                ].map(([k, v]) => (
                  <div key={String(k)} className="min-w-0">
                    <dt style={{ color: "var(--ink-muted)" }}>utm_{k}</dt>
                    <dd
                      className="mono-data truncate font-medium"
                      style={{ color: "var(--ink)" }}
                    >
                      {v || "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="p-6">
              {result && (
                <div
                  className="mb-5 rounded-[var(--radius-md)] border p-4 text-sm"
                  style={{
                    backgroundColor: "var(--accent-wash)",
                    borderColor: "var(--accent-line)",
                    color: "var(--accent-ink)",
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <div className="space-y-1.5">
                      <div className="font-semibold">Lead saved in demo CRM</div>
                      <p className="text-xs leading-relaxed">{result.message}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Badge tone={statusTone(result.lead.status)}>
                          {formatStatus(result.lead.status)}
                        </Badge>
                        <Badge tone="slate">Score {result.lead.score}/100</Badge>
                        <Badge tone="amber">Pending approval</Badge>
                      </div>
                      <div className="mono-data text-xs">Run {result.workflowRun.id}</div>
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <div
                  className="mb-5 flex items-start gap-2 rounded-[var(--radius-md)] border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--danger-wash)",
                    borderColor: "var(--danger-line)",
                    color: "var(--danger)",
                  }}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="lead-name"
                      className="mb-1 block text-xs font-medium"
                      style={{ color: "var(--ink)" }}
                    >
                      Full name
                    </label>
                    <input
                      id="lead-name"
                      type="text"
                      className="field"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      required
                    />
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs" style={{ color: "var(--danger)" }}>
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="lead-email"
                      className="mb-1 block text-xs font-medium"
                      style={{ color: "var(--ink)" }}
                    >
                      Work email
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      className="field"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@example.test"
                      required
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs" style={{ color: "var(--danger)" }}>
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="lead-company"
                      className="mb-1 block text-xs font-medium"
                      style={{ color: "var(--ink)" }}
                    >
                      Company (optional)
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      className="field"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Northwind Demo Co"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="lead-phone"
                      className="mb-1 block text-xs font-medium"
                      style={{ color: "var(--ink)" }}
                    >
                      Phone (optional)
                    </label>
                    <input
                      id="lead-phone"
                      type="tel"
                      className="field"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1-555-0100"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="lead-interest"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: "var(--ink)" }}
                  >
                    Service interest
                  </label>
                  <select
                    id="lead-interest"
                    className="field"
                    value={serviceInterest}
                    onChange={(e) => setServiceInterest(e.target.value)}
                  >
                    {SERVICE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label
                      htmlFor="lead-message"
                      className="font-medium"
                      style={{ color: "var(--ink)" }}
                    >
                      Message
                    </label>
                    <span
                      className="tabular-nums"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      {message.trim().length} / 80 chars for bonus
                    </span>
                  </div>
                  <textarea
                    id="lead-message"
                    rows={3}
                    className="field resize-y"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe what you want to test in this demo"
                    required
                  />
                  {fieldErrors.message && (
                    <p className="mt-1 text-xs" style={{ color: "var(--danger)" }}>
                      {fieldErrors.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    className="flex items-start gap-2.5 text-xs leading-relaxed"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded"
                      style={{ accentColor: "var(--accent)" }}
                    />
                    <span>
                      I understand this is a local learning demo using sample records
                      and simulated email drafts. No real email will be sent.
                    </span>
                  </label>
                  {fieldErrors.consent && (
                    <p className="mt-1 text-xs" style={{ color: "var(--danger)" }}>
                      {fieldErrors.consent}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary h-10 w-full"
                >
                  {submitting ? "Running lead workflow…" : "Submit demo inquiry"}
                </button>
              </form>
            </div>
          </section>
        </div>

        {/* Hairline-divided architecture summary (no icon-card grid) */}
        <section
          id="how-it-works"
          className="mt-12 grid gap-8 pt-8 md:grid-cols-3"
          style={{ borderTop: "1px solid var(--line)" }}
        >
          <div>
            <h3 className="text-sm font-semibold">Rule-based scoring</h3>
            <p
              className="mt-1.5 text-sm leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              Five deterministic rules write readable score reasons into PostgreSQL for
              every inquiry, avoiding black-box claims.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Human approval gate</h3>
            <p
              className="mt-1.5 text-sm leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              Automation creates tasks and mock drafts only. Delivery stays simulated
              until a signed-in admin approves it in the audit trail.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Standalone workflow engine</h3>
            <p
              className="mt-1.5 text-sm leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              Core orchestration lives in the Express service layer with zero external
              accounts required, plus an optional n8n webhook payload example.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
