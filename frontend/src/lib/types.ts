export type LeadStatus =
  | "new"
  | "qualified"
  | "contacted"
  | "follow_up"
  | "converted"
  | "rejected";

export type ModelMode = "real_yolo" | "demo_mock";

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
  type: "lead_capture" | "safety_detection";
  relatedLeadId: string | null;
  relatedAlertId: string | null;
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

export interface DetectionBox {
  className: string;
  confidence: number;
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

export interface DetectionRecord {
  id: string;
  imageName: string;
  imagePath: string | null;
  detections: DetectionBox[];
  personCount: number;
  helmetCount: number;
  modelMode: ModelMode;
  createdAt: string;
  alertStatus?: string | null;
  alertId?: string | null;
}

export interface SafetyAlertRecord {
  id: string;
  detectionRecordId: string;
  status: "pending_approval" | "approved" | "rejected";
  messageDraft: string;
  approvedById: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  detectionRecord?: DetectionRecord;
  approvedBy?: PublicUser | null;
}

export interface SafetyAlertDetail extends SafetyAlertRecord {
  detectionRecord: DetectionRecord;
  approvedBy: PublicUser | null;
  workflowRuns: WorkflowRunRecord[];
  auditLogs: AuditLogRecord[];
}

export interface DashboardSummary {
  totals: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    followUpDue: number;
    safetyAlerts: number;
    pendingSafetyAlerts: number;
    approvedEmails: number;
    pendingEmails: number;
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
  maxUploadMb: number;
  services: {
    backend: { status: string };
    database: { status: string; message?: string };
    visionService: {
      reachable: boolean;
      status: string;
      modelMode: string;
      modelFileExists: boolean;
      modelPathConfigured: string;
      message: string;
      error?: string;
    };
  };
}
