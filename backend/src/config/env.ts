import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "..", ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  BACKEND_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().optional().default(""),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters")
    .default("local_dev_only_change_this_secret_32chars"),
  JWT_EXPIRES_IN: z.string().default("8h"),
  ADMIN_NAME: z.string().default("Demo Admin"),
  ADMIN_EMAIL: z.string().email().default("admin@demo.local"),
  ADMIN_PASSWORD: z.string().optional().default(""),
  DEMO_MODE: z
    .string()
    .default("true")
    .transform((v) => v.toLowerCase() !== "false"),
  EMAIL_MODE: z.enum(["simulate", "disabled"]).default("simulate"),
  AI_PROVIDER: z.enum(["mock", "external"]).default("mock"),
  AI_API_KEY: z.string().optional().default(""),
  N8N_WEBHOOK_URL: z.string().optional().default(""),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(25).default(5),
  VISION_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  VISION_SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(overrides?: Partial<Record<string, string>>): AppEnv {
  const parsed = envSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
