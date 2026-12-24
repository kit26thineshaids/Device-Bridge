import { describe, expect, it } from "vitest";
import {
  checkCodeFix,
  generateDebugChallenge,
  getDebugPointsPreview,
  getDebugRank,
  type ConcreteDebugDifficulty,
  type ConcreteDebugLanguage,
} from "@/lib/debug/challenges";

const LANGS: ConcreteDebugLanguage[] = [
  "python",
  "javascript",
  "c",
  "java",
  "sql",
];
const DIFFS: ConcreteDebugDifficulty[] = ["easy", "medium", "hard"];

describe("Debug Today unlimited challenge generator", () => {
  it("always produces 4 unique patch options and validates fixes across all languages & difficulties", () => {
    for (const lang of LANGS) {
      for (const diff of DIFFS) {
        for (let i = 0; i < 8; i++) {
          const ch = generateDebugChallenge(lang, diff);
          expect(ch.language).toBe(lang);
          expect(ch.difficulty).toBe(diff);
          expect(ch.bugLine).toBeGreaterThanOrEqual(1);
          expect(ch.bugLine).toBeLessThanOrEqual(ch.codeLines.length);
          expect(ch.patchOptions).toHaveLength(4);
          expect(new Set(ch.patchOptions.map((o) => o.trim())).size).toBe(4);
          expect(ch.correctOptionIndex).toBeGreaterThanOrEqual(0);
          expect(ch.correctOptionIndex).toBeLessThan(4);
          expect(ch.patchOptions[ch.correctOptionIndex]).toBe(ch.fixedLineText);
          expect(checkCodeFix(ch.fixedLineText, ch.acceptedFixes, ch.language)).toBe(true);
          expect(checkCodeFix(ch.buggyLineText, ch.acceptedFixes, ch.language)).toBe(false);
        }
      }
    }
  });

  it("normalizes minor spacing differences when checking code fixes", () => {
    expect(checkCodeFix("let  total=0 ;", ["let total = 0;"], "javascript")).toBe(true);
    expect(checkCodeFix("where ram_gb  is  null", ["WHERE ram_gb IS NULL;"], "sql")).toBe(true);
    expect(checkCodeFix("for i in range(len(scores)):", ["for i in range(len(scores)):"], "python")).toBe(true);
  });

  it("computes points preview and ranks properly", () => {
    expect(getDebugPointsPreview("easy").maxPoints).toBe(35);
    expect(getDebugPointsPreview("medium").maxPoints).toBe(45);
    expect(getDebugPointsPreview("hard").maxPoints).toBe(60);
    expect(getDebugRank(0).title).toBe("Bug Hunter");
    expect(getDebugRank(200).title).toBe("Code Fixer");
    expect(getDebugRank(600).title).toBe("Patch Architect");
    expect(getDebugRank(1200).title).toBe("Staff Debugger");
    expect(getDebugRank(2500).title).toBe("Bug Slayer Supreme");
  });
});
