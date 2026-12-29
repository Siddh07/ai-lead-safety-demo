import { LeadStatus } from "./types";

export interface ScoringInput {
  company?: string | null;
  serviceInterest: string;
  message: string;
  phone?: string | null;
  utmSource?: string | null;
}

export interface ScoringResult {
  score: number;
  status: Extract<LeadStatus, "qualified" | "follow_up" | "new">;
  scoreReasons: string[];
}

const HIGH_VALUE_INTERESTS = [
  "ai workflow",
  "computer vision",
  "gtm automation",
];

export function scoreLead(input: ScoringInput): ScoringResult {
  let score = 0;
  const scoreReasons: string[] = [];

  if (input.company && input.company.trim().length > 0) {
    score += 30;
    scoreReasons.push("Company provided (+30)");
  } else {
    scoreReasons.push("No company provided (+0)");
  }

  const normalizedInterest = input.serviceInterest.trim().toLowerCase();
  if (HIGH_VALUE_INTERESTS.includes(normalizedInterest)) {
    score += 25;
    scoreReasons.push(
      `High-priority service interest: ${input.serviceInterest.trim()} (+25)`
    );
  } else {
    scoreReasons.push(
      `General service interest: ${input.serviceInterest.trim()} (+0)`
    );
  }

  if (input.message.trim().length > 80) {
    score += 20;
    scoreReasons.push(
      `Detailed message over 80 characters (${input.message.trim().length} chars) (+20)`
    );
  } else {
    scoreReasons.push(
      `Short message (${input.message.trim().length} chars, threshold >80) (+0)`
    );
  }

  if (input.phone && input.phone.trim().length > 0) {
    score += 15;
    scoreReasons.push("Phone number provided (+15)");
  } else {
    scoreReasons.push("No phone number provided (+0)");
  }

  if (input.utmSource && input.utmSource.trim().toLowerCase() === "linkedin") {
    score += 10;
    scoreReasons.push("Campaign source is LinkedIn (+10)");
  } else if (input.utmSource && input.utmSource.trim().length > 0) {
    scoreReasons.push(`Campaign source is ${input.utmSource.trim()} (+0)`);
  } else {
    scoreReasons.push("No UTM campaign source detected (+0)");
  }

  let status: Extract<LeadStatus, "qualified" | "follow_up" | "new">;
  if (score >= 70) {
    status = "qualified";
    scoreReasons.push("Threshold result: 70+ maps to status 'qualified'");
  } else if (score >= 40) {
    status = "follow_up";
    scoreReasons.push("Threshold result: 40-69 maps to status 'follow_up'");
  } else {
    status = "new";
    scoreReasons.push("Threshold result: below 40 maps to status 'new'");
  }

  return { score, status, scoreReasons };
}

export function normalizeText(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}
