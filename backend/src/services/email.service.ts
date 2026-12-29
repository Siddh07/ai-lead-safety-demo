export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
  leadId: string;
}

export interface SendEmailResult {
  mode: "simulate" | "disabled";
  simulated: boolean;
  deliveredAt: Date;
  message: string;
}

export class EmailService {
  constructor(public readonly mode: "simulate" | "disabled") {}

  async sendApprovedDraft(input: SendEmailInput): Promise<SendEmailResult> {
    if (this.mode === "disabled") {
      return {
        mode: "disabled",
        simulated: true,
        deliveredAt: new Date(),
        message: `Email sending is disabled (EMAIL_MODE=disabled). Draft for ${input.to} marked approved only.`,
      };
    }

    // Default safe demo mode: never connects to SMTP or external email APIs.
    return {
      mode: "simulate",
      simulated: true,
      deliveredAt: new Date(),
      message: `Simulated email send to ${input.to} (lead ${input.leadId}). No external email was transmitted.`,
    };
  }
}
