import { Prisma, PrismaClient } from "@prisma/client";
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
  TaskStatus,
  UserRecord,
  WorkflowRunRecord,
  WorkflowRunStatus,
  WorkflowStep,
  WorkflowType,
} from "../domain/types";
import { AppRepository, CreateLeadInput, LeadFilters } from "./types";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

function toLeadRecord(row: {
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
  scoreReasons: Prisma.JsonValue;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): LeadRecord {
  return {
    ...row,
    scoreReasons: Array.isArray(row.scoreReasons)
      ? row.scoreReasons.map(String)
      : [],
    status: row.status as LeadStatus,
  };
}

function toWorkflowRun(row: {
  id: string;
  type: string;
  relatedLeadId: string | null;
  relatedAlertId: string | null;
  status: string;
  steps: Prisma.JsonValue;
  errorMessage: string | null;
  startedAt: Date;
  finishedAt: Date | null;
}): WorkflowRunRecord {
  return {
    ...row,
    type: row.type as WorkflowType,
    status: row.status as WorkflowRunStatus,
    steps: Array.isArray(row.steps)
      ? (row.steps as unknown as WorkflowStep[])
      : [],
  };
}

function toDetection(row: {
  id: string;
  imageName: string;
  imagePath: string | null;
  detections: Prisma.JsonValue;
  personCount: number;
  helmetCount: number;
  modelMode: string;
  createdAt: Date;
}): DetectionRecordEntity {
  return {
    ...row,
    detections: Array.isArray(row.detections)
      ? (row.detections as unknown as DetectionBox[])
      : [],
    modelMode: row.modelMode === "real_yolo" ? "real_yolo" : "demo_mock",
  };
}

function toAuditLog(row: {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Prisma.JsonValue;
  createdAt: Date;
  actor?: PublicUser | null;
}): AuditLogRecord {
  return {
    ...row,
    details:
      row.details && typeof row.details === "object" && !Array.isArray(row.details)
        ? (row.details as Record<string, unknown>)
        : {},
    actor: row.actor ?? null,
  };
}

export class PrismaRepository implements AppRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ping(): Promise<{ ok: boolean; error?: string }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Database unreachable",
      };
    }
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  }

  async findUserById(id: string): Promise<PublicUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: string;
  }): Promise<PublicUser> {
    return this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email.trim().toLowerCase(),
        passwordHash: input.passwordHash,
        role: input.role,
      },
      select: publicUserSelect,
    });
  }

  async findDuplicateLead(
    email: string,
    company: string | null
  ): Promise<LeadRecord | null> {
    const candidates = await this.prisma.lead.findMany({
      where: {
        email: { equals: email.trim(), mode: "insensitive" },
      },
    });
    const targetCompany = normalizeText(company);
    const match = candidates.find(
      (lead) => normalizeText(lead.company) === targetCompany
    );
    return match ? toLeadRecord(match) : null;
  }

  async createLead(input: CreateLeadInput): Promise<LeadRecord> {
    const created = await this.prisma.lead.create({
      data: {
        name: input.name,
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        company: input.company,
        serviceInterest: input.serviceInterest,
        message: input.message,
        consent: input.consent,
        utmSource: input.utmSource,
        utmMedium: input.utmMedium,
        utmCampaign: input.utmCampaign,
        utmContent: input.utmContent,
        utmTerm: input.utmTerm,
        score: input.score,
        scoreReasons: input.scoreReasons as Prisma.InputJsonValue,
        status: input.status,
      },
    });
    return toLeadRecord(created);
  }

  async listLeads(filters: LeadFilters): Promise<LeadRecord[]> {
    const where: Prisma.LeadWhereInput = {};
    if (filters.status) where.status = filters.status;
    if (filters.source) {
      where.utmSource = { equals: filters.source, mode: "insensitive" };
    }
    if (filters.campaign) {
      where.utmCampaign = { equals: filters.campaign, mode: "insensitive" };
    }
    if (filters.minScore !== undefined || filters.maxScore !== undefined) {
      where.score = {};
      if (filters.minScore !== undefined) where.score.gte = filters.minScore;
      if (filters.maxScore !== undefined) where.score.lte = filters.maxScore;
    }
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: "insensitive" } },
        { email: { contains: filters.search, mode: "insensitive" } },
        { company: { contains: filters.search, mode: "insensitive" } },
      ];
    }

    const rows = await this.prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toLeadRecord);
  }

  async findLeadById(id: string): Promise<LeadRecord | null> {
    const row = await this.prisma.lead.findUnique({ where: { id } });
    return row ? toLeadRecord(row) : null;
  }

  async getLeadDetail(id: string): Promise<LeadDetail | null> {
    const row = await this.prisma.lead.findUnique({
      where: { id },
      include: {
        followUpTasks: { orderBy: { dueAt: "asc" } },
        emailDrafts: {
          orderBy: { createdAt: "desc" },
          include: { approvedBy: { select: publicUserSelect } },
        },
        notes: {
          orderBy: { createdAt: "desc" },
          include: { author: { select: publicUserSelect } },
        },
        workflowRuns: { orderBy: { startedAt: "desc" } },
      },
    });
    if (!row) return null;

    const auditRows = await this.prisma.auditLog.findMany({
      where: { entityType: "lead", entityId: id },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: publicUserSelect } },
    });

    return {
      ...toLeadRecord(row),
      followUpTasks: row.followUpTasks.map((t) => ({
        ...t,
        status: t.status as TaskStatus,
      })),
      emailDrafts: row.emailDrafts.map((d) => ({
        ...d,
        status: d.status as EmailDraftStatus,
      })),
      notes: row.notes as NoteRecord[],
      workflowRuns: row.workflowRuns.map(toWorkflowRun),
      auditLogs: auditRows.map(toAuditLog),
    };
  }

  async updateLeadStatus(id: string, status: LeadStatus): Promise<LeadRecord> {
    const updated = await this.prisma.lead.update({
      where: { id },
      data: { status },
    });
    return toLeadRecord(updated);
  }

  async createFollowUpTask(input: {
    leadId: string;
    title: string;
    dueAt: Date;
    status?: "open" | "completed" | "cancelled";
  }): Promise<FollowUpTaskRecord> {
    const created = await this.prisma.followUpTask.create({
      data: {
        leadId: input.leadId,
        title: input.title,
        dueAt: input.dueAt,
        status: input.status ?? "open",
      },
    });
    return { ...created, status: created.status as TaskStatus };
  }

  async createEmailDraft(input: {
    leadId: string;
    subject: string;
    body: string;
    status?: EmailDraftStatus;
  }): Promise<EmailDraftRecord> {
    const created = await this.prisma.emailDraft.create({
      data: {
        leadId: input.leadId,
        subject: input.subject,
        body: input.body,
        status: input.status ?? "pending_approval",
      },
    });
    return { ...created, status: created.status as EmailDraftStatus };
  }

  async findLatestEmailDraftByLead(
    leadId: string
  ): Promise<EmailDraftRecord | null> {
    const row = await this.prisma.emailDraft.findFirst({
      where: { leadId },
      orderBy: { createdAt: "desc" },
    });
    return row ? { ...row, status: row.status as EmailDraftStatus } : null;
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
    const updated = await this.prisma.emailDraft.update({
      where: { id },
      data: {
        status: input.status,
        approvedById: input.approvedById,
        approvedAt: input.approvedAt,
        sentAt: input.sentAt,
      },
      include: { approvedBy: { select: publicUserSelect } },
    });
    return { ...updated, status: updated.status as EmailDraftStatus };
  }

  async createNote(input: {
    leadId: string;
    authorId: string;
    body: string;
  }): Promise<NoteRecord> {
    return this.prisma.note.create({
      data: input,
      include: { author: { select: publicUserSelect } },
    });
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
    const created = await this.prisma.workflowRun.create({
      data: {
        type: input.type,
        relatedLeadId: input.relatedLeadId ?? null,
        relatedAlertId: input.relatedAlertId ?? null,
        status: input.status,
        steps: input.steps as unknown as Prisma.InputJsonValue,
        errorMessage: input.errorMessage ?? null,
        startedAt: input.startedAt ?? new Date(),
        finishedAt: input.finishedAt ?? null,
      },
    });
    return toWorkflowRun(created);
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
    const updated = await this.prisma.workflowRun.update({
      where: { id },
      data: {
        ...(input.relatedLeadId !== undefined
          ? { relatedLeadId: input.relatedLeadId }
          : {}),
        ...(input.relatedAlertId !== undefined
          ? { relatedAlertId: input.relatedAlertId }
          : {}),
        status: input.status,
        steps: input.steps as unknown as Prisma.InputJsonValue,
        errorMessage: input.errorMessage ?? null,
        finishedAt: input.finishedAt ?? null,
      },
    });
    return toWorkflowRun(updated);
  }

  async findLatestWorkflowRunByLead(
    leadId: string
  ): Promise<WorkflowRunRecord | null> {
    const row = await this.prisma.workflowRun.findFirst({
      where: { relatedLeadId: leadId },
      orderBy: { startedAt: "desc" },
    });
    return row ? toWorkflowRun(row) : null;
  }

  async findLatestWorkflowRunByAlert(
    alertId: string
  ): Promise<WorkflowRunRecord | null> {
    const row = await this.prisma.workflowRun.findFirst({
      where: { relatedAlertId: alertId },
      orderBy: { startedAt: "desc" },
    });
    return row ? toWorkflowRun(row) : null;
  }

  async listWorkflowRuns(limit = 50): Promise<WorkflowRunRecord[]> {
    const rows = await this.prisma.workflowRun.findMany({
      orderBy: { startedAt: "desc" },
      take: limit,
    });
    return rows.map(toWorkflowRun);
  }

  async createDetectionRecord(input: {
    imageName: string;
    imagePath: string | null;
    detections: DetectionBox[];
    personCount: number;
    helmetCount: number;
    modelMode: ModelMode;
  }): Promise<DetectionRecordEntity> {
    const created = await this.prisma.detectionRecord.create({
      data: {
        imageName: input.imageName,
        imagePath: input.imagePath,
        detections: input.detections as unknown as Prisma.InputJsonValue,
        personCount: input.personCount,
        helmetCount: input.helmetCount,
        modelMode: input.modelMode,
      },
    });
    return toDetection(created);
  }

  async listDetectionRecords(limit = 50) {
    const rows = await this.prisma.detectionRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        safetyAlerts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, status: true },
        },
      },
    });
    return rows.map((row) => ({
      ...toDetection(row),
      alertStatus: row.safetyAlerts[0]?.status ?? null,
      alertId: row.safetyAlerts[0]?.id ?? null,
    }));
  }

  async createSafetyAlert(input: {
    detectionRecordId: string;
    status?: AlertStatus;
    messageDraft: string;
  }): Promise<SafetyAlertRecord> {
    const created = await this.prisma.safetyAlert.create({
      data: {
        detectionRecordId: input.detectionRecordId,
        status: input.status ?? "pending_approval",
        messageDraft: input.messageDraft,
      },
      include: {
        detectionRecord: true,
        approvedBy: { select: publicUserSelect },
      },
    });
    return {
      ...created,
      status: created.status as AlertStatus,
      detectionRecord: toDetection(created.detectionRecord),
    };
  }

  async listSafetyAlerts(): Promise<SafetyAlertRecord[]> {
    const rows = await this.prisma.safetyAlert.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        detectionRecord: true,
        approvedBy: { select: publicUserSelect },
      },
    });
    return rows.map((row) => ({
      ...row,
      status: row.status as AlertStatus,
      detectionRecord: toDetection(row.detectionRecord),
    }));
  }

  async findSafetyAlertById(id: string): Promise<SafetyAlertRecord | null> {
    const row = await this.prisma.safetyAlert.findUnique({
      where: { id },
      include: {
        detectionRecord: true,
        approvedBy: { select: publicUserSelect },
      },
    });
    if (!row) return null;
    return {
      ...row,
      status: row.status as AlertStatus,
      detectionRecord: toDetection(row.detectionRecord),
    };
  }

  async getSafetyAlertDetail(id: string): Promise<SafetyAlertDetail | null> {
    const row = await this.prisma.safetyAlert.findUnique({
      where: { id },
      include: {
        detectionRecord: true,
        approvedBy: { select: publicUserSelect },
        workflowRuns: { orderBy: { startedAt: "desc" } },
      },
    });
    if (!row) return null;
    const auditRows = await this.prisma.auditLog.findMany({
      where: { entityType: "safety_alert", entityId: id },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: publicUserSelect } },
    });
    return {
      ...row,
      status: row.status as AlertStatus,
      detectionRecord: toDetection(row.detectionRecord),
      approvedBy: row.approvedBy,
      workflowRuns: row.workflowRuns.map(toWorkflowRun),
      auditLogs: auditRows.map(toAuditLog),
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
    const updated = await this.prisma.safetyAlert.update({
      where: { id },
      data: {
        status: input.status,
        approvedById: input.approvedById,
        approvedAt: input.approvedAt,
      },
      include: {
        detectionRecord: true,
        approvedBy: { select: publicUserSelect },
      },
    });
    return {
      ...updated,
      status: updated.status as AlertStatus,
      detectionRecord: toDetection(updated.detectionRecord),
    };
  }

  async createAuditLog(input: {
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    const created = await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        details: input.details as Prisma.InputJsonValue,
      },
      include: { actor: { select: publicUserSelect } },
    });
    return toAuditLog(created);
  }

  async listAuditLogsForEntity(
    entityType: string,
    entityId: string
  ): Promise<AuditLogRecord[]> {
    const rows = await this.prisma.auditLog.findMany({
      where: { entityType, entityId },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: publicUserSelect } },
    });
    return rows.map(toAuditLog);
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const [leads, tasks, alerts, emails] = await Promise.all([
      this.prisma.lead.findMany({
        select: { status: true, utmSource: true, utmCampaign: true },
      }),
      this.prisma.followUpTask.count({ where: { status: "open" } }),
      this.prisma.safetyAlert.findMany({ select: { status: true } }),
      this.prisma.emailDraft.findMany({ select: { status: true } }),
    ]);

    const sourceMap = new Map<string, number>();
    const campaignMap = new Map<string, number>();
    const statusMap = new Map<string, number>();

    let newLeads = 0;
    let qualifiedLeads = 0;

    for (const lead of leads) {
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
        totalLeads: leads.length,
        newLeads,
        qualifiedLeads,
        followUpDue: tasks,
        safetyAlerts: alerts.length,
        pendingSafetyAlerts: alerts.filter((a) => a.status === "pending_approval")
          .length,
        approvedEmails: emails.filter(
          (e) => e.status === "approved_simulated_sent"
        ).length,
        pendingEmails: emails.filter((e) => e.status === "pending_approval")
          .length,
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
