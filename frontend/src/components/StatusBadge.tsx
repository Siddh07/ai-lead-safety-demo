import React from "react";

type BadgeTone = "teal" | "amber" | "red" | "slate";

const TONE_CLASSES: Record<BadgeTone, string> = {
  teal: "bg-[#CCFBF1] text-[#0F5149] border-[#99F6E4]",
  amber: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
  red: "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]",
  slate: "bg-[#EDF0F4] text-[#334155] border-[#DDE2E8]",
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
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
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
    case "real_yolo":
      return "teal";
    case "follow_up":
    case "pending_approval":
    case "waiting_approval":
    case "waiting_human":
    case "demo_mock":
    case "open":
    case "degraded":
      return "amber";
    case "rejected":
    case "failed":
    case "blocked":
    case "error":
    case "unreachable":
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
    approved_simulated_sent: "Approved (simulated send)",
    approved: "Approved",
    waiting_approval: "Waiting approval",
    waiting_human: "Waiting human",
    completed: "Completed",
    blocked: "Blocked",
    failed: "Failed",
    skipped: "Skipped",
    running: "Running",
    demo_mock: "Demo mock",
    real_yolo: "Real YOLO",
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
