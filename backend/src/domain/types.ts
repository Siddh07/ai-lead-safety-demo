export type LeadStatus =
  | "new"
  | "qualified"
  | "contacted"
  | "follow_up"
  | "converted"
  | "rejected";

export type TaskStatus = "open" | "completed" | "cancelled";

export type EmailDraftStatus =
  | "pending_approval"
  | "approved_simulated_sent"
  | "rejected";

export type WorkflowType = "lead_capture";

export type WorkflowRunStatus =
  | "running"
  | "waiting_approval"
  | "completed"
  | "blocked"
  | "failed";

export type WorkflowStepStatus =
  | "completed"
  | "waiting_human"
  | "skipped"
  | "failed"
  | "pending";

export interface WorkflowStep {
  key: string;
  label: string;
  status: WorkflowStepStatus;
  timestamp: string;
  detail: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface FollowUpTaskRecord {
  id: string;
  leadId: string;
  title: string;
  dueAt: Date;
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailDraftRecord {
  id: string;
  leadId: string;
  subject: string;
  body: string;
  status: EmailDraftStatus;
  approvedById: string | null;
  approvedAt: Date | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  approvedBy?: PublicUser | null;
}

export interface WorkflowRunRecord {
  id: string;
  type: WorkflowType;
  relatedLeadId: string | null;
  status: WorkflowRunStatus;
  steps: WorkflowStep[];
  errorMessage: string | null;
  startedAt: Date;
  finishedAt: Date | null;
}

export interface AuditLogRecord {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: Date;
  actor?: PublicUser | null;
}

export interface NoteRecord {
  id: string;
  leadId: string;
  authorId: string;
  body: string;
  createdAt: Date;
  author?: PublicUser | null;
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
