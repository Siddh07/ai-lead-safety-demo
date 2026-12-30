import bcrypt from "bcryptjs";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import { InMemoryRepository } from "../src/repositories/in-memory.repository";
import { createAIProvider } from "../src/services/ai-provider.service";
import { EmailService } from "../src/services/email.service";
import { N8nWebhookService } from "../src/services/n8n.service";

const TEST_ADMIN_EMAIL = "admin@demo.test";
const TEST_ADMIN_PASSWORD = "LocalTestPassword123!";

describe("AI Lead Workflow Demo API", () => {
  let repo: InMemoryRepository;
  let app: ReturnType<typeof createApp>;
  let authToken: string;

  beforeEach(async () => {
    repo = new InMemoryRepository();
    const env = loadEnv({
      NODE_ENV: "test",
      JWT_SECRET: "test_secret_key_for_vitest_only_32chars",
      DEMO_MODE: "true",
      EMAIL_MODE: "simulate",
      AI_PROVIDER: "mock",
      CORS_ORIGIN: "http://localhost:5173",
    });

    const passwordHash = await bcrypt.hash(TEST_ADMIN_PASSWORD, 4);
    await repo.createUser({
      name: "Test Admin",
      email: TEST_ADMIN_EMAIL,
      passwordHash,
      role: "admin",
    });

    const { provider, notice } = createAIProvider("mock");
    app = createApp({
      env,
      repo,
      aiProvider: provider,
      aiNotice: notice,
      emailService: new EmailService(env.EMAIL_MODE),
      n8nService: new N8nWebhookService(""),
    });

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD });

    expect(loginRes.status).toBe(200);
    authToken = loginRes.body.token;
  });

  it("exposes health status without leaking secrets", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.demoMode).toBe(true);
    expect(res.body.emailMode).toBe("simulate");
    expect(res.body.services.database.status).toBe("ok");
    expect(JSON.stringify(res.body)).not.toContain("test_secret_key");
  });

  it("protects dashboard APIs with JWT authentication", async () => {
    const unauth = await request(app).get("/api/leads");
    expect(unauth.status).toBe(401);

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${authToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(TEST_ADMIN_EMAIL);
    expect(meRes.body.user.passwordHash).toBeUndefined();
  });

  it("creates a lead with scoring, UTM tracking, follow-up task, email draft, workflow run, and audit log", async () => {
    const res = await request(app)
      .post("/api/leads")
      .send({
        name: "Sita Sharma",
        email: "sita@demo.example",
        phone: "+1-555-0144",
        company: "Himalaya Automation Demo",
        serviceInterest: "AI workflow",
        message:
          "We would like to run a local learning demo showing campaign attribution, scoring, and human approval before email sending.",
        consent: true,
        utmSource: "linkedin",
        utmMedium: "organic",
        utmCampaign: "ai_workflow_demo",
        utmContent: "post_a",
        utmTerm: "demo",
      });

    expect(res.status).toBe(201);
    expect(res.body.lead.score).toBe(100);
    expect(res.body.lead.status).toBe("qualified");
    expect(res.body.lead.utmSource).toBe("linkedin");
    expect(res.body.followUpTask.status).toBe("open");
    expect(res.body.emailDraft.status).toBe("pending_approval");
    expect(res.body.workflowRun.status).toBe("waiting_approval");

    const detail = await request(app)
      .get(`/api/leads/${res.body.lead.id}`)
      .set("Authorization", `Bearer ${authToken}`);

    expect(detail.status).toBe(200);
    expect(detail.body.lead.emailDrafts[0].body).toContain("DEMO MODE");
    expect(detail.body.lead.auditLogs.length).toBeGreaterThanOrEqual(1);
    expect(detail.body.lead.workflowRuns[0].steps.length).toBe(8);
  });

  it("rejects invalid lead payload and records a failed workflow run", async () => {
    const res = await request(app).post("/api/leads").send({
      name: "Bad Lead",
      email: "not-an-email",
      serviceInterest: "AI workflow",
      message: "Too short",
      consent: false,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");

    const runs = await request(app)
      .get("/api/workflow-runs")
      .set("Authorization", `Bearer ${authToken}`);
    expect(runs.body.workflowRuns[0].status).toBe("failed");
  });

  it("blocks duplicate lead by email and company, and logs blocked run", async () => {
    const payload = {
      name: "Arjun Rai",
      email: "arjun@demo.example",
      company: "Peak Systems Demo",
      serviceInterest: "GTM automation",
      message: "Interested in checking duplicate detection behavior for this demo project.",
      consent: true,
      utmSource: "google",
    };

    const first = await request(app).post("/api/leads").send(payload);
    expect(first.status).toBe(201);

    const duplicate = await request(app).post("/api/leads").send({
      ...payload,
      email: "ARJUN@DEMO.EXAMPLE",
      company: "peak systems demo",
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_LEAD");

    const differentCompany = await request(app).post("/api/leads").send({
      ...payload,
      company: "Another Org Demo",
    });
    expect(differentCompany.status).toBe(201);
  });

  it("computes dashboard summary and supports email draft approval, rejection, status update, and notes", async () => {
    const leadA = await request(app).post("/api/leads").send({
      name: "Lead Alpha",
      email: "alpha@demo.example",
      company: "Alpha Co",
      serviceInterest: "AI workflow",
      message: "Testing dashboard summary aggregation and email draft approval flow in demo mode.",
      phone: "+1-555-0100",
      consent: true,
      utmSource: "linkedin",
      utmCampaign: "camp_a",
    });

    const leadB = await request(app).post("/api/leads").send({
      name: "Lead Beta",
      email: "beta@demo.example",
      company: "",
      serviceInterest: "General inquiry",
      message: "Short message for beta lead.",
      consent: true,
      utmSource: "facebook",
      utmCampaign: "camp_b",
    });

    const approveRes = await request(app)
      .post(`/api/leads/${leadA.body.lead.id}/email-draft/approve`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ note: "Approved in test" });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.emailDraft.status).toBe("approved_simulated_sent");
    expect(approveRes.body.emailMode).toBe("simulate");

    const doubleApprove = await request(app)
      .post(`/api/leads/${leadA.body.lead.id}/email-draft/approve`)
      .set("Authorization", `Bearer ${authToken}`);
    expect(doubleApprove.status).toBe(409);

    const rejectRes = await request(app)
      .post(`/api/leads/${leadB.body.lead.id}/email-draft/reject`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ note: "Needs manual rewrite" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.emailDraft.status).toBe("rejected");

    const statusRes = await request(app)
      .patch(`/api/leads/${leadA.body.lead.id}/status`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ status: "contacted" });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.lead.status).toBe("contacted");

    const noteRes = await request(app)
      .post(`/api/leads/${leadA.body.lead.id}/notes`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ body: "Called in demo walkthrough." });
    expect(noteRes.status).toBe(201);

    const summary = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${authToken}`);
    expect(summary.status).toBe(200);
    expect(summary.body.totals.totalLeads).toBe(2);
    expect(summary.body.totals.newLeads).toBe(1);
    expect(summary.body.totals.pendingEmails).toBe(0);
    expect(summary.body.totals.approvedEmails).toBe(1);
    expect(summary.body.leadsBySource).toHaveLength(2);
  });
});
