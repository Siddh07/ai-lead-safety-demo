export type LeadStatus =
  | "new"
  | "qualified"
  | "contacted"
  | "follow_up"
  | "converted"
  | "rejected";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  serviceInterest: string;
  message: string;
  consent: boolean;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  score: number;
  scoreReasons: string[];
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUpTaskRecord {
  id: string;
  leadId: string;
  title: string;
  dueAt: string;
  status: "open" | "completed" | "cancelled";
  createdAt: string;
}

export interface EmailDraftRecord {
  id: string;
  leadId: string;
  subject: string;
  body: string;
  status: "pending_approval" | "approved_simulated_sent" | "rejected";
  approvedById: string | null;
  approvedAt: string | null;
  sentAt: string | null;
  createdAt: string;
  approvedBy?: PublicUser | null;
}

export interface WorkflowStep {
  key: string;
  label: string;
  status: "completed" | "waiting_human" | "skipped" | "failed" | "pending";
  timestamp: string;
  detail: string;
}

export interface WorkflowRunRecord {
  id: string;
  type: "lead_capture";
  relatedLeadId: string | null;
  status: "running" | "waiting_approval" | "completed" | "blocked" | "failed";
  steps: WorkflowStep[];
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface NoteRecord {
  id: string;
  leadId: string;
  authorId: string;
  body: string;
  createdAt: string;
  author?: PublicUser | null;
}

export interface AuditLogRecord {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
  actor?: PublicUser | null;
}

export interface LeadDetail extends LeadRecord {
  followUpTasks: FollowUpTaskRecord[];
  emailDrafts: EmailDraftRecord[];
  notes: NoteRecord[];
  workflowRuns: WorkflowRunRecord[];
  auditLogs: AuditLogRecord[];
}

export interface DashboardSummary {
  totals: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    followUpDue: number;
    pendingEmails: number;
    approvedEmails: number;
  };
  leadsBySource: Array<{ label: string; count: number }>;
  leadsByCampaign: Array<{ label: string; count: number }>;
  leadsByStatus: Array<{ status: string; count: number }>;
  isDemoDataNotice: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  demoMode: boolean;
  emailMode: string;
  aiProvider: {
    mode: string;
    name: string;
    demoMode: boolean;
    notice: string;
  };
  n8nWebhookEnabled: boolean;
  services: {
    backend: { status: string };
    database: { status: string; message?: string };
  };
}
