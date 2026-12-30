import React from "react";

type BadgeTone = "teal" | "amber" | "red" | "slate" | "dark";

const TONE_STYLES: Record<BadgeTone, React.CSSProperties> = {
  teal: {
    backgroundColor: "var(--ok-wash)",
    color: "var(--ok)",
    borderColor: "var(--ok-line)",
  },
  amber: {
    backgroundColor: "var(--gate-wash)",
    color: "var(--gate)",
    borderColor: "var(--gate-line)",
  },
  red: {
    backgroundColor: "var(--danger-wash)",
    color: "var(--danger)",
    borderColor: "var(--danger-line)",
  },
  slate: {
    backgroundColor: "var(--surface-subtle)",
    color: "var(--ink-secondary)",
    borderColor: "var(--line)",
  },
  dark: {
    backgroundColor: "var(--accent)",
    color: "var(--ink-inverse)",
    borderColor: "var(--accent)",
  },
};

export function Badge({
  tone = "slate",
  children,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
}) {
  return (
    <span
      style={TONE_STYLES[tone]}
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap"
    >
      {children}
    </span>
  );
}

export function BrandMark() {
  return (
    <span className="brand-dot" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <rect x="2" y="2" width="3.5" height="8" rx="1" fill="currentColor" />
        <rect
          x="6.5"
          y="4.5"
          width="3.5"
          height="5.5"
          rx="1"
          fill="currentColor"
          fillOpacity="0.72"
        />
      </svg>
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case "qualified":
    case "converted":
    case "approved":
    case "approved_simulated_sent":
    case "completed":
    case "ok":
      return "teal";
    case "follow_up":
    case "pending_approval":
    case "waiting_approval":
    case "waiting_human":
    case "open":
    case "degraded":
      return "amber";
    case "rejected":
    case "failed":
    case "blocked":
    case "error":
      return "red";
    default:
      return "slate";
  }
}

export function formatStatus(status: string): string {
  const labels: Record<string, string> = {
    new: "New",
    qualified: "Qualified",
    contacted: "Contacted",
    follow_up: "Follow up",
    converted: "Converted",
    rejected: "Rejected",
    pending_approval: "Pending approval",
    approved_simulated_sent: "Approved (simulated)",
    approved: "Approved",
    waiting_approval: "Waiting approval",
    waiting_human: "Waiting human",
    completed: "Completed",
    blocked: "Blocked",
    failed: "Failed",
    skipped: "Skipped",
    running: "Running",
    open: "Open",
    cancelled: "Cancelled",
  };
  return labels[status] ?? status.replace(/_/g, " ");
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
