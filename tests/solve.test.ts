import { describe, expect, it } from "vitest";
import {
  evaluateSubmissionStatically,
  generateSolveProblem,
  getSolveBasePoints,
  getSolveRank,
  type ConcreteSolveLanguage,
  type ConcreteSolveLevel,
} from "@/lib/solve/problems";

const LANGS: ConcreteSolveLanguage[] = [
  "python",
  "javascript",
  "typescript",
  "java",
  "c",
  "cpp",
  "go",
  "rust",
  "sql",
];

const LEVELS: ConcreteSolveLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
  "expert",
];

describe("Solve Bridge unlimited AI coding generator", () => {
  it("generates valid problems across all 9 languages and 4 AI levels", () => {
    for (const lang of LANGS) {
      for (const lvl of LEVELS) {
        const p = generateSolveProblem(lang, lvl);
        expect(p.language).toBe(lang);
        expect(p.level).toBe(lvl);
        expect(p.starterCode.length).toBeGreaterThan(10);
        expect(p.solutionCode.length).toBeGreaterThan(10);
        expect(p.testCases.length).toBeGreaterThanOrEqual(1);
        expect(p.basePoints).toBe(getSolveBasePoints(lvl));
        expect(p.aiClassificationNote.length).toBeGreaterThan(10);
      }
    }
  });

  it("evaluates starter code as failed and reference solution as passed", () => {
    const py = generateSolveProblem("python", "beginner");
    const failEval = evaluateSubmissionStatically(
      py.starterCode,
      py.starterCode,
      "python",
      "beginner",
      py.requiredPatterns,
      py.targetComplexity
    );
    expect(failEval.passed).toBe(false);

    const passEval = evaluateSubmissionStatically(
      py.solutionCode,
      py.starterCode,
      "python",
      "beginner",
      py.requiredPatterns,
      py.targetComplexity
    );
    expect(passEval.passed).toBe(true);
    expect(passEval.score).toBeGreaterThanOrEqual(70);
  });

  it("computes ranks correctly", () => {
    expect(getSolveRank(0).title).toBe("Code Apprentice");
    expect(getSolveRank(300).title).toBe("Problem Solver");
    expect(getSolveRank(800).title).toBe("Senior Coder");
    expect(getSolveRank(1600).title).toBe("Algorithm Master");
    expect(getSolveRank(3200).title).toBe("Bridge Architect");
  });
});
