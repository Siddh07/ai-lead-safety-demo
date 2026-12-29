import { PrismaClient } from "@prisma/client";
import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { PrismaRepository } from "./repositories/prisma.repository";
import { createAIProvider } from "./services/ai-provider.service";
import { EmailService } from "./services/email.service";
import { N8nWebhookService } from "./services/n8n.service";
import { HttpVisionClient } from "./services/vision-client.service";

async function main() {
  const env = loadEnv();
  if (!env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and configure PostgreSQL."
    );
  }

  const prisma = new PrismaClient();
  const repo = new PrismaRepository(prisma);
  const { provider: aiProvider, notice: aiNotice } = createAIProvider(
    env.AI_PROVIDER,
    env.AI_API_KEY
  );
  const emailService = new EmailService(env.EMAIL_MODE);
  const visionClient = new HttpVisionClient(
    env.VISION_SERVICE_URL,
    env.VISION_SERVICE_TIMEOUT_MS
  );
  const n8nService = new N8nWebhookService(env.N8N_WEBHOOK_URL);

  const app = createApp({
    env,
    repo,
    aiProvider,
    aiNotice,
    emailService,
    visionClient,
    n8nService,
  });

  const server = app.listen(env.BACKEND_PORT, () => {
    console.log(
      `[backend] AI Lead & Safety Workflow Demo listening on http://localhost:${env.BACKEND_PORT}`
    );
    console.log(
      `[backend] DEMO_MODE=${env.DEMO_MODE} | EMAIL_MODE=${env.EMAIL_MODE} | AI_PROVIDER=${aiProvider.mode}`
    );
    console.log(`[backend] VISION_SERVICE_URL=${env.VISION_SERVICE_URL}`);
  });

  const shutdown = async () => {
    console.log("[backend] Shutting down...");
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[backend] Failed to start:", err);
  process.exit(1);
});
