import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import path from "path";
import { scoreLead } from "../src/domain/scoring";
import { MockAIProvider } from "../src/services/ai-provider.service";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "..", ".env") });

const prisma = new PrismaClient();
const aiProvider = new MockAIProvider();

interface SeedLeadSpec {
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  serviceInterest: string;
  message: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  overrideStatus?: string;
  autoApproveEmail?: boolean;
  noteBody?: string;
}

const DEMO_LEADS: SeedLeadSpec[] = [
  {
    name: "Asha Gurung (Demo)",
    email: "asha.demo@example.test",
    phone: "+1-555-0101",
    company: "Northwind Fabrication Demo",
    serviceInterest: "AI workflow",
    message:
      "[DEMO DATA] We want to evaluate how an intake form scores campaign inquiries, prepares draft replies, and holds every message for supervisor review.",
    utmSource: "linkedin",
    utmMedium: "organic",
    utmCampaign: "ai_workflow_demo",
    utmContent: "carousel_intro",
    utmTerm: "workflow_automation",
    noteBody: "Demo note: sample high-score LinkedIn inquiry awaiting simulated email approval.",
  },
  {
    name: "David Patel (Demo)",
    email: "david.demo@example.test",
    phone: "+1-555-0102",
    company: "Summit Site Ops Demo",
    serviceInterest: "computer vision",
    message:
      "[DEMO DATA] Interested in testing a basic helmet check prototype on warehouse images with a human review queue before sending any notifications.",
    utmSource: "google",
    utmMedium: "cpc",
    utmCampaign: "safety_cv_sandbox",
    utmContent: "search_ad_a",
    utmTerm: "helmet_detection_demo",
    autoApproveEmail: true,
    noteBody: "Demo note: sample approved email draft shown in simulated-sent state.",
  },
  {
    name: "Maya Chen (Demo)",
    email: "maya.demo@example.test",
    phone: null,
    company: "Civic Logistics Demo",
    serviceInterest: "GTM automation",
    message: "[DEMO DATA] Curious about UTM attribution tracking in a small CRM dashboard.",
    utmSource: "facebook",
    utmMedium: "paid_social",
    utmCampaign: "gtm_attribution_demo",
    utmContent: "video_clip",
    utmTerm: "crm_lead_scoring",
  },
  {
    name: "Rohan Thapa (Demo)",
    email: "rohan.demo@example.test",
    phone: null,
    company: null,
    serviceInterest: "General inquiry",
    message: "[DEMO DATA] Just exploring how the demo form handles low-score leads.",
    utmSource: "facebook",
    utmMedium: "organic",
    utmCampaign: "learning_series_demo",
    utmContent: "post_link",
    utmTerm: "student_demo",
  },
  {
    name: "Elena Novak (Demo)",
    email: "elena.demo@example.test",
    phone: "+1-555-0105",
    company: "Redwood Build Demo",
    serviceInterest: "computer vision",
    message:
      "[DEMO DATA] Reviewing how a FastAPI detection endpoint connects with Express and saves audit logs when a mock model is active.",
    utmSource: "linkedin",
    utmMedium: "paid_social",
    utmCampaign: "ai_workflow_demo",
    utmContent: "case_walkthrough",
    utmTerm: "yolo_fastapi_demo",
    overrideStatus: "contacted",
    autoApproveEmail: true,
  },
];

async function main() {
  const adminName = process.env.ADMIN_NAME || "Demo Admin";
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@demo.local").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || adminPassword.length < 8) {
    throw new Error(
      "ADMIN_PASSWORD environment variable must be set (minimum 8 characters) before running seed."
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, passwordHash, role: "admin" },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: "admin",
    },
  });

  console.log(`[seed] Admin user ready: ${admin.email}`);

  for (const spec of DEMO_LEADS) {
    const existing = await prisma.lead.findFirst({
      where: { email: spec.email.toLowerCase() },
    });
    if (existing) {
      console.log(`[seed] Lead already exists, skipping: ${spec.email}`);
      continue;
    }

    const scoring = scoreLead({
      company: spec.company,
      serviceInterest: spec.serviceInterest,
      message: spec.message,
      phone: spec.phone,
      utmSource: spec.utmSource,
    });

    const lead = await prisma.lead.create({
      data: {
        name: spec.name,
        email: spec.email.toLowerCase(),
        phone: spec.phone,
        company: spec.company,
        serviceInterest: spec.serviceInterest,
        message: spec.message,
        consent: true,
        utmSource: spec.utmSource,
        utmMedium: spec.utmMedium,
        utmCampaign: spec.utmCampaign,
        utmContent: spec.utmContent,
        utmTerm: spec.utmTerm,
        score: scoring.score,
        scoreReasons: scoring.scoreReasons,
        status: spec.overrideStatus ?? scoring.status,
      },
    });

    const dueAt = new Date(
      Date.now() + (scoring.score >= 70 ? 24 : 72) * 3600 * 1000
    );
    await prisma.followUpTask.create({
      data: {
        leadId: lead.id,
        title: `[DEMO] Follow up with ${lead.name}`,
        dueAt,
        status: spec.autoApproveEmail ? "completed" : "open",
      },
    });

    const draft = await aiProvider.generateWelcomeEmailDraft({
      leadName: lead.name,
      company: lead.company,
      serviceInterest: lead.serviceInterest,
      score: lead.score,
      scoreReasons: lead.scoreReasons,
      utmSource: lead.utmSource,
      utmCampaign: lead.utmCampaign,
    });

    const emailDraft = await prisma.emailDraft.create({
      data: {
        leadId: lead.id,
        subject: draft.subject,
        body: draft.body,
        status: spec.autoApproveEmail
          ? "approved_simulated_sent"
          : "pending_approval",
        approvedById: spec.autoApproveEmail ? admin.id : null,
        approvedAt: spec.autoApproveEmail ? new Date() : null,
        sentAt: spec.autoApproveEmail ? new Date() : null,
      },
    });

    if (spec.noteBody) {
      await prisma.note.create({
        data: {
          leadId: lead.id,
          authorId: admin.id,
          body: spec.noteBody,
        },
      });
    }

    const nowIso = new Date().toISOString();
    const steps = [
      { key: "form_submitted", label: "Form submitted", status: "completed", timestamp: nowIso, detail: "Seeded demo lead payload." },
      { key: "validate_email", label: "Validate email & inputs", status: "completed", timestamp: nowIso, detail: `Validated ${lead.email}.` },
      { key: "check_duplicate", label: "Check duplicate", status: "completed", timestamp: nowIso, detail: "No duplicate found." },
      { key: "score_lead", label: "Score lead", status: "completed", timestamp: nowIso, detail: `Score ${lead.score}/100 -> ${scoring.status}.` },
      { key: "save_crm_record", label: "Save CRM record", status: "completed", timestamp: nowIso, detail: `Saved demo lead ${lead.id}.` },
      { key: "create_follow_up_task", label: "Create follow-up task", status: "completed", timestamp: nowIso, detail: "Follow-up task created." },
      { key: "prepare_email_draft", label: "Prepare email draft", status: "completed", timestamp: nowIso, detail: "Draft created by MockAIProvider (demo mode)." },
      {
        key: "human_approval",
        label: "Human approval",
        status: spec.autoApproveEmail ? "completed" : "waiting_human",
        timestamp: nowIso,
        detail: spec.autoApproveEmail
          ? "Approved during local demo seed."
          : "Waiting for admin review.",
      },
    ];

    if (spec.autoApproveEmail) {
      steps.push(
        { key: "simulate_send", label: "Send or simulate send", status: "completed", timestamp: nowIso, detail: "Simulated send only — no email transmitted." },
        { key: "audit_log", label: "Audit log recorded", status: "completed", timestamp: nowIso, detail: "Seeded demo approval recorded." }
      );
    }

    await prisma.workflowRun.create({
      data: {
        type: "lead_capture",
        relatedLeadId: lead.id,
        status: spec.autoApproveEmail ? "completed" : "waiting_approval",
        steps,
        startedAt: new Date(),
        finishedAt: spec.autoApproveEmail ? new Date() : null,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: spec.autoApproveEmail ? admin.id : null,
        action: spec.autoApproveEmail ? "demo_lead_seeded_approved" : "demo_lead_seeded",
        entityType: "lead",
        entityId: lead.id,
        details: {
          demoData: true,
          emailDraftId: emailDraft.id,
          score: lead.score,
          utmSource: lead.utmSource,
        },
      },
    });
  }

  // Seed one clearly labelled DEMO safety detection & alert (no private photo stored)
  const existingDet = await prisma.detectionRecord.findFirst({
    where: { imageName: "demo_sample_site_frame.png" },
  });

  if (!existingDet) {
    const sampleDetections = [
      { className: "person", confidence: 0.91, xMin: 80, yMin: 60, xMax: 240, yMax: 420 },
      { className: "person", confidence: 0.87, xMin: 310, yMin: 75, xMax: 450, yMax: 415 },
      { className: "helmet", confidence: 0.84, xMin: 120, yMin: 62, xMax: 205, yMax: 128 },
    ];

    const det = await prisma.detectionRecord.create({
      data: {
        imageName: "demo_sample_site_frame.png",
        imagePath: null,
        detections: sampleDetections,
        personCount: 2,
        helmetCount: 1,
        modelMode: "demo_mock",
      },
    });

    const draft = await aiProvider.generateSafetyAlertDraft({
      imageName: det.imageName,
      personCount: det.personCount,
      helmetCount: det.helmetCount,
      modelMode: "demo_mock",
      detections: sampleDetections,
    });

    const alert = await prisma.safetyAlert.create({
      data: {
        detectionRecordId: det.id,
        status: "pending_approval",
        messageDraft: `[SEEDED DEMO DATA] ${draft.message}`,
      },
    });

    const ts = new Date().toISOString();
    await prisma.workflowRun.create({
      data: {
        type: "safety_detection",
        relatedAlertId: alert.id,
        status: "waiting_approval",
        steps: [
          { key: "image_uploaded", label: "Image uploaded", status: "completed", timestamp: ts, detail: "Seeded sample record (no private image stored)." },
          { key: "yolo_detection", label: "YOLO detection", status: "completed", timestamp: ts, detail: "DEMO MOCK sample: 2 person(s), 1 helmet." },
          { key: "helmet_check", label: "Helmet check", status: "completed", timestamp: ts, detail: "Count gap flagged (2 persons vs 1 helmet)." },
          { key: "alert_created", label: "Alert created", status: "completed", timestamp: ts, detail: `Created seeded demo alert ${alert.id}.` },
          { key: "message_draft_prepared", label: "Message draft prepared", status: "completed", timestamp: ts, detail: "Draft prepared by MockAIProvider (demo mode)." },
          { key: "human_approval", label: "Human approval", status: "waiting_human", timestamp: ts, detail: "Waiting for admin review." },
        ],
        startedAt: new Date(),
        finishedAt: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: null,
        action: "demo_safety_alert_seeded",
        entityType: "safety_alert",
        entityId: alert.id,
        details: { demoData: true, modelMode: "demo_mock" },
      },
    });

    console.log(`[seed] Demo safety alert created: ${alert.id}`);
  } else {
    console.log("[seed] Demo safety alert already exists, skipping.");
  }

  console.log("[seed] Finished safely.");
}

main()
  .catch((err) => {
    console.error("[seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
