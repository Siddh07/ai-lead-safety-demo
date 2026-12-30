import bcrypt from "bcryptjs";
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import jwt, { SignOptions } from "jsonwebtoken";
import { AppEnv } from "./config/env";
import {
  AppError,
  approvalActionSchema,
  createNoteSchema,
  leadQuerySchema,
  loginSchema,
  updateLeadStatusSchema,
} from "./domain/schemas";
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from "./middleware/auth.middleware";
import { createErrorMiddleware } from "./middleware/error.middleware";
import { AppRepository } from "./repositories/types";
import { AIProvider } from "./services/ai-provider.service";
import { EmailService } from "./services/email.service";
import { N8nWebhookService } from "./services/n8n.service";
import { WorkflowService } from "./services/workflow.service";

export interface AppDependencies {
  env: AppEnv;
  repo: AppRepository;
  aiProvider: AIProvider;
  aiNotice: string;
  emailService: EmailService;
  n8nService: N8nWebhookService;
}

function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req as AuthenticatedRequest, res).catch(next);
  };
}

export function createApp(deps: AppDependencies) {
  const { env, repo, aiProvider, aiNotice, emailService, n8nService } = deps;

  const app = express();
  const workflowService = new WorkflowService(
    repo,
    aiProvider,
    emailService,
    n8nService
  );
  const requireAuth = createAuthMiddleware(env.JWT_SECRET);

  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
          return callback(null, true);
        }
        return callback(new AppError(403, "CORS_DENIED", "Origin not allowed."));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));

  // Public health endpoint (never leaks secrets)
  app.get(
    "/api/health",
    asyncHandler(async (_req, res) => {
      const dbHealth = await repo.ping();

      const overallStatus = dbHealth.ok ? "ok" : "degraded";
      res.status(dbHealth.ok ? 200 : 503).json({
        status: overallStatus,
        service: "ai-lead-workflow-demo-backend",
        timestamp: new Date().toISOString(),
        demoMode: env.DEMO_MODE,
        emailMode: env.EMAIL_MODE,
        aiProvider: {
          mode: aiProvider.mode,
          name: aiProvider.providerName,
          demoMode: aiProvider.demoMode,
          notice: aiNotice,
        },
        n8nWebhookEnabled: n8nService.enabled,
        services: {
          backend: { status: "ok" },
          database: dbHealth.ok
            ? { status: "ok" }
            : { status: "error", message: dbHealth.error ?? "Database unreachable" },
        },
      });
    })
  );

  // Auth login
  app.post(
    "/api/auth/login",
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid login credentials payload.", {
          issues: parsed.error.issues,
        });
      }

      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
      }

      const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
      }

      const signOptions: SignOptions = {
        expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
      };
      const token = jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        env.JWT_SECRET,
        signOptions
      );

      await repo.createAuditLog({
        actorId: user.id,
        action: "admin_login",
        entityType: "user",
        entityId: user.id,
        details: { email: user.email },
      });

      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      });
    })
  );

  // Current authenticated user
  app.get(
    "/api/auth/me",
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await repo.findUserById(req.user!.id);
      if (!user) {
        throw new AppError(401, "UNAUTHORIZED", "User account no longer exists.");
      }
      res.json({ user });
    })
  );

  // Public lead submission from landing page
  app.post(
    "/api/leads",
    asyncHandler(async (req, res) => {
      const output = await workflowService.runLeadCaptureWorkflow(req.body);
      res.status(201).json({
        message:
          "Lead saved in demo CRM. A follow-up task and welcome email draft were created and are waiting for human approval (no email was sent).",
        lead: output.lead,
        followUpTask: output.followUpTask,
        emailDraft: {
          id: output.emailDraft.id,
          status: output.emailDraft.status,
          subject: output.emailDraft.subject,
        },
        workflowRun: {
          id: output.workflowRun.id,
          status: output.workflowRun.status,
        },
        demoMode: env.DEMO_MODE,
        aiNotice: output.aiNotice,
      });
    })
  );

  // Dashboard summary
  app.get(
    "/api/dashboard/summary",
    requireAuth,
    asyncHandler(async (_req, res) => {
      const summary = await repo.getDashboardSummary();
      res.json(summary);
    })
  );

  // Leads list with filters
  app.get(
    "/api/leads",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = leadQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid lead filter query.", {
          issues: parsed.error.issues,
        });
      }
      const leads = await repo.listLeads(parsed.data);
      res.json({ leads, total: leads.length });
    })
  );

  // Lead detail
  app.get(
    "/api/leads/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const detail = await repo.getLeadDetail(String(req.params.id));
      if (!detail) {
        throw new AppError(404, "NOT_FOUND", "Lead not found.");
      }
      res.json({ lead: detail });
    })
  );

  // Update lead status
  app.patch(
    "/api/leads/:id/status",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = updateLeadStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid status update payload.", {
          issues: parsed.error.issues,
        });
      }

      const id = String(req.params.id);
      const existing = await repo.findLeadById(id);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Lead not found.");
      }

      const updated = await repo.updateLeadStatus(id, parsed.data.status);
      await repo.createAuditLog({
        actorId: req.user!.id,
        action: "lead_status_changed",
        entityType: "lead",
        entityId: id,
        details: {
          previousStatus: existing.status,
          newStatus: parsed.data.status,
          reason: parsed.data.reason ?? null,
        },
      });

      res.json({ lead: updated });
    })
  );

  // Add note to lead
  app.post(
    "/api/leads/:id/notes",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = createNoteSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid note body.", {
          issues: parsed.error.issues,
        });
      }

      const id = String(req.params.id);
      const existing = await repo.findLeadById(id);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Lead not found.");
      }

      const note = await repo.createNote({
        leadId: id,
        authorId: req.user!.id,
        body: parsed.data.body,
      });

      await repo.createAuditLog({
        actorId: req.user!.id,
        action: "lead_note_added",
        entityType: "lead",
        entityId: id,
        details: { noteId: note.id },
      });

      res.status(201).json({ note });
    })
  );

  // Approve email draft (simulate send by default)
  app.post(
    "/api/leads/:id/email-draft/approve",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = approvalActionSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid approval payload.");
      }

      const result = await workflowService.approveEmailDraft(
        String(req.params.id),
        req.user!.id,
        parsed.data.note
      );
      res.json({
        emailDraft: result.draft,
        simulationMessage: result.simulationMessage,
        emailMode: env.EMAIL_MODE,
      });
    })
  );

  // Reject email draft
  app.post(
    "/api/leads/:id/email-draft/reject",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = approvalActionSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid rejection payload.");
      }

      const draft = await workflowService.rejectEmailDraft(
        String(req.params.id),
        req.user!.id,
        parsed.data.note
      );
      res.json({ emailDraft: draft });
    })
  );

  // Workflow runs
  app.get(
    "/api/workflow-runs",
    requireAuth,
    asyncHandler(async (req, res) => {
      const limit = Math.min(Number(req.query.limit) || 50, 200);
      const runs = await repo.listWorkflowRuns(limit);
      res.json({ workflowRuns: runs });
    })
  );

  app.use("/api", (_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "API endpoint not found."));
  });

  app.use(createErrorMiddleware(env.NODE_ENV));

  return app;
}
