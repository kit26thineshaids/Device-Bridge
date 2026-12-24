import { describe, expect, it } from "vitest";
import {
  checkBioDirectFix,
  generateBioDebugChallenge,
  type ConcreteBioDebugTopic,
} from "@/lib/bio-debug/cases";

const TOPICS: ConcreteBioDebugTopic[] = [
  "pcr",
  "punnett",
  "food_web",
  "enzyme",
  "ph_buffer",
  "clinical",
];

describe("Bio Debug lab case generator", () => {
  it("generates valid cases with 4 unique options across all biology topics", () => {
    for (const topic of TOPICS) {
      for (let i = 0; i < 6; i++) {
        const ch = generateBioDebugChallenge(topic, "all");
        expect(ch.topic).toBe(topic);
        expect(ch.errorLine).toBeGreaterThanOrEqual(1);
        expect(ch.errorLine).toBeLessThanOrEqual(ch.protocolLines.length);
        expect(ch.patchOptions).toHaveLength(4);
        expect(new Set(ch.patchOptions.map((o) => o.trim().toLowerCase())).size).toBe(4);
        expect(ch.patchOptions[ch.correctOptionIndex]).toBe(ch.fixedLineText);
        expect(checkBioDirectFix(ch.fixedLineText, ch.acceptedFixes)).toBe(true);
        expect(checkBioDirectFix(ch.errorLineText, ch.acceptedFixes)).toBe(false);
      }
    }
  });

  it("normalizes spacing and degree symbols on direct answers", () => {
    expect(checkBioDirectFix("55 C", ["55 °C"])).toBe(true);
    expect(checkBioDirectFix(" 3 : 1 ", ["3:1"])).toBe(true);
    expect(checkBioDirectFix("100 x", ["100x"])).toBe(true);
  });
});
