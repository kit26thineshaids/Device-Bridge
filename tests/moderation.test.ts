import { describe, expect, it, vi } from "vitest";

// Mock server-only so Vitest can import server modules cleanly
vi.mock("server-only", () => ({}));

import {
  mapSeverityToRestriction,
  moderateContentWithGemini,
} from "@/lib/ai/moderation";

describe("AI Moderation & Penalty Ladder", () => {
  it("allows clean educational laptop listings", async () => {
    const decision = await moderateContentWithGemini({
      contentType: "listing",
      text: "Dell Latitude 5420 16GB RAM 512GB NVMe SSD in great condition for CSE students.",
    });
    expect(decision.flagged).toBe(false);
    expect(decision.category).toBe("safe");
  });

  it("blocks high-severity adult/illegal/stolen content", async () => {
    const stolen = await moderateContentWithGemini({
      contentType: "listing",
      text: "Selling stolen laptop quick cash no questions",
    });
    expect(stolen.flagged).toBe(true);
    expect(stolen.severity).toBe("high");
    expect(stolen.category).toBe("stolen_or_suspicious");

    const explicit = await moderateContentWithGemini({
      contentType: "chat",
      text: "Check out this nsfw explicit link",
    });
    expect(explicit.flagged).toBe(true);
    expect(explicit.severity).toBe("critical");
    expect(explicit.category).toBe("adult_explicit");

    const adult18 = await moderateContentWithGemini({
      contentType: "chat",
      text: "Looking for 18+ sites on this laptop",
    });
    expect(adult18.flagged).toBe(true);
    expect(adult18.severity).toBe("critical");
    expect(adult18.category).toBe("adult_explicit");
  });

  it("blocks medium-severity fee scams and locked devices", async () => {
    const scam = await moderateContentWithGemini({
      contentType: "listing",
      text: "Send money first via wire transfer deposit fee to reserve this laptop.",
    });
    expect(scam.flagged).toBe(true);
    expect(scam.severity).toBe("medium");
    expect(scam.category).toBe("spam_or_scam");
  });

  it("enforces the graduated penalty ladder correctly", () => {
    expect(mapSeverityToRestriction("low", 0)).toEqual({
      status: "warned",
      expiresDays: null,
    });
    expect(mapSeverityToRestriction("low", 3)).toEqual({
      status: "temporarily_restricted",
      expiresDays: 3,
    });
    expect(mapSeverityToRestriction("medium", 0)).toEqual({
      status: "temporarily_restricted",
      expiresDays: 7,
    });
    expect(mapSeverityToRestriction("medium", 2)).toEqual({
      status: "suspended",
      expiresDays: null,
    });
    expect(mapSeverityToRestriction("high", 0)).toEqual({
      status: "suspended",
      expiresDays: null,
    });
    expect(mapSeverityToRestriction("critical", 0)).toEqual({
      status: "permanently_blocked",
      expiresDays: null,
    });
  });
});
