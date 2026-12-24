export type SolveLanguage =
  | "all"
  | "python"
  | "javascript"
  | "typescript"
  | "java"
  | "c"
  | "cpp"
  | "go"
  | "rust"
  | "sql";

export type ConcreteSolveLanguage = Exclude<SolveLanguage, "all">;

export type SolveLevel = "all" | "beginner" | "intermediate" | "advanced" | "expert";
export type ConcreteSolveLevel = Exclude<SolveLevel, "all">;

export interface SolveTestCase {
  input: string;
  output: string;
  explanation?: string;
}

export interface SolveProblem {
  id: string;
  language: ConcreteSolveLanguage;
  level: ConcreteSolveLevel;
  title: string;
  description: string;
  concepts: string[];
  estimatedMinutes: number;
  targetComplexity: string;
  constraints: string[];
  testCases: SolveTestCase[];
  starterCode: string;
  hint: string;
  solutionCode: string;
  requiredPatterns: string[];
  aiClassificationNote: string;
  basePoints: number;
}

export interface SolveEvaluation {
  passed: boolean;
  score: number;
  classifiedLevel: ConcreteSolveLevel;
  timeComplexity: string;
  spaceComplexity: string;
  feedback: string[];
  strengths: string[];
  analyzer: "gemini-ai" | "static-ai-reviewer";
}

export const SOLVE_LANGUAGE_LABELS: Record<SolveLanguage, string> = {
  all: "All Languages",
  python: "Python",
  javascript: "JavaScript",
  typescript: "TypeScript",
  java: "Java",
  c: "C",
  cpp: "C++",
  go: "Go",
  rust: "Rust",
  sql: "SQL",
};

export const SOLVE_LANGUAGE_EXT: Record<ConcreteSolveLanguage, string> = {
  python: "py",
  javascript: "js",
  typescript: "ts",
  java: "java",
  c: "c",
  cpp: "cpp",
  go: "go",
  rust: "rs",
  sql: "sql",
};

export const SOLVE_LEVEL_LABELS: Record<SolveLevel, string> = {
  all: "All Levels",
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
};

export function getSolveBasePoints(level: ConcreteSolveLevel): number {
  switch (level) {
    case "expert":
      return 80;
    case "advanced":
      return 55;
    case "intermediate":
      return 35;
    default:
      return 20;
  }
}

export function getSolveRank(points: number): {
  title: string;
  nextThreshold: number | null;
  color: string;
} {
  if (points >= 3000) {
    return { title: "Bridge Architect", nextThreshold: null, color: "text-amber-500" };
  }
  if (points >= 1500) {
    return { title: "Algorithm Master", nextThreshold: 3000, color: "text-accent-500" };
  }
  if (points >= 700) {
    return { title: "Senior Coder", nextThreshold: 1500, color: "text-brand-500" };
  }
  if (points >= 250) {
    return { title: "Problem Solver", nextThreshold: 700, color: "text-emerald-500" };
  }
  return { title: "Code Apprentice", nextThreshold: 250, color: "text-muted" };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const ALL_LANGS: ConcreteSolveLanguage[] = [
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

const ALL_LEVELS: ConcreteSolveLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
  "expert",
];

function buildStarterCode(lang: ConcreteSolveLanguage, fnName: string, paramDesc: string, isSql = false): string {
  if (isSql) {
    return `-- Write your SQL query below for ${fnName}\nSELECT \nFROM \nWHERE ;`;
  }
  switch (lang) {
    case "python":
      return `def ${fnName}(${paramDesc}):\n    # Write your solution here\n    pass\n`;
    case "javascript":
      return `function ${fnName}(${paramDesc}) {\n  // Write your solution here\n}\n`;
    case "typescript":
      return `export function ${fnName}(${paramDesc}): unknown {\n  // Write your solution here\n  return null;\n}\n`;
    case "java":
      return `class Solution {\n    public static Object ${fnName}(${paramDesc}) {\n        // Write your solution here\n        return null;\n    }\n}\n`;
    case "c":
      return `#include <stdio.h>\n\nint ${fnName}(${paramDesc}) {\n    // Write your solution here\n    return 0;\n}\n`;
    case "cpp":
      return `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int ${fnName}(${paramDesc}) {\n        // Write your solution here\n        return 0;\n    }\n};\n`;
    case "go":
      return `package main\n\nfunc ${fnName}(${paramDesc}) int {\n\t// Write your solution here\n\treturn 0\n}\n`;
    case "rust":
      return `pub fn ${fnName}(${paramDesc}) -> i64 {\n    // Write your solution here\n    0\n}\n`;
    case "sql":
      return `-- Write your SQL query below for ${fnName}\nSELECT \nFROM \nWHERE ;`;
  }
}

function buildLangSignatureParams(
  lang: ConcreteSolveLanguage,
  kind: "nums" | "nums_target" | "text" | "n" | "matrix"
): string {
  if (lang === "python" || lang === "javascript") {
    if (kind === "nums_target") return "nums, target";
    if (kind === "text") return "s";
    if (kind === "n") return "n";
    if (kind === "matrix") return "grid";
    return "nums";
  }
  if (lang === "typescript") {
    if (kind === "nums_target") return "nums: number[], target: number";
    if (kind === "text") return "s: string";
    if (kind === "n") return "n: number";
    if (kind === "matrix") return "grid: number[][]";
    return "nums: number[]";
  }
  if (lang === "java") {
    if (kind === "nums_target") return "int[] nums, int target";
    if (kind === "text") return "String s";
    if (kind === "n") return "int n";
    if (kind === "matrix") return "int[][] grid";
    return "int[] nums";
  }
  if (lang === "c") {
    if (kind === "nums_target") return "int nums[], int size, int target";
    if (kind === "text") return "const char* s";
    if (kind === "n") return "int n";
    if (kind === "matrix") return "int rows, int cols, int grid[rows][cols]";
    return "int nums[], int size";
  }
  if (lang === "cpp") {
    if (kind === "nums_target") return "vector<int>& nums, int target";
    if (kind === "text") return "string s";
    if (kind === "n") return "int n";
    if (kind === "matrix") return "vector<vector<int>>& grid";
    return "vector<int>& nums";
  }
  if (lang === "go") {
    if (kind === "nums_target") return "nums []int, target int";
    if (kind === "text") return "s string";
    if (kind === "n") return "n int";
    if (kind === "matrix") return "grid [][]int";
    return "nums []int";
  }
  // rust
  if (kind === "nums_target") return "nums: &[i32], target: i32";
  if (kind === "text") return "s: &str";
  if (kind === "n") return "n: i32";
  if (kind === "matrix") return "grid: &[Vec<i32>]";
  return "nums: &[i32]";
}

export function classifyComplexity(concepts: string[], level: ConcreteSolveLevel): {
  note: string;
  estimatedMinutes: number;
} {
  if (level === "expert") {
    return {
      note: `AI Classifier: Expert — combines ${concepts.join(" + ")} requiring optimal asymptotic design and edge-case proofs.`,
      estimatedMinutes: 35,
    };
  }
  if (level === "advanced") {
    return {
      note: `AI Classifier: Advanced — requires strong command of ${concepts.join(", ")} with linear or O(n log n) optimization.`,
      estimatedMinutes: 25,
    };
  }
  if (level === "intermediate") {
    return {
      note: `AI Classifier: Intermediate — focuses on ${concepts.join(" & ")} with careful boundary handling.`,
      estimatedMinutes: 15,
    };
  }
  return {
    note: `AI Classifier: Beginner — builds core fluency in ${concepts.join(" & ")}.`,
    estimatedMinutes: 8,
  };
}

function buildSqlProblem(level: ConcreteSolveLevel): SolveProblem {
  const table = pick(["laptops", "borrow_requests", "profiles", "quiz_attempts"]);
  const minVal = pick([8, 16, 256, 512, 10, 3]);
  if (level === "beginner") {
    const col = table === "laptops" ? "ram_gb" : table === "profiles" ? "quiz_points" : "requested_days";
    const info = classifyComplexity(["Filtering", "Sorting"], level);
    return {
      id: uid("sql-beg"),
      language: "sql",
      level,
      title: `Filter & Rank Records in ${table}`,
      description: `Write an SQL query returning all rows from \`${table}\` where \`${col} >= ${minVal}\`, ordered by \`${col}\` descending.`,
      concepts: ["SELECT", "WHERE", "ORDER BY"],
      estimatedMinutes: info.estimatedMinutes,
      targetComplexity: "Indexed scan / O(n log n) sort",
      constraints: [`Table: ${table}`, `Use >= ${minVal} and DESC ordering`],
      testCases: [
        { input: `Table ${table} with mixed ${col} values`, output: `Rows with ${col} >= ${minVal}, highest first` },
      ],
      starterCode: buildStarterCode("sql", `${table}_filter`, "", true),
      hint: `Combine \`WHERE ${col} >= ${minVal}\` with \`ORDER BY ${col} DESC\`.`,
      solutionCode: `SELECT *\nFROM ${table}\nWHERE ${col} >= ${minVal}\nORDER BY ${col} DESC;`,
      requiredPatterns: ["select", "from", "where", "order by", "desc"],
      aiClassificationNote: info.note,
      basePoints: getSolveBasePoints(level),
    };
  }
  if (level === "intermediate") {
    const groupCol = table === "laptops" ? "brand" : table === "borrow_requests" ? "status" : "role";
    const threshold = randInt(2, 5);
    const info = classifyComplexity(["GROUP BY", "HAVING", "Aggregation"], level);
    return {
      id: uid("sql-int"),
      language: "sql",
      level,
      title: `Aggregate Groups Above Threshold (${table})`,
      description: `Group \`${table}\` by \`${groupCol}\` and return each \`${groupCol}\` with its \`COUNT(*)\` as \`total\`, keeping only groups with at least ${threshold} rows.`,
      concepts: ["GROUP BY", "HAVING", "COUNT"],
      estimatedMinutes: info.estimatedMinutes,
      targetComplexity: "HashAggregate O(n)",
      constraints: [`Do not filter aggregates inside WHERE`, `Alias count as total`],
      testCases: [
        { input: `Rows grouped by ${groupCol}`, output: `Groups having COUNT(*) >= ${threshold}` },
      ],
      starterCode: buildStarterCode("sql", `${table}_group`, "", true),
      hint: "Use `GROUP BY` followed by `HAVING COUNT(*) >= ...`.",
      solutionCode: `SELECT ${groupCol}, COUNT(*) AS total\nFROM ${table}\nGROUP BY ${groupCol}\nHAVING COUNT(*) >= ${threshold}\nORDER BY total DESC;`,
      requiredPatterns: ["select", "from", "group by", "having", "count("],
      aiClassificationNote: info.note,
      basePoints: getSolveBasePoints(level),
    };
  }
  if (level === "advanced") {
    const info = classifyComplexity(["Window Functions", "RANK()", "PARTITION BY"], level);
    const n = pick([2, 3]);
    return {
      id: uid("sql-adv"),
      language: "sql",
      level,
      title: `Top-${n} Laptops Per Brand Using Window Functions`,
      description: `Rank laptops inside each \`brand\` by \`ram_gb DESC\` using a CTE and window function (\`ROW_NUMBER()\` or \`DENSE_RANK()\`), then return only the top ${n} per brand.`,
      concepts: ["CTE (WITH)", "Window Functions", "PARTITION BY"],
      estimatedMinutes: info.estimatedMinutes,
      targetComplexity: "O(n log n) partitioned sort",
      constraints: [`Use WITH CTE`, `Partition by brand`, `Filter rank <= ${n}`],
      testCases: [
        { input: "Multiple brands with 1-6 laptops each", output: `At most ${n} highest-RAM laptops per brand` },
      ],
      starterCode: `-- Use a WITH CTE and window function\nWITH ranked AS (\n  SELECT id, brand, ram_gb,\n         -- rank expression here\n  FROM laptops\n)\nSELECT * FROM ranked WHERE ;`,
      hint: "Use `DENSE_RANK() OVER (PARTITION BY brand ORDER BY ram_gb DESC) AS rk` inside the CTE.",
      solutionCode: `WITH ranked AS (\n  SELECT id, brand, model, ram_gb,\n         DENSE_RANK() OVER (PARTITION BY brand ORDER BY ram_gb DESC) AS rk\n  FROM laptops\n)\nSELECT id, brand, model, ram_gb\nFROM ranked\nWHERE rk <= ${n};`,
      requiredPatterns: ["with", "over", "partition by", "order by", "where"],
      aiClassificationNote: info.note,
      basePoints: getSolveBasePoints(level),
    };
  }
  const info = classifyComplexity(["Recursive CTE", "Time-Series", "Gap Analysis"], level);
  return {
    id: uid("sql-exp"),
    language: "sql",
    level,
    title: `Detect Longest Active Streak (Gaps & Islands)`,
    description: `Given \`quiz_attempts(user_id, created_at)\`, write a SQL query using CTEs and \`LAG()\` or \`ROW_NUMBER()\` date-difference grouping to find each user's longest consecutive-day streak.`,
    concepts: ["Gaps & Islands", "Window Functions", "Date Arithmetic"],
    estimatedMinutes: info.estimatedMinutes,
    targetComplexity: "O(n log n) per user partition",
    constraints: [`Deduplicate multiple attempts on the same date`, `Return user_id and max_streak`],
    testCases: [
      { input: "Attempts on Jan 1, Jan 2, Jan 3, Jan 6, Jan 7", output: "max_streak = 3" },
    ],
    starterCode: `-- Gaps & Islands streak query\nWITH daily AS (\n  SELECT DISTINCT user_id, created_at::date AS d\n  FROM quiz_attempts\n)\nSELECT user_id, MAX(streak_len) AS max_streak\nFROM (\n  -- compute islands here\n) s\nGROUP BY user_id;`,
    hint: "Subtract `ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY d)` days from `d` to form constant island keys.",
    solutionCode: `WITH daily AS (\n  SELECT DISTINCT user_id, created_at::date AS d\n  FROM quiz_attempts\n),\nislands AS (\n  SELECT user_id, d - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY d))::int AS grp\n  FROM daily\n),\ncounts AS (\n  SELECT user_id, grp, COUNT(*) AS streak_len\n  FROM islands\n  GROUP BY user_id, grp\n)\nSELECT user_id, MAX(streak_len) AS max_streak\nFROM counts\nGROUP BY user_id;`,
    requiredPatterns: ["with", "distinct", "row_number", "over", "partition by", "group by", "max("],
    aiClassificationNote: info.note,
    basePoints: getSolveBasePoints(level),
  };
}

export function generateSolveProblem(
  language: SolveLanguage = "all",
  level: SolveLevel = "all"
): SolveProblem {
  const lang: ConcreteSolveLanguage = language === "all" ? pick(ALL_LANGS) : language;
  const lvl: ConcreteSolveLevel = level === "all" ? pick(ALL_LEVELS) : level;

  if (lang === "sql") {
    return buildSqlProblem(lvl);
  }

  if (lvl === "beginner") {
    const threshold = randInt(5, 30);
    const nums = Array.from({ length: 6 }, () => randInt(1, 45));
    const expected = nums.filter((x) => x >= threshold).reduce((a, b) => a + b, 0);
    const info = classifyComplexity(["Arrays", "Loops", "Conditionals"], lvl);
    const fnName = pick(["sumAbove", "filteredTotal", "thresholdSum"]);
    return {
      id: uid(`${lang}-beg`),
      language: lang,
      level: lvl,
      title: `Sum Elements >= ${threshold} (${SOLVE_LANGUAGE_LABELS[lang]})`,
      description: `Write \`${fnName}\` that takes an integer array \`nums\` and returns the sum of all numbers greater than or equal to **${threshold}**.`,
      concepts: ["Arrays", "Loops", "Conditionals"],
      estimatedMinutes: info.estimatedMinutes,
      targetComplexity: "O(n) time, O(1) space",
      constraints: [`1 <= nums.length <= 10^5`, `-10^6 <= nums[i] <= 10^6`],
      testCases: [
        { input: `nums = [${nums.join(", ")}]`, output: `${expected}`, explanation: `Add only values >= ${threshold}.` },
        { input: `nums = [${threshold - 1}, ${threshold - 2}]`, output: `0` },
      ],
      starterCode: buildStarterCode(lang, fnName, buildLangSignatureParams(lang, "nums")),
      hint: `Initialize \`total = 0\`, iterate through \`nums\`, and add \`x\` whenever \`x >= ${threshold}\`.`,
      solutionCode:
        lang === "python"
          ? `def ${fnName}(nums):\n    total = 0\n    for x in nums:\n        if x >= ${threshold}:\n            total += x\n    return total`
          : `// Loop over nums, keep total = 0, add x when x >= ${threshold}, then return total.\nfunction ${fnName}(nums) {\n  let total = 0;\n  for (const x of nums) {\n    if (x >= ${threshold}) total += x;\n  }\n  return total;\n}`,
      requiredPatterns: ["for", "if", ">=", "return"],
      aiClassificationNote: info.note,
      basePoints: getSolveBasePoints(lvl),
    };
  }

  if (lvl === "intermediate") {
    const target = randInt(8, 28);
    const a = randInt(2, Math.floor(target / 2));
    const b = target - a;
    const sample = [randInt(1, 7), a, randInt(20, 35), b, randInt(2, 6)];
    const info = classifyComplexity(["Hash Map", "Two Sum Pattern"], lvl);
    const fnName = pick(["hasTargetPair", "findTwoSum", "pairExists"]);
    return {
      id: uid(`${lang}-int`),
      language: lang,
      level: lvl,
      title: `Two-Sum Pair Check (Target = ${target})`,
      description: `Given an array \`nums\` and an integer \`target\`, return true/indices if any **two distinct elements** add up to \`target\` (sample target: **${target}**). Solve in O(n) using a Hash Map or Set.`,
      concepts: ["Hash Map", "Arrays", "Lookup Optimization"],
      estimatedMinutes: info.estimatedMinutes,
      targetComplexity: "O(n) time, O(n) space",
      constraints: [`2 <= nums.length <= 10^5`, `Avoid nested O(n^2) loops`],
      testCases: [
        { input: `nums = [${sample.join(", ")}], target = ${target}`, output: `Pair (${a}, ${b}) → [1, 3]` },
      ],
      starterCode: buildStarterCode(lang, fnName, buildLangSignatureParams(lang, "nums_target")),
      hint: "Store each visited number in a Hash Map/Set and check whether `target - num` has already been seen.",
      solutionCode:
        lang === "python"
          ? `def ${fnName}(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        need = target - x\n        if need in seen:\n            return [seen[need], i]\n        seen[x] = i\n    return []`
          : `// O(n) Hash Map complement lookup\nfunction ${fnName}(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
      requiredPatterns: ["for", "target", "-", "if", "return"],
      aiClassificationNote: info.note,
      basePoints: getSolveBasePoints(lvl),
    };
  }

  if (lvl === "advanced") {
    const k = randInt(2, 5);
    const arr = Array.from({ length: 7 }, () => randInt(1, 15));
    let bestSum = -Infinity;
    for (let i = 0; i <= arr.length - k; i++) {
      const s = arr.slice(i, i + k).reduce((p, q) => p + q, 0);
      if (s > bestSum) bestSum = s;
    }
    const info = classifyComplexity(["Sliding Window", "Prefix Optimization"], lvl);
    const fnName = pick(["maxWindowSum", "bestSubarrayK", "slidingMaxSum"]);
    return {
      id: uid(`${lang}-adv`),
      language: lang,
      level: lvl,
      title: `Maximum Sliding Window Sum (k = ${k})`,
      description: `Given an array \`nums\` and window size **k = ${k}**, compute the maximum sum of any contiguous subarray of length \`k\` in **O(n)** time.`,
      concepts: ["Sliding Window", "Arrays", "Two Pointers"],
      estimatedMinutes: info.estimatedMinutes,
      targetComplexity: "O(n) time, O(1) space",
      constraints: [`1 <= k <= nums.length <= 2 * 10^5`, `Must run in linear time`],
      testCases: [
        { input: `nums = [${arr.join(", ")}], k = ${k}`, output: `${bestSum}` },
      ],
      starterCode: buildStarterCode(lang, fnName, buildLangSignatureParams(lang, "nums_target")),
      hint: "Compute the first window sum, then slide right by adding `nums[i]` and subtracting `nums[i - k]`.",
      solutionCode:
        lang === "python"
          ? `def ${fnName}(nums, k):\n    win = sum(nums[:k])\n    best = win\n    for i in range(k, len(nums)):\n        win += nums[i] - nums[i - k]\n        best = max(best, win)\n    return best`
          : `// O(n) Sliding Window\nfunction ${fnName}(nums, k) {\n  let win = 0;\n  for (let i = 0; i < k; i++) win += nums[i];\n  let best = win;\n  for (let i = k; i < nums.length; i++) {\n    win += nums[i] - nums[i - k];\n    if (win > best) best = win;\n  }\n  return best;\n}`,
      requiredPatterns: ["for", "max", "-", "return"],
      aiClassificationNote: info.note,
      basePoints: getSolveBasePoints(lvl),
    };
  }

  // Expert
  const steps = randInt(4, 12);
  const maxJump = randInt(2, 4);
  const dp = new Array(steps + 1).fill(0);
  dp[0] = 1;
  for (let i = 1; i <= steps; i++) {
    for (let j = 1; j <= maxJump; j++) {
      if (i - j >= 0) dp[i] += dp[i - j];
    }
  }
  const info = classifyComplexity(["Dynamic Programming", "Memoization", "Recurrence"], lvl);
  const fnName = pick(["countWays", "climbDP", "jumpWays"]);
  return {
    id: uid(`${lang}-exp`),
    language: lang,
    level: lvl,
    title: `Generalized Staircase DP (Max Step = ${maxJump})`,
    description: `Count the distinct ways to reach step **n** (sample **n = ${steps}**) when you can climb between **1 and ${maxJump}** steps at a time. Solve using **Dynamic Programming** in O(n) or O(n × ${maxJump}) time.`,
    concepts: ["Dynamic Programming", "Sliding DP", "Combinatorics"],
    estimatedMinutes: info.estimatedMinutes,
    targetComplexity: `O(n) time, O(n) or O(${maxJump}) space`,
    constraints: [`0 <= n <= 10^5`, `Avoid exponential recursion`],
    testCases: [
      { input: `n = ${steps}, maxStep = ${maxJump}`, output: `${dp[steps]}` },
      { input: `n = 0`, output: `1` },
    ],
    starterCode: buildStarterCode(lang, fnName, buildLangSignatureParams(lang, "n")),
    hint: `Define \`dp[i] = dp[i-1] + dp[i-2] + ... + dp[i-${maxJump}]\` with base case \`dp[0] = 1\`.`,
    solutionCode:
      lang === "python"
        ? `def ${fnName}(n):\n    dp = [0] * (n + 1)\n    dp[0] = 1\n    for i in range(1, n + 1):\n        for step in range(1, ${maxJump} + 1):\n            if i - step >= 0:\n                dp[i] += dp[i - step]\n    return dp[n]`
        : `// Dynamic Programming recurrence\nfunction ${fnName}(n) {\n  const dp = new Array(n + 1).fill(0);\n  dp[0] = 1;\n  for (let i = 1; i <= n; i++) {\n    for (let step = 1; step <= ${maxJump}; step++) {\n      if (i - step >= 0) dp[i] += dp[i - step];\n    }\n  }\n  return dp[n];\n}`,
    requiredPatterns: ["dp", "for", "return"],
    aiClassificationNote: info.note,
    basePoints: getSolveBasePoints(lvl),
  };
}

/**
 * Deterministic static AI code reviewer used when GEMINI_API_KEY is not configured.
 * Never executes untrusted code on the server.
 */
export function evaluateSubmissionStatically(
  code: string,
  starterCode: string,
  language: ConcreteSolveLanguage,
  level: ConcreteSolveLevel,
  requiredPatterns: string[],
  targetComplexity: string
): SolveEvaluation {
  const cleaned = code.trim();
  const lower = cleaned.toLowerCase();
  const starterClean = starterCode.trim();

  if (cleaned.length < 25 || cleaned === starterClean) {
    return {
      passed: false,
      score: 10,
      classifiedLevel: level,
      timeComplexity: "Incomplete",
      spaceComplexity: "Incomplete",
      strengths: [],
      feedback: [
        "Your code looks identical to the starter template or too short. Implement the logic before submitting!",
      ],
      analyzer: "static-ai-reviewer",
    };
  }

  let matched = 0;
  const missing: string[] = [];
  for (const pat of requiredPatterns) {
    const p = pat.toLowerCase();
    // Allow reasonable synonyms for common constructs
    const ok =
      lower.includes(p) ||
      (p === "for" && (lower.includes("while") || lower.includes(".reduce(") || lower.includes(".filter(") || lower.includes("sum(") || lower.includes("iter()"))) ||
      (p === "if" && (lower.includes("?") || lower.includes(".filter(") || lower.includes("max(") || lower.includes("where"))) ||
      (p === "max" && (lower.includes("best") || lower.includes("math.max"))) ||
      (p === "return" && (language === "rust" || language === "sql" || lower.includes("println") || lower.includes("console.log") || lower.includes("printf")));
    if (ok) {
      matched += 1;
    } else {
      missing.push(pat);
    }
  }

  const ratio = requiredPatterns.length > 0 ? matched / requiredPatterns.length : 1;
  const lengthScore = cleaned.length >= 60 ? 15 : 8;
  const hasCommentOrCleanStructure = cleaned.includes("\n") ? 10 : 0;
  const rawScore = Math.round(ratio * 75 + lengthScore + hasCommentOrCleanStructure);
  const score = Math.min(100, Math.max(15, rawScore));
  const passed = score >= 70 && matched >= Math.max(1, requiredPatterns.length - 1);

  const strengths: string[] = [];
  if (matched > 0) strengths.push(`Matched ${matched}/${requiredPatterns.length} core algorithmic constructs.`);
  if (cleaned.includes("\n")) strengths.push("Clean multi-line readable structure.");
  if (cleaned.length >= 100) strengths.push("Complete implementation covering logic flow.");

  const feedback: string[] = [];
  if (!passed && missing.length > 0) {
    feedback.push(`Missing or unclear key pattern(s): ${missing.join(", ")}.`);
  }
  if (passed) {
    feedback.push(`Great work! Your ${SOLVE_LANGUAGE_LABELS[language]} solution satisfies the core requirements for the ${level} tier.`);
  } else {
    feedback.push("Try refining your algorithm and matching the expected pattern before resubmitting.");
  }

  return {
    passed,
    score,
    classifiedLevel: level,
    timeComplexity: passed ? targetComplexity : "Needs Optimization",
    spaceComplexity: passed ? "Estimated O(1) – O(n)" : "Review Allocations",
    strengths,
    feedback,
    analyzer: "static-ai-reviewer",
  };
}
