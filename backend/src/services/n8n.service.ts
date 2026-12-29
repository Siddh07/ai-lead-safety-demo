export interface WebhookEvent {
  event: string;
  timestamp: string;
  demoMode: boolean;
  payload: Record<string, unknown>;
}

export class N8nWebhookService {
  constructor(private readonly webhookUrl?: string) {}

  get enabled(): boolean {
    return Boolean(this.webhookUrl && this.webhookUrl.trim().length > 0);
  }

  async emit(event: string, payload: Record<string, unknown>): Promise<{
    sent: boolean;
    reason?: string;
  }> {
    if (!this.enabled || !this.webhookUrl) {
      return { sent: false, reason: "N8N_WEBHOOK_URL not configured (standalone mode)" };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const body: WebhookEvent = {
        event,
        timestamp: new Date().toISOString(),
        demoMode: true,
        payload,
      };
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        return {
          sent: false,
          reason: `Optional n8n webhook responded with HTTP ${response.status}`,
        };
      }
      return { sent: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown error";
      return {
        sent: false,
        reason: `Optional n8n webhook skipped (${msg})`,
      };
    }
  }
}
