import crypto from "crypto";
import { normalizeText } from "../domain/scoring";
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
import { AppRepository, CreateLeadInput, LeadFilters } from "./types";

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _passwordHash, ...pub } = user;
  return pub;
}

export class InMemoryRepository implements AppRepository {
  private users: UserRecord[] = [];
  private leads: LeadRecord[] = [];
  private tasks: FollowUpTaskRecord[] = [];
  private drafts: EmailDraftRecord[] = [];
  private notes: NoteRecord[] = [];
  private workflowRuns: WorkflowRunRecord[] = [];
  private detections: DetectionRecordEntity[] = [];
  private alerts: SafetyAlertRecord[] = [];
  private auditLogs: AuditLogRecord[] = [];

  async ping(): Promise<{ ok: boolean; error?: string }> {
    return { ok: true };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const target = email.trim().toLowerCase();
    return this.users.find((u) => u.email.toLowerCase() === target) ?? null;
  }

  async findUserById(id: string): Promise<PublicUser | null> {
    const user = this.users.find((u) => u.id === id);
    return user ? toPublicUser(user) : null;
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: string;
  }): Promise<PublicUser> {
    const now = new Date();
    const user: UserRecord = {
      id: makeId("usr"),
      name: input.name,
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    return toPublicUser(user);
  }

  async findDuplicateLead(
    email: string,
    company: string | null
  ): Promise<LeadRecord | null> {
    const targetEmail = normalizeText(email);
    const targetCompany = normalizeText(company);
    return (
      this.leads.find(
        (l) =>
          normalizeText(l.email) === targetEmail &&
          normalizeText(l.company) === targetCompany
      ) ?? null
    );
  }

  async createLead(input: CreateLeadInput): Promise<LeadRecord> {
    const now = new Date();
    const lead: LeadRecord = {
      id: makeId("lead"),
      ...input,
      email: input.email.trim().toLowerCase(),
      createdAt: now,
      updatedAt: now,
    };
    this.leads.push(lead);
    return { ...lead };
  }

  async listLeads(filters: LeadFilters): Promise<LeadRecord[]> {
    return this.leads
      .filter((lead) => {
        if (filters.status && lead.status !== filters.status) return false;
        if (
          filters.source &&
          normalizeText(lead.utmSource) !== normalizeText(filters.source)
        ) {
          return false;
        }
        if (
          filters.campaign &&
          normalizeText(lead.utmCampaign) !== normalizeText(filters.campaign)
        ) {
          return false;
        }
        if (filters.minScore !== undefined && lead.score < filters.minScore) {
          return false;
        }
        if (filters.maxScore !== undefined && lead.score > filters.maxScore) {
          return false;
        }
        if (filters.search) {
          const q = normalizeText(filters.search);
          const hay = `${lead.name} ${lead.email} ${lead.company ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async findLeadById(id: string): Promise<LeadRecord | null> {
    const lead = this.leads.find((l) => l.id === id);
    return lead ? { ...lead } : null;
  }

  async getLeadDetail(id: string): Promise<LeadDetail | null> {
    const lead = this.leads.find((l) => l.id === id);
    if (!lead) return null;

    const enrichUser = (userId: string | null) => {
      if (!userId) return null;
      const u = this.users.find((x) => x.id === userId);
      return u ? toPublicUser(u) : null;
    };

    return {
      ...lead,
      followUpTasks: this.tasks
        .filter((t) => t.leadId === id)
        .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime()),
      emailDrafts: this.drafts
        .filter((d) => d.leadId === id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((d) => ({ ...d, approvedBy: enrichUser(d.approvedById) })),
      notes: this.notes
        .filter((n) => n.leadId === id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((n) => ({ ...n, author: enrichUser(n.authorId) })),
      workflowRuns: this.workflowRuns
        .filter((w) => w.relatedLeadId === id)
        .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()),
      auditLogs: this.auditLogs
        .filter((a) => a.entityType === "lead" && a.entityId === id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((a) => ({ ...a, actor: enrichUser(a.actorId) })),
    };
  }

  async updateLeadStatus(id: string, status: LeadStatus): Promise<LeadRecord> {
    const lead = this.leads.find((l) => l.id === id);
    if (!lead) throw new Error(`Lead ${id} not found`);
    lead.status = status;
    lead.updatedAt = new Date();
    return { ...lead };
  }

  async createFollowUpTask(input: {
    leadId: string;
    title: string;
    dueAt: Date;
    status?: "open" | "completed" | "cancelled";
  }): Promise<FollowUpTaskRecord> {
    const now = new Date();
    const task: FollowUpTaskRecord = {
      id: makeId("task"),
      leadId: input.leadId,
      title: input.title,
      dueAt: input.dueAt,
      status: input.status ?? "open",
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.push(task);
    return { ...task };
  }

  async createEmailDraft(input: {
    leadId: string;
    subject: string;
    body: string;
    status?: EmailDraftStatus;
  }): Promise<EmailDraftRecord> {
    const now = new Date();
    const draft: EmailDraftRecord = {
      id: makeId("draft"),
      leadId: input.leadId,
      subject: input.subject,
      body: input.body,
      status: input.status ?? "pending_approval",
      approvedById: null,
      approvedAt: null,
      sentAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.drafts.push(draft);
    return { ...draft };
  }

  async findLatestEmailDraftByLead(
    leadId: string
  ): Promise<EmailDraftRecord | null> {
    const rows = this.drafts
      .filter((d) => d.leadId === leadId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return rows[0] ? { ...rows[0] } : null;
  }

  async updateEmailDraft(
    id: string,
    input: {
      status: EmailDraftStatus;
      approvedById?: string | null;
      approvedAt?: Date | null;
      sentAt?: Date | null;
    }
  ): Promise<EmailDraftRecord> {
    const draft = this.drafts.find((d) => d.id === id);
    if (!draft) throw new Error(`EmailDraft ${id} not found`);
    draft.status = input.status;
    if (input.approvedById !== undefined) draft.approvedById = input.approvedById;
    if (input.approvedAt !== undefined) draft.approvedAt = input.approvedAt;
    if (input.sentAt !== undefined) draft.sentAt = input.sentAt;
    draft.updatedAt = new Date();
    const u = draft.approvedById
      ? this.users.find((x) => x.id === draft.approvedById)
      : null;
    return { ...draft, approvedBy: u ? toPublicUser(u) : null };
  }

  async createNote(input: {
    leadId: string;
    authorId: string;
    body: string;
  }): Promise<NoteRecord> {
    const note: NoteRecord = {
      id: makeId("note"),
      leadId: input.leadId,
      authorId: input.authorId,
      body: input.body,
      createdAt: new Date(),
    };
    this.notes.push(note);
    const u = this.users.find((x) => x.id === input.authorId);
    return { ...note, author: u ? toPublicUser(u) : null };
  }

  async createWorkflowRun(input: {
    type: WorkflowType;
    relatedLeadId?: string | null;
    relatedAlertId?: string | null;
    status: WorkflowRunStatus;
    steps: WorkflowStep[];
    errorMessage?: string | null;
    startedAt?: Date;
    finishedAt?: Date | null;
  }): Promise<WorkflowRunRecord> {
    const run: WorkflowRunRecord = {
      id: makeId("wf"),
      type: input.type,
      relatedLeadId: input.relatedLeadId ?? null,
      relatedAlertId: input.relatedAlertId ?? null,
      status: input.status,
      steps: [...input.steps],
      errorMessage: input.errorMessage ?? null,
      startedAt: input.startedAt ?? new Date(),
      finishedAt: input.finishedAt ?? null,
    };
    this.workflowRuns.push(run);
    return { ...run };
  }

  async updateWorkflowRun(
    id: string,
    input: {
      relatedLeadId?: string | null;
      relatedAlertId?: string | null;
      status: WorkflowRunStatus;
      steps: WorkflowStep[];
      errorMessage?: string | null;
      finishedAt?: Date | null;
    }
  ): Promise<WorkflowRunRecord> {
    const run = this.workflowRuns.find((w) => w.id === id);
    if (!run) throw new Error(`WorkflowRun ${id} not found`);
    if (input.relatedLeadId !== undefined) run.relatedLeadId = input.relatedLeadId;
    if (input.relatedAlertId !== undefined) run.relatedAlertId = input.relatedAlertId;
    run.status = input.status;
    run.steps = [...input.steps];
    run.errorMessage = input.errorMessage ?? null;
    run.finishedAt = input.finishedAt ?? null;
    return { ...run };
  }

  async findLatestWorkflowRunByLead(
    leadId: string
  ): Promise<WorkflowRunRecord | null> {
    const rows = this.workflowRuns
      .filter((w) => w.relatedLeadId === leadId)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
    return rows[0] ? { ...rows[0] } : null;
  }

  async findLatestWorkflowRunByAlert(
    alertId: string
  ): Promise<WorkflowRunRecord | null> {
    const rows = this.workflowRuns
      .filter((w) => w.relatedAlertId === alertId)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
    return rows[0] ? { ...rows[0] } : null;
  }

  async listWorkflowRuns(limit = 50): Promise<WorkflowRunRecord[]> {
    return this.workflowRuns
      .slice()
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .slice(0, limit);
  }

  async createDetectionRecord(input: {
    imageName: string;
    imagePath: string | null;
    detections: DetectionBox[];
    personCount: number;
    helmetCount: number;
    modelMode: ModelMode;
  }): Promise<DetectionRecordEntity> {
    const record: DetectionRecordEntity = {
      id: makeId("det"),
      imageName: input.imageName,
      imagePath: input.imagePath,
      detections: [...input.detections],
      personCount: input.personCount,
      helmetCount: input.helmetCount,
      modelMode: input.modelMode,
      createdAt: new Date(),
    };
    this.detections.push(record);
    return { ...record };
  }

  async listDetectionRecords(limit = 50) {
    return this.detections
      .slice()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((det) => {
        const alert = this.alerts.find((a) => a.detectionRecordId === det.id);
        return {
          ...det,
          alertStatus: alert?.status ?? null,
          alertId: alert?.id ?? null,
        };
      });
  }

  async createSafetyAlert(input: {
    detectionRecordId: string;
    status?: AlertStatus;
    messageDraft: string;
  }): Promise<SafetyAlertRecord> {
    const now = new Date();
    const alert: SafetyAlertRecord = {
      id: makeId("alert"),
      detectionRecordId: input.detectionRecordId,
      status: input.status ?? "pending_approval",
      messageDraft: input.messageDraft,
      approvedById: null,
      approvedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.alerts.push(alert);
    const detection = this.detections.find((d) => d.id === input.detectionRecordId);
    return { ...alert, detectionRecord: detection, approvedBy: null };
  }

  async listSafetyAlerts(): Promise<SafetyAlertRecord[]> {
    return this.alerts
      .slice()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((alert) => ({
        ...alert,
        detectionRecord: this.detections.find(
          (d) => d.id === alert.detectionRecordId
        ),
        approvedBy: alert.approvedById
          ? toPublicUser(this.users.find((u) => u.id === alert.approvedById)!)
          : null,
      }));
  }

  async findSafetyAlertById(id: string): Promise<SafetyAlertRecord | null> {
    const alert = this.alerts.find((a) => a.id === id);
    if (!alert) return null;
    return {
      ...alert,
      detectionRecord: this.detections.find(
        (d) => d.id === alert.detectionRecordId
      ),
      approvedBy: alert.approvedById
        ? toPublicUser(this.users.find((u) => u.id === alert.approvedById)!)
        : null,
    };
  }

  async getSafetyAlertDetail(id: string): Promise<SafetyAlertDetail | null> {
    const alert = this.alerts.find((a) => a.id === id);
    if (!alert) return null;
    const det = this.detections.find((d) => d.id === alert.detectionRecordId);
    if (!det) return null;
    const approver = alert.approvedById
      ? this.users.find((u) => u.id === alert.approvedById)
      : null;

    return {
      ...alert,
      detectionRecord: det,
      approvedBy: approver ? toPublicUser(approver) : null,
      workflowRuns: this.workflowRuns
        .filter((w) => w.relatedAlertId === id)
        .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()),
      auditLogs: this.auditLogs
        .filter((a) => a.entityType === "safety_alert" && a.entityId === id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    };
  }

  async updateSafetyAlert(
    id: string,
    input: {
      status: AlertStatus;
      approvedById: string;
      approvedAt: Date;
    }
  ): Promise<SafetyAlertRecord> {
    const alert = this.alerts.find((a) => a.id === id);
    if (!alert) throw new Error(`SafetyAlert ${id} not found`);
    alert.status = input.status;
    alert.approvedById = input.approvedById;
    alert.approvedAt = input.approvedAt;
    alert.updatedAt = new Date();
    return {
      ...alert,
      detectionRecord: this.detections.find(
        (d) => d.id === alert.detectionRecordId
      ),
      approvedBy: toPublicUser(
        this.users.find((u) => u.id === input.approvedById)!
      ),
    };
  }

  async createAuditLog(input: {
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    const log: AuditLogRecord = {
      id: makeId("aud"),
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details: input.details,
      createdAt: new Date(),
    };
    this.auditLogs.push(log);
    return { ...log };
  }

  async listAuditLogsForEntity(
    entityType: string,
    entityId: string
  ): Promise<AuditLogRecord[]> {
    return this.auditLogs
      .filter((a) => a.entityType === entityType && a.entityId === entityId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const sourceMap = new Map<string, number>();
    const campaignMap = new Map<string, number>();
    const statusMap = new Map<string, number>();
    let newLeads = 0;
    let qualifiedLeads = 0;

    for (const lead of this.leads) {
      if (lead.status === "new") newLeads += 1;
      if (lead.status === "qualified") qualifiedLeads += 1;
      const source = (lead.utmSource || "direct").toLowerCase();
      sourceMap.set(source, (sourceMap.get(source) ?? 0) + 1);
      const campaign = lead.utmCampaign || "none";
      campaignMap.set(campaign, (campaignMap.get(campaign) ?? 0) + 1);
      statusMap.set(lead.status, (statusMap.get(lead.status) ?? 0) + 1);
    }

    const toSortedArray = (map: Map<string, number>) =>
      Array.from(map.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);

    return {
      totals: {
        totalLeads: this.leads.length,
        newLeads,
        qualifiedLeads,
        followUpDue: this.tasks.filter((t) => t.status === "open").length,
        safetyAlerts: this.alerts.length,
        pendingSafetyAlerts: this.alerts.filter(
          (a) => a.status === "pending_approval"
        ).length,
        approvedEmails: this.drafts.filter(
          (e) => e.status === "approved_simulated_sent"
        ).length,
        pendingEmails: this.drafts.filter(
          (e) => e.status === "pending_approval"
        ).length,
      },
      leadsBySource: toSortedArray(sourceMap),
      leadsByCampaign: toSortedArray(campaignMap),
      leadsByStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      isDemoDataNotice:
        "Counts reflect local database records including seeded demo data. Not real customer metrics.",
    };
  }
}
