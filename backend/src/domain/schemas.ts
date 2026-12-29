import { z } from "zod";

export const LEAD_STATUS_VALUES = [
  "new",
  "qualified",
  "contacted",
  "follow_up",
  "converted",
  "rejected",
] as const;

export const SERVICE_INTEREST_OPTIONS = [
  "AI workflow",
  "computer vision",
  "GTM automation",
  "CRM setup",
  "General inquiry",
] as const;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const createLeadSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(180),
  phone: z.string().trim().max(40).optional().nullable(),
  company: z.string().trim().max(160).optional().nullable(),
  serviceInterest: z
    .string()
    .trim()
    .min(2, "Select a service interest.")
    .max(100),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(2000),
  consent: z.literal(true, {
    errorMap: () => ({
      message: "Consent checkbox is required to submit this demo form.",
    }),
  }),
  utmSource: z.string().trim().max(120).optional().nullable(),
  utmMedium: z.string().trim().max(120).optional().nullable(),
  utmCampaign: z.string().trim().max(160).optional().nullable(),
  utmContent: z.string().trim().max(160).optional().nullable(),
  utmTerm: z.string().trim().max(160).optional().nullable(),
});

export const leadQuerySchema = z.object({
  status: z.enum(LEAD_STATUS_VALUES).optional(),
  source: z.string().trim().max(120).optional(),
  campaign: z.string().trim().max(160).optional(),
  search: z.string().trim().max(160).optional(),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  maxScore: z.coerce.number().int().min(0).max(100).optional(),
});

export const updateLeadStatusSchema = z.object({
  status: z.enum(LEAD_STATUS_VALUES),
  reason: z.string().trim().max(400).optional(),
});

export const createNoteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(2, "Note cannot be empty.")
    .max(1500, "Note must be 1500 characters or fewer."),
});

export const approvalActionSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
