import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertCircle, ShieldCheck, Mail, ArrowRight, Link2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Badge, formatStatus, statusTone } from "../components/StatusBadge";

const SERVICE_OPTIONS = [
  "AI workflow",
  "computer vision",
  "GTM automation",
  "CRM setup",
  "General inquiry",
];

const SAMPLE_CAMPAIGNS = [
  {
    label: "LinkedIn organic",
    search:
      "?utm_source=linkedin&utm_medium=organic&utm_campaign=ai_workflow_demo&utm_content=intro_post&utm_term=workflow_demo",
  },
  {
    label: "Google search",
    search:
      "?utm_source=google&utm_medium=cpc&utm_campaign=safety_cv_sandbox&utm_content=ad_variant_a&utm_term=helmet_detection",
  },
  {
    label: "Facebook social",
    search:
      "?utm_source=facebook&utm_medium=paid_social&utm_campaign=gtm_attribution_demo&utm_content=short_clip&utm_term=lead_scoring",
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

  const validateClient = () => {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Enter at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (message.trim().length < 10) {
      errs.message = "Message must be at least 10 characters.";
    }
    if (!consent) {
      errs.consent = "Confirm demo consent before submitting.";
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
        setFormError(
          "Could not reach the backend API. Confirm the backend server is running."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)]">
      {/* Top navigation */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--surface-panel)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#161B22] font-['Space_Grotesk'] text-xs font-semibold text-white">
              LS
            </span>
            <div>
              <div className="font-['Space_Grotesk'] text-sm font-semibold text-[var(--ink-primary)]">
                AI Lead and Safety Workflow Demo
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">
                Local learning sandbox — sample data only
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="#how-it-works"
              className="hidden text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] sm:inline"
            >
              How it connects
            </a>
            <Link
              to={user ? "/dashboard" : "/login"}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm"
            >
              {user ? "Open dashboard" : "Admin sign in"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main split hero */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          {/* Left column: overview & architecture flow */}
          <section className="space-y-7">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-1 text-xs font-medium text-[#92400E]">
                Learning demo — mock AI provider, simulated email, optional YOLO model
              </div>

              <h1 className="max-w-xl text-3xl font-semibold leading-tight text-[var(--ink-primary)] sm:text-4xl">
                AI workflow automation and helmet safety detection in one connected demo.
              </h1>

              <p className="max-w-xl text-[15px] leading-relaxed text-[var(--ink-secondary)]">
                This local prototype demonstrates how a marketing campaign link feeds a
                rule-scored CRM record with human email approval, alongside a site-photo
                computer vision pipeline that drafts safety alerts for supervisor review.
                It uses sample data only and sends no real emails.
              </p>
            </div>

            {/* Two connected flow cards */}
            <div className="space-y-3" id="how-it-works">
              <div className="panel p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#CCFBF1] text-[#0F766E]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                      Lead capture and draft approval flow
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                      Reads UTM campaign tags from the page URL, checks duplicate email and
                      company pairs, calculates a transparent score (0–100), saves a CRM
                      lead, creates a follow-up task, drafts a welcome reply using a mock
                      AI provider, and pauses until an admin approves simulated sending.
                    </p>
                  </div>
                </div>
              </div>

              <div className="panel p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FEF3C7] text-[#B45309]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                      Site photo helmet detection flow
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                      A logged-in manager uploads an image to the Python FastAPI service.
                      If a trained <code className="text-xs">best.pt</code> file is present,
                      Ultralytics YOLO detects <code className="text-xs">person</code> and{" "}
                      <code className="text-xs">helmet</code> boxes. Without weights, it
                      returns clearly labelled demo mock boxes so the alert approval queue
                      can still be tested.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick campaign test links */}
            <div className="panel-subtle p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                <Link2 className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                Try sample campaign links
              </div>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Click a preset to update the URL query parameters and watch the campaign
                attribution summary update live.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SAMPLE_CAMPAIGNS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => setSearchParams(new URLSearchParams(c.search))}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    {c.label}
                  </button>
                ))}
                {hasUtm && (
                  <button
                    type="button"
                    onClick={() => setSearchParams(new URLSearchParams())}
                    className="px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    Clear UTM
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Right column: interactive campaign lead form */}
          <section className="panel p-6">
            <div className="mb-5 border-b border-[var(--border-hairline)] pb-4">
              <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
                Request a demo walkthrough
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Submit sample details to trigger the backend lead workflow.
              </p>
            </div>

            {/* Campaign source summary */}
            <div className="mb-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  Campaign source summary
                </span>
                <Badge tone={hasUtm ? "teal" : "slate"}>
                  {hasUtm ? "UTM detected" : "Direct visit"}
                </Badge>
              </div>
              {hasUtm ? (
                <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div>
                    <dt className="text-[var(--ink-muted)]">utm_source</dt>
                    <dd className="font-mono-tech font-medium text-[var(--ink-primary)]">
                      {utm.utmSource || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">utm_medium</dt>
                    <dd className="font-mono-tech font-medium text-[var(--ink-primary)]">
                      {utm.utmMedium || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">utm_campaign</dt>
                    <dd className="font-mono-tech font-medium text-[var(--ink-primary)]">
                      {utm.utmCampaign || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">utm_content / term</dt>
                    <dd className="font-mono-tech font-medium text-[var(--ink-primary)]">
                      {[utm.utmContent, utm.utmTerm].filter(Boolean).join(" / ") || "—"}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                  No UTM query parameters found. Open with{" "}
                  <code className="rounded bg-white px-1 py-0.5 text-[11px]">
                    ?utm_source=linkedin&amp;utm_campaign=ai_workflow_demo
                  </code>{" "}
                  or pick a sample link on the left.
                </p>
              )}
            </div>

            {result && (
              <div className="mb-5 rounded-lg border border-[#99F6E4] bg-[#CCFBF1]/45 p-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" />
                  <div className="space-y-2">
                    <div className="font-semibold text-[#0F5149]">
                      Lead saved in demo CRM
                    </div>
                    <p className="text-xs leading-relaxed text-[#0F5149]">
                      {result.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <Badge tone={statusTone(result.lead.status)}>
                        Status: {formatStatus(result.lead.status)}
                      </Badge>
                      <Badge tone="slate">Score: {result.lead.score}/100</Badge>
                      <Badge tone="amber">Draft: Pending approval</Badge>
                    </div>
                    <div className="text-xs text-[#0F5149]/90">
                      Workflow run{" "}
                      <span className="font-mono-tech">{result.workflowRun.id}</span>{" "}
                      paused at human approval.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {formError && (
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-xs text-[#991B1B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="lead-name"
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Full name <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="lead-name"
                    type="text"
                    className="input-field"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="lead-email"
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Work email <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="lead-email"
                    type="email"
                    className="input-field"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.test"
                    required
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.email}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="lead-company"
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Company <span className="text-[var(--ink-muted)]">(+30 score)</span>
                  </label>
                  <input
                    id="lead-company"
                    type="text"
                    className="input-field"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Northwind Demo Co"
                  />
                </div>

                <div>
                  <label
                    htmlFor="lead-phone"
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Phone optional <span className="text-[var(--ink-muted)]">(+15 score)</span>
                  </label>
                  <input
                    id="lead-phone"
                    type="tel"
                    className="input-field"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1-555-0100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="lead-interest"
                  className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                >
                  Service interest <span className="text-[#B91C1C]">*</span>
                </label>
                <select
                  id="lead-interest"
                  className="input-field"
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
                <label
                  htmlFor="lead-message"
                  className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                >
                  Message <span className="text-[#B91C1C]">*</span>{" "}
                  <span className="text-[var(--ink-muted)]">
                    ({message.trim().length} chars; &gt;80 adds +20 score)
                  </span>
                </label>
                <textarea
                  id="lead-message"
                  rows={3}
                  className="input-field resize-y"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe what you want to test in this workflow demo..."
                  required
                />
                {fieldErrors.message && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.message}</p>
                )}
              </div>

              <div>
                <label className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[#0F766E]"
                  />
                  <span>
                    I understand this is a local learning demo using sample records and
                    simulated email drafts. No real email will be sent.
                  </span>
                </label>
                {fieldErrors.consent && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.consent}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2.5 text-sm"
              >
                {submitting ? "Running lead workflow..." : "Submit demo inquiry"}
              </button>
            </form>
          </section>
        </div>

        {/* Honest limitations footer strip */}
        <section className="mt-12 grid gap-4 border-t border-[var(--border-hairline)] pt-8 md:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Transparent rule scoring
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              No black-box ML claims. Lead score uses five deterministic rules saved as
              readable text reasons in PostgreSQL for every submission.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Human approval gate
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Automated steps only create drafts and open alerts. Approving an email
              triggers a local simulated send and logs the actor in the audit trail.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Honest computer vision status
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              No accuracy numbers are claimed. Real detections require a locally trained
              YOLO <code className="text-[11px]">best.pt</code> model documented in{" "}
              <code className="text-[11px]">docs/yolo-training.md</code>.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
