import { AppError, createLeadSchema } from "../domain/schemas";
import { scoreLead } from "../domain/scoring";
import {
  DetectionRecordEntity,
  EmailDraftRecord,
  FollowUpTaskRecord,
  LeadRecord,
  SafetyAlertRecord,
  VisionDetectResponse,
  WorkflowRunRecord,
  WorkflowStep,
} from "../domain/types";
import { AppRepository } from "../repositories/types";
import { AIProvider } from "./ai-provider.service";
import { EmailService } from "./email.service";
import { N8nWebhookService } from "./n8n.service";
import { VisionClient } from "./vision-client.service";

function makeStep(
  key: string,
  label: string,
  status: WorkflowStep["status"],
  detail: string
): WorkflowStep {
  return {
    key,
    label,
    status,
    timestamp: new Date().toISOString(),
    detail,
  };
}

export interface LeadWorkflowOutput {
  lead: LeadRecord;
  followUpTask: FollowUpTaskRecord;
  emailDraft: EmailDraftRecord;
  workflowRun: WorkflowRunRecord;
  aiNotice: string;
}

export interface DetectionWorkflowOutput {
  detectionRecord: DetectionRecordEntity;
  safetyAlert: SafetyAlertRecord | null;
  workflowRun: WorkflowRunRecord;
  imageWidth?: number;
  imageHeight?: number;
  notice: string;
}

export class WorkflowService {
  constructor(
    private readonly repo: AppRepository,
    private readonly aiProvider: AIProvider,
    private readonly emailService: EmailService,
    private readonly visionClient: VisionClient,
    private readonly n8nService: N8nWebhookService
  ) {}

  async runLeadCaptureWorkflow(rawInput: unknown): Promise<LeadWorkflowOutput> {
    const startedAt = new Date();
    const steps: WorkflowStep[] = [
      makeStep(
        "form_submitted",
        "Form submitted",
        "completed",
        "Landing page lead payload received by backend API."
      ),
    ];

    // Step 2: Validate email and fields with Zod
    const parsed = createLeadSchema.safeParse(rawInput);
    if (!parsed.success) {
      const errorMessage = parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      steps.push(
        makeStep("validate_email", "Validate email & inputs", "failed", errorMessage)
      );
      const failedRun = await this.repo.createWorkflowRun({
        type: "lead_capture",
        status: "failed",
        steps,
        errorMessage,
        startedAt,
        finishedAt: new Date(),
      });
      await this.repo.createAuditLog({
        actorId: null,
        action: "lead_validation_failed",
        entityType: "workflow_run",
        entityId: failedRun.id,
        details: { errorMessage, issues: parsed.error.issues },
      });
      throw new AppError(400, "VALIDATION_ERROR", "Lead validation failed.", {
        issues: parsed.error.issues,
        workflowRunId: failedRun.id,
      });
    }

    const input = parsed.data;
    const companyClean =
      input.company && input.company.trim().length > 0 ? input.company.trim() : null;
    const phoneClean =
      input.phone && input.phone.trim().length > 0 ? input.phone.trim() : null;

    steps.push(
      makeStep(
        "validate_email",
        "Validate email & inputs",
        "completed",
        `Validated email ${input.email.toLowerCase()} and consent flag.${
          companyClean ? "" : " Note: company was left empty (+0 score)."
        }`
      )
    );

    // Step 3: Check duplicate by email + company
    const duplicate = await this.repo.findDuplicateLead(input.email, companyClean);
    if (duplicate) {
      const msg = `Duplicate lead detected for ${input.email.toLowerCase()} and company "${
        companyClean ?? "(none)"
      }" (existing lead ${duplicate.id}).`;
      steps.push(
        makeStep("check_duplicate", "Check duplicate", "failed", msg)
      );
      const blockedRun = await this.repo.createWorkflowRun({
        type: "lead_capture",
        relatedLeadId: duplicate.id,
        status: "blocked",
        steps,
        errorMessage: msg,
        startedAt,
        finishedAt: new Date(),
      });
      await this.repo.createAuditLog({
        actorId: null,
        action: "lead_duplicate_blocked",
        entityType: "lead",
        entityId: duplicate.id,
        details: {
          email: input.email.toLowerCase(),
          company: companyClean,
          workflowRunId: blockedRun.id,
        },
      });
      throw new AppError(409, "DUPLICATE_LEAD", msg, {
        existingLeadId: duplicate.id,
        workflowRunId: blockedRun.id,
      });
    }

    steps.push(
      makeStep(
        "check_duplicate",
        "Check duplicate",
        "completed",
        "No matching lead found for email and company combination."
      )
    );

    // Step 4: Score lead
    const scoring = scoreLead({
      company: companyClean,
      serviceInterest: input.serviceInterest,
      message: input.message,
      phone: phoneClean,
      utmSource: input.utmSource,
    });

    steps.push(
      makeStep(
        "score_lead",
        "Score lead",
        "completed",
        `Assigned score ${scoring.score}/100 -> status '${scoring.status}'.`
      )
    );

    // Step 5: Save CRM record
    const lead = await this.repo.createLead({
      name: input.name,
      email: input.email,
      phone: phoneClean,
      company: companyClean,
      serviceInterest: input.serviceInterest,
      message: input.message,
      consent: input.consent,
      utmSource: input.utmSource?.trim() || null,
      utmMedium: input.utmMedium?.trim() || null,
      utmCampaign: input.utmCampaign?.trim() || null,
      utmContent: input.utmContent?.trim() || null,
      utmTerm: input.utmTerm?.trim() || null,
      score: scoring.score,
      scoreReasons: scoring.scoreReasons,
      status: scoring.status,
    });

    steps.push(
      makeStep(
        "save_crm_record",
        "Save CRM record",
        "completed",
        `Saved lead ${lead.id} with source '${lead.utmSource ?? "direct"}'.`
      )
    );

    // Step 6: Create follow-up task
    const dueAt = new Date(Date.now() + (scoring.score >= 70 ? 24 : 72) * 3600 * 1000);
    const task = await this.repo.createFollowUpTask({
      leadId: lead.id,
      title:
        scoring.score >= 70
          ? `High-priority review & follow-up: ${lead.name}`
          : `Review inquiry & approve draft: ${lead.name}`,
      dueAt,
      status: "open",
    });

    steps.push(
      makeStep(
        "create_follow_up_task",
        "Create follow-up task",
        "completed",
        `Created task "${task.title}" due ${dueAt.toISOString().slice(0, 10)}.`
      )
    );

    // Step 7: Prepare email draft (AIProvider mock)
    const generated = await this.aiProvider.generateWelcomeEmailDraft({
      leadName: lead.name,
      company: lead.company,
      serviceInterest: lead.serviceInterest,
      score: lead.score,
      scoreReasons: lead.scoreReasons,
      utmSource: lead.utmSource,
      utmCampaign: lead.utmCampaign,
    });

    const emailDraft = await this.repo.createEmailDraft({
      leadId: lead.id,
      subject: generated.subject,
      body: generated.body,
      status: "pending_approval",
    });

    steps.push(
      makeStep(
        "prepare_email_draft",
        "Prepare email draft",
        "completed",
        `Draft created by ${generated.providerLabel}. No email sent automatically.`
      )
    );

    // Step 8: Human approval gate (pause here)
    steps.push(
      makeStep(
        "human_approval",
        "Human approval",
        "waiting_human",
        "Waiting for an authenticated admin to approve or reject the email draft."
      )
    );

    const workflowRun = await this.repo.createWorkflowRun({
      type: "lead_capture",
      relatedLeadId: lead.id,
      status: "waiting_approval",
      steps,
      startedAt,
      finishedAt: null,
    });

    await this.repo.createAuditLog({
      actorId: null,
      action: "lead_created",
      entityType: "lead",
      entityId: lead.id,
      details: {
        score: lead.score,
        status: lead.status,
        utmSource: lead.utmSource,
        utmCampaign: lead.utmCampaign,
        companyMissing: !companyClean,
        emailDraftId: emailDraft.id,
        followUpTaskId: task.id,
        workflowRunId: workflowRun.id,
        aiProvider: generated.providerLabel,
      },
    });

    await this.n8nService.emit("lead.captured", {
      leadId: lead.id,
      score: lead.score,
      status: lead.status,
      utmSource: lead.utmSource,
      utmCampaign: lead.utmCampaign,
    });

    return {
      lead,
      followUpTask: task,
      emailDraft,
      workflowRun,
      aiNotice: generated.providerLabel,
    };
  }

  async approveEmailDraft(
    leadId: string,
    actorId: string,
    note?: string
  ): Promise<{ draft: EmailDraftRecord; simulationMessage: string }> {
    const lead = await this.repo.findLeadById(leadId);
    if (!lead) {
      throw new AppError(404, "NOT_FOUND", "Lead not found.");
    }
    const draft = await this.repo.findLatestEmailDraftByLead(leadId);
    if (!draft) {
      throw new AppError(404, "NOT_FOUND", "No email draft found for this lead.");
    }
    if (draft.status !== "pending_approval") {
      throw new AppError(
        409,
        "ALREADY_PROCESSED",
        `Email draft is already '${draft.status}'.`
      );
    }

    const sendResult = await this.emailService.sendApprovedDraft({
      to: lead.email,
      subject: draft.subject,
      body: draft.body,
      leadId: lead.id,
    });

    const updated = await this.repo.updateEmailDraft(draft.id, {
      status: "approved_simulated_sent",
      approvedById: actorId,
      approvedAt: new Date(),
      sentAt: sendResult.deliveredAt,
    });

    const run = await this.repo.findLatestWorkflowRunByLead(lead.id);
    if (run) {
      const nextSteps = run.steps.map((s) =>
        s.key === "human_approval"
          ? makeStep(
              "human_approval",
              "Human approval",
              "completed",
              `Approved by admin ${actorId}.${note ? ` Note: ${note}` : ""}`
            )
          : s
      );
      nextSteps.push(
        makeStep("simulate_send", "Send or simulate send", "completed", sendResult.message),
        makeStep("audit_log", "Audit log recorded", "completed", "Approval and simulated send logged.")
      );
      await this.repo.updateWorkflowRun(run.id, {
        status: "completed",
        steps: nextSteps,
        finishedAt: new Date(),
      });
    }

    await this.repo.createAuditLog({
      actorId,
      action: "email_draft_approved_simulated_sent",
      entityType: "lead",
      entityId: lead.id,
      details: {
        emailDraftId: draft.id,
        emailMode: sendResult.mode,
        simulated: sendResult.simulated,
        note: note ?? null,
      },
    });

    return { draft: updated, simulationMessage: sendResult.message };
  }

  async rejectEmailDraft(
    leadId: string,
    actorId: string,
    note?: string
  ): Promise<EmailDraftRecord> {
    const lead = await this.repo.findLeadById(leadId);
    if (!lead) {
      throw new AppError(404, "NOT_FOUND", "Lead not found.");
    }
    const draft = await this.repo.findLatestEmailDraftByLead(leadId);
    if (!draft) {
      throw new AppError(404, "NOT_FOUND", "No email draft found for this lead.");
    }
    if (draft.status !== "pending_approval") {
      throw new AppError(
        409,
        "ALREADY_PROCESSED",
        `Email draft is already '${draft.status}'.`
      );
    }

    const updated = await this.repo.updateEmailDraft(draft.id, {
      status: "rejected",
      approvedById: actorId,
      approvedAt: new Date(),
      sentAt: null,
    });

    const run = await this.repo.findLatestWorkflowRunByLead(lead.id);
    if (run) {
      const nextSteps = run.steps.map((s) =>
        s.key === "human_approval"
          ? makeStep(
              "human_approval",
              "Human approval",
              "failed",
              `Draft rejected by admin ${actorId}.${note ? ` Reason: ${note}` : ""}`
            )
          : s
      );
      nextSteps.push(
        makeStep("simulate_send", "Send or simulate send", "skipped", "Skipped because draft was rejected."),
        makeStep("audit_log", "Audit log recorded", "completed", "Rejection logged.")
      );
      await this.repo.updateWorkflowRun(run.id, {
        status: "completed",
        steps: nextSteps,
        finishedAt: new Date(),
      });
    }

    await this.repo.createAuditLog({
      actorId,
      action: "email_draft_rejected",
      entityType: "lead",
      entityId: lead.id,
      details: { emailDraftId: draft.id, note: note ?? null },
    });

    return updated;
  }

  async runSafetyDetectionWorkflow(
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string,
    actorId: string
  ): Promise<DetectionWorkflowOutput> {
    const startedAt = new Date();
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "uploaded_image.png";
    const steps: WorkflowStep[] = [
      makeStep(
        "image_uploaded",
        "Image uploaded",
        "completed",
        `Received ${safeName} (${Math.round(fileBuffer.length / 1024)} KB, ${mimeType}). Photo bytes are processed transiently and not saved to repo.`
      ),
    ];

    // Step 2: Call Python FastAPI YOLO detection service
    let result: VisionDetectResponse;
    try {
      result = await this.visionClient.detectImage(fileBuffer, safeName, mimeType);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Python YOLO detection service failed.";
      steps.push(
        makeStep("yolo_detection", "YOLO detection", "failed", errorMessage)
      );
      const failedRun = await this.repo.createWorkflowRun({
        type: "safety_detection",
        status: "failed",
        steps,
        errorMessage,
        startedAt,
        finishedAt: new Date(),
      });
      await this.repo.createAuditLog({
        actorId,
        action: "detection_service_failed",
        entityType: "workflow_run",
        entityId: failedRun.id,
        details: { imageName: safeName, errorMessage },
      });
      throw new AppError(
        503,
        "VISION_SERVICE_ERROR",
        `Detection service unavailable: ${errorMessage}`,
        { workflowRunId: failedRun.id }
      );
    }

    const modeLabel =
      result.modelMode === "demo_mock"
        ? "DEMO MOCK mode (model file missing — UI testing result only)"
        : "Real YOLO model inference";

    steps.push(
      makeStep(
        "yolo_detection",
        "YOLO detection",
        "completed",
        `${modeLabel}. Detected ${result.personCount} person(s), ${result.helmetCount} helmet(s).`
      )
    );

    const detectionRecord = await this.repo.createDetectionRecord({
      imageName: safeName,
      imagePath: null, // Intentionally do not store private photos in repository
      detections: result.detections,
      personCount: result.personCount,
      helmetCount: result.helmetCount,
      modelMode: result.modelMode,
    });

    // Step 3: Helmet check (simplified count comparison heuristic)
    const missingHelmet = result.personCount > 0 && result.helmetCount < result.personCount;

    if (!missingHelmet) {
      steps.push(
        makeStep(
          "helmet_check",
          "Helmet check",
          "completed",
          result.personCount === 0
            ? "No persons detected; no safety alert created."
            : "Detected helmet count matches or exceeds person count (demo count heuristic)."
        ),
        makeStep(
          "alert_created",
          "Alert created",
          "skipped",
          "No alert needed based on current detection counts."
        ),
        makeStep(
          "audit_log",
          "Audit log recorded",
          "completed",
          "Detection record saved and audited."
        )
      );

      const workflowRun = await this.repo.createWorkflowRun({
        type: "safety_detection",
        status: "completed",
        steps,
        startedAt,
        finishedAt: new Date(),
      });

      await this.repo.createAuditLog({
        actorId,
        action: "detection_recorded",
        entityType: "detection_record",
        entityId: detectionRecord.id,
        details: {
          imageName: safeName,
          personCount: result.personCount,
          helmetCount: result.helmetCount,
          modelMode: result.modelMode,
          alertCreated: false,
          workflowRunId: workflowRun.id,
        },
      });

      return {
        detectionRecord,
        safetyAlert: null,
        workflowRun,
        imageWidth: result.imageWidth,
        imageHeight: result.imageHeight,
        notice: result.notice ?? modeLabel,
      };
    }

    steps.push(
      makeStep(
        "helmet_check",
        "Helmet check",
        "completed",
        `Potential missing helmet flagged: ${result.personCount} person(s) vs ${result.helmetCount} helmet(s).`
      )
    );

    // Step 4 & 5: Draft safety message and create alert
    const draft = await this.aiProvider.generateSafetyAlertDraft({
      imageName: safeName,
      personCount: result.personCount,
      helmetCount: result.helmetCount,
      modelMode: result.modelMode,
      detections: result.detections,
    });

    const safetyAlert = await this.repo.createSafetyAlert({
      detectionRecordId: detectionRecord.id,
      status: "pending_approval",
      messageDraft: draft.message,
    });

    steps.push(
      makeStep(
        "alert_created",
        "Alert created",
        "completed",
        `Safety alert ${safetyAlert.id} created (status: pending_approval).`
      ),
      makeStep(
        "message_draft_prepared",
        "Message draft prepared",
        "completed",
        `Draft created by ${draft.providerLabel}.`
      ),
      makeStep(
        "human_approval",
        "Human approval",
        "waiting_human",
        "Waiting for an admin to visually verify and approve or reject this alert."
      )
    );

    const workflowRun = await this.repo.createWorkflowRun({
      type: "safety_detection",
      relatedAlertId: safetyAlert.id,
      status: "waiting_approval",
      steps,
      startedAt,
      finishedAt: null,
    });

    await this.repo.createAuditLog({
      actorId,
      action: "safety_alert_created",
      entityType: "safety_alert",
      entityId: safetyAlert.id,
      details: {
        detectionRecordId: detectionRecord.id,
        imageName: safeName,
        personCount: result.personCount,
        helmetCount: result.helmetCount,
        modelMode: result.modelMode,
        workflowRunId: workflowRun.id,
      },
    });

    await this.n8nService.emit("safety.alert_created", {
      alertId: safetyAlert.id,
      imageName: safeName,
      personCount: result.personCount,
      helmetCount: result.helmetCount,
      modelMode: result.modelMode,
    });

    return {
      detectionRecord,
      safetyAlert,
      workflowRun,
      imageWidth: result.imageWidth,
      imageHeight: result.imageHeight,
      notice: result.notice ?? modeLabel,
    };
  }

  async resolveSafetyAlert(
    alertId: string,
    decision: "approved" | "rejected",
    actorId: string,
    note?: string
  ): Promise<SafetyAlertRecord> {
    const existing = await this.repo.findSafetyAlertById(alertId);
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "Safety alert not found.");
    }
    if (existing.status !== "pending_approval") {
      throw new AppError(
        409,
        "ALREADY_PROCESSED",
        `Safety alert is already '${existing.status}'.`
      );
    }

    const updated = await this.repo.updateSafetyAlert(alertId, {
      status: decision,
      approvedById: actorId,
      approvedAt: new Date(),
    });

    const run = await this.repo.findLatestWorkflowRunByAlert(alertId);
    if (run) {
      const nextSteps = run.steps.map((s) =>
        s.key === "human_approval"
          ? makeStep(
              "human_approval",
              "Human approval",
              decision === "approved" ? "completed" : "failed",
              `Alert ${decision} by admin ${actorId}.${note ? ` Note: ${note}` : ""}`
            )
          : s
      );
      nextSteps.push(
        makeStep(
          "audit_log",
          "Audit log recorded",
          "completed",
          `Decision '${decision}' recorded in audit log.`
        )
      );
      await this.repo.updateWorkflowRun(run.id, {
        status: "completed",
        steps: nextSteps,
        finishedAt: new Date(),
      });
    }

    await this.repo.createAuditLog({
      actorId,
      action: decision === "approved" ? "safety_alert_approved" : "safety_alert_rejected",
      entityType: "safety_alert",
      entityId: alertId,
      details: {
        decision,
        note: note ?? null,
        modelMode: existing.detectionRecord?.modelMode ?? "unknown",
      },
    });

    return updated;
  }
}
