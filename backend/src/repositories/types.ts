import {
  AlertStatus,
  AuditLogRecord,
  DashboardSummary,
  DetectionBox,
  DetectionRecordEntity,
  EmailDraftRecord,
  EmailDraftStatus,
  FollowUpTaskRecord,
  LeadDetail,
  LeadRecord,
  LeadStatus,
  ModelMode,
  NoteRecord,
  PublicUser,
  SafetyAlertDetail,
  SafetyAlertRecord,
  UserRecord,
  WorkflowRunRecord,
  WorkflowRunStatus,
  WorkflowStep,
  WorkflowType,
} from "../domain/types";

export interface LeadFilters {
  status?: LeadStatus;
  source?: string;
  campaign?: string;
  search?: string;
  minScore?: number;
  maxScore?: number;
}

export interface CreateLeadInput {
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
}

export interface AppRepository {
  ping(): Promise<{ ok: boolean; error?: string }>;

  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<PublicUser | null>;
  createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: string;
  }): Promise<PublicUser>;

  findDuplicateLead(email: string, company: string | null): Promise<LeadRecord | null>;
  createLead(input: CreateLeadInput): Promise<LeadRecord>;
  listLeads(filters: LeadFilters): Promise<LeadRecord[]>;
  getLeadDetail(id: string): Promise<LeadDetail | null>;
  findLeadById(id: string): Promise<LeadRecord | null>;
  updateLeadStatus(id: string, status: LeadStatus): Promise<LeadRecord>;

  createFollowUpTask(input: {
    leadId: string;
    title: string;
    dueAt: Date;
    status?: "open" | "completed" | "cancelled";
  }): Promise<FollowUpTaskRecord>;

  createEmailDraft(input: {
    leadId: string;
    subject: string;
    body: string;
    status?: EmailDraftStatus;
  }): Promise<EmailDraftRecord>;
  findLatestEmailDraftByLead(leadId: string): Promise<EmailDraftRecord | null>;
  updateEmailDraft(
    id: string,
    input: {
      status: EmailDraftStatus;
      approvedById?: string | null;
      approvedAt?: Date | null;
      sentAt?: Date | null;
    }
  ): Promise<EmailDraftRecord>;

  createNote(input: {
    leadId: string;
    authorId: string;
    body: string;
  }): Promise<NoteRecord>;

  createWorkflowRun(input: {
    type: WorkflowType;
    relatedLeadId?: string | null;
    relatedAlertId?: string | null;
    status: WorkflowRunStatus;
    steps: WorkflowStep[];
    errorMessage?: string | null;
    startedAt?: Date;
    finishedAt?: Date | null;
  }): Promise<WorkflowRunRecord>;
  updateWorkflowRun(
    id: string,
    input: {
      relatedLeadId?: string | null;
      relatedAlertId?: string | null;
      status: WorkflowRunStatus;
      steps: WorkflowStep[];
      errorMessage?: string | null;
      finishedAt?: Date | null;
    }
  ): Promise<WorkflowRunRecord>;
  findLatestWorkflowRunByLead(leadId: string): Promise<WorkflowRunRecord | null>;
  findLatestWorkflowRunByAlert(alertId: string): Promise<WorkflowRunRecord | null>;
  listWorkflowRuns(limit?: number): Promise<WorkflowRunRecord[]>;

  createDetectionRecord(input: {
    imageName: string;
    imagePath: string | null;
    detections: DetectionBox[];
    personCount: number;
    helmetCount: number;
    modelMode: ModelMode;
  }): Promise<DetectionRecordEntity>;
  listDetectionRecords(limit?: number): Promise<Array<DetectionRecordEntity & { alertStatus: string | null; alertId: string | null }>>;

  createSafetyAlert(input: {
    detectionRecordId: string;
    status?: AlertStatus;
    messageDraft: string;
  }): Promise<SafetyAlertRecord>;
  listSafetyAlerts(): Promise<SafetyAlertRecord[]>;
  getSafetyAlertDetail(id: string): Promise<SafetyAlertDetail | null>;
  findSafetyAlertById(id: string): Promise<SafetyAlertRecord | null>;
  updateSafetyAlert(
    id: string,
    input: {
      status: AlertStatus;
      approvedById: string;
      approvedAt: Date;
    }
  ): Promise<SafetyAlertRecord>;

  createAuditLog(input: {
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown>;
  }): Promise<AuditLogRecord>;
  listAuditLogsForEntity(entityType: string, entityId: string): Promise<AuditLogRecord[]>;

  getDashboardSummary(): Promise<DashboardSummary>;
}
