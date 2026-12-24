import { describe, expect, it } from "vitest";
import {
  appendSampleTestRunner,
  buildProgramWithPatchedLine,
  compareRunnerOutput,
  extractFunctionName,
  isBrowserRunnableLanguage,
} from "@/lib/runner/browser-runner";

describe("Browser Code Runner helpers", () => {
  it("identifies runnable languages strictly as python and javascript", () => {
    expect(isBrowserRunnableLanguage("python")).toBe(true);
    expect(isBrowserRunnableLanguage("javascript")).toBe(true);
    expect(isBrowserRunnableLanguage("c")).toBe(false);
    expect(isBrowserRunnableLanguage("sql")).toBe(false);
    expect(isBrowserRunnableLanguage("rust")).toBe(false);
  });

  it("patches only the target 1-indexed bug line cleanly", () => {
    const out = buildProgramWithPatchedLine(
      ["a = 1", "if a = 1:", "    print(a)"],
      2,
      "if a == 1:"
    );
    expect(out).toBe("a = 1\nif a == 1:\n    print(a)");
  });

  it("compares stdout cleanly against expected values including silent programs", () => {
    expect(compareRunnerOutput("  42 \n", "42")).toBe(true);
    expect(compareRunnerOutput("0 1 2 3", "0 1 2 3")).toBe(true);
    expect(compareRunnerOutput("", "(nothing logged)")).toBe(true);
    expect(compareRunnerOutput("Allowed", "(nothing logged)")).toBe(false);
    expect(compareRunnerOutput("41", "42")).toBe(false);
  });

  it("extracts function names and appends sample test runner calls", () => {
    const py = "def thresholdSum(nums):\n    return sum(nums)\n";
    expect(extractFunctionName(py, "python")).toBe("thresholdSum");
    expect(appendSampleTestRunner(py, "python", "nums = [1, 2, 3]")).toContain(
      "print(thresholdSum([1, 2, 3]))"
    );

    const js = "function maxWindowSum(nums, k) {\n  return 0;\n}";
    expect(extractFunctionName(js, "javascript")).toBe("maxWindowSum");
    expect(appendSampleTestRunner(js, "javascript", "nums = [1, 4, 2], k = 2")).toContain(
      "console.log(maxWindowSum([1, 4, 2], 2));"
    );

    // Does not append if code already prints
    const alreadyPrints = `${py}\nprint(123)`;
    expect(appendSampleTestRunner(alreadyPrints, "python", "nums = [1]")).toBe(alreadyPrints);
  });
});
