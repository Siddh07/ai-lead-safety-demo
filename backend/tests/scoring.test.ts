import { describe, expect, it } from "vitest";
import { scoreLead } from "../src/domain/scoring";

describe("scoreLead", () => {
  it("awards 100 points and status 'qualified' when all criteria match", () => {
    const result = scoreLead({
      company: "Acme Robotics Demo",
      serviceInterest: "AI workflow",
      message:
        "This is a detailed demo inquiry message that is deliberately longer than eighty characters to verify scoring rules.",
      phone: "+1-555-0199",
      utmSource: "linkedin",
    });

    expect(result.score).toBe(100);
    expect(result.status).toBe("qualified");
    expect(result.scoreReasons).toEqual(
      expect.arrayContaining([
        "Company provided (+30)",
        "Phone number provided (+15)",
        "Campaign source is LinkedIn (+10)",
      ])
    );
  });

  it("maps scores between 40 and 69 to 'follow_up'", () => {
    const result = scoreLead({
      company: "Beta Co",
      serviceInterest: "CRM setup",
      message: "Short inquiry message.",
      phone: "+1-555-0123",
      utmSource: "google",
    });

    // 30 (company) + 15 (phone) = 45
    expect(result.score).toBe(45);
    expect(result.status).toBe("follow_up");
  });

  it("maps scores below 40 to 'new' and handles missing company", () => {
    const result = scoreLead({
      company: "",
      serviceInterest: "computer vision",
      message: "Quick question only.",
      phone: null,
      utmSource: "facebook",
    });

    // 25 (interest) = 25
    expect(result.score).toBe(25);
    expect(result.status).toBe("new");
    expect(result.scoreReasons).toContain("No company provided (+0)");
  });
});
