export type DebugLanguage =
  | "all"
  | "python"
  | "javascript"
  | "c"
  | "java"
  | "sql";

export type DebugDifficulty = "all" | "easy" | "medium" | "hard";

export type ConcreteDebugLanguage = Exclude<DebugLanguage, "all">;
export type ConcreteDebugDifficulty = Exclude<DebugDifficulty, "all">;

export interface DebugChallenge {
  id: string;
  language: ConcreteDebugLanguage;
  difficulty: ConcreteDebugDifficulty;
  title: string;
  description: string;
  codeLines: string[];
  bugLine: number; // 1-indexed
  buggyLineText: string;
  fixedLineText: string;
  acceptedFixes: string[];
  expectedOutput: string;
  actualOutput: string;
  hint: string;
  explanation: string;
  patchOptions: [string, string, string, string];
  correctOptionIndex: number;
}

export interface DebugPointsBreakdown {
  basePoints: number;
  noHintBonus: number;
  codeBonus: number;
  maxPoints: number;
}

export const DEBUG_LANGUAGE_LABELS: Record<DebugLanguage, string> = {
  all: "All Languages",
  python: "Python",
  javascript: "JavaScript",
  c: "C",
  java: "Java",
  sql: "SQL",
};

export const DEBUG_DIFFICULTY_LABELS: Record<DebugDifficulty, string> = {
  all: "All Levels",
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export function getDebugPointsPreview(difficulty: ConcreteDebugDifficulty): DebugPointsBreakdown {
  const basePoints = difficulty === "hard" ? 40 : difficulty === "medium" ? 25 : 15;
  return {
    basePoints,
    noHintBonus: 10,
    codeBonus: 10,
    maxPoints: basePoints + 10 + 10,
  };
}

export function getDebugRank(points: number): {
  title: string;
  nextThreshold: number | null;
  color: string;
} {
  if (points >= 2000) {
    return { title: "Bug Slayer Supreme", nextThreshold: null, color: "text-amber-500" };
  }
  if (points >= 1000) {
    return { title: "Staff Debugger", nextThreshold: 2000, color: "text-accent-500" };
  }
  if (points >= 500) {
    return { title: "Patch Architect", nextThreshold: 1000, color: "text-brand-500" };
  }
  if (points >= 150) {
    return { title: "Code Fixer", nextThreshold: 500, color: "text-emerald-500" };
  }
  return { title: "Bug Hunter", nextThreshold: 150, color: "text-muted" };
}

/**
 * Normalize a single code line so minor spacing/quote differences never reject valid fixes.
 */
export function normalizeCodeLine(line: string, language?: ConcreteDebugLanguage): string {
  let out = line.trim().replace(/\s+/g, " ");
  // Normalize spaces around common operators and punctuation
  out = out.replace(/\s*([(),[\]{}:;+\-*/%=<>!&|])\s*/g, "$1");
  // Normalize single quotes to double quotes for string/SQL comparison
  out = out.replace(/'/g, '"');
  // Case-insensitive SQL keywords handled only at whole-statement normalization
  if (language === "sql") {
    out = out.toLowerCase();
  }
  // Ignore trailing semicolon for JS/Python where optional
  if (language === "javascript" || language === "python" || language === "sql") {
    out = out.replace(/;+$/, "");
  }
  return out;
}

export function checkCodeFix(
  submittedLine: string,
  acceptedFixes: string[],
  language: ConcreteDebugLanguage
): boolean {
  const norm = normalizeCodeLine(submittedLine, language);
  if (!norm) return false;
  return acceptedFixes.some((fix) => normalizeCodeLine(fix, language) === norm);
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

function buildOptions(
  correct: string,
  distractors: string[]
): { options: [string, string, string, string]; correctIndex: number } {
  const unique: string[] = [correct];
  const seen = new Set<string>([correct.trim()]);

  for (const d of distractors) {
    if (unique.length >= 4) break;
    const key = d.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(d);
  }

  let pad = 1;
  while (unique.length < 4) {
    const candidate = `${correct} // v${pad}`;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      unique.push(candidate);
    }
    pad += 1;
  }

  // Fisher-Yates shuffle
  for (let i = unique.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }

  return {
    options: unique as [string, string, string, string],
    correctIndex: unique.indexOf(correct),
  };
}

// ============================================================
// Procedural Unlimited Generators (5 Languages x 3 Difficulties)
// ============================================================

type GeneratorFn = () => DebugChallenge;

const PYTHON_EASY: GeneratorFn[] = [
  () => {
    const listName = pick(["scores", "marks", "rams", "prices", "values"]);
    const nums = Array.from({ length: randInt(4, 6) }, () => randInt(4, 24));
    const total = nums.reduce((a, b) => a + b, 0);
    const wrong = nums.slice(0, -1).reduce((a, b) => a + b, 0);
    const bug = `for i in range(len(${listName}) - 1):`;
    const fix = `for i in range(len(${listName})):`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `for i in range(len(${listName}) + 1):`,
      `for i in range(1, len(${listName})):`,
    ]);
    return {
      id: uid("py-e-sum"),
      language: "python",
      difficulty: "easy",
      title: `Off-by-one loop sum (${listName})`,
      description: `Fix the loop so it sums ALL elements in \`${listName}\`.`,
      codeLines: [
        `${listName} = [${nums.join(", ")}]`,
        `total = 0`,
        bug,
        `    total += ${listName}[i]`,
        `print(total)`,
      ],
      bugLine: 3,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `for i in range(0, len(${listName})):`,
      ],
      expectedOutput: String(total),
      actualOutput: String(wrong),
      hint: "Look closely at the upper bound passed to range(). Does it skip the last element?",
      explanation: `\`range(len(${listName}) - 1)\` stops one element early. Using \`range(len(${listName}))\` visits every index from 0 to len - 1.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const varName = pick(["count", "quota", "limit", "battery", "seats"]);
    const threshold = randInt(10, 80);
    const bug = `if ${varName} = ${threshold}:`;
    const fix = `if ${varName} == ${threshold}:`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `if ${varName} === ${threshold}:`,
      `if ${varName} := ${threshold}:`,
    ]);
    return {
      id: uid("py-e-eq"),
      language: "python",
      difficulty: "easy",
      title: `Assignment instead of comparison`,
      description: `Fix the condition so Python checks whether \`${varName}\` equals \`${threshold}\`.`,
      codeLines: [
        `${varName} = ${threshold}`,
        bug,
        `    print("Ready")`,
        `else:`,
        `    print("Waiting")`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `if (${varName} == ${threshold}):`],
      expectedOutput: "Ready",
      actualOutput: "SyntaxError: invalid syntax. Maybe you meant '=='?",
      hint: "In Python, a single '=' assigns a value. What operator checks equality?",
      explanation: "Python uses `==` for equality comparisons and `=` strictly for assignment.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const fn = pick(["is_even", "check_even", "even_flag"]);
    const num = randInt(2, 40) * 2;
    const bug = `    return n % 2 == 1`;
    const fix = `    return n % 2 == 0`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `    return n / 2 == 0`,
      `    return n % 2 != 0`,
    ]);
    return {
      id: uid("py-e-even"),
      language: "python",
      difficulty: "easy",
      title: `Inverted even number check`,
      description: `Fix \`${fn}(n)\` so it returns True for even numbers like ${num}.`,
      codeLines: [
        `def ${fn}(n):`,
        bug,
        ``,
        `print(${fn}(${num}))`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `return (n % 2) == 0`,
        `return not (n % 2)`,
        `return n % 2 != 1`,
      ],
      expectedOutput: "True",
      actualOutput: "False",
      hint: "What remainder do you get when an even number is divided by 2?",
      explanation: "Even numbers have remainder `0` when divided by `2` (`n % 2 == 0`).",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const PYTHON_MEDIUM: GeneratorFn[] = [
  () => {
    const a = randInt(4, 15);
    const b = randInt(4, 15);
    const c = randInt(4, 15);
    const avg = ((a + b + c) / 3).toFixed(2);
    const wrong = (a + b + c / 3).toFixed(2);
    const bug = `avg = a + b + c / 3`;
    const fix = `avg = (a + b + c) / 3`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `avg = a + (b + c) / 3`,
      `avg = (a + b + c) // 3`,
    ]);
    return {
      id: uid("py-m-avg"),
      language: "python",
      difficulty: "medium",
      title: `Operator precedence in average`,
      description: `Fix the average calculation for \`a=${a}, b=${b}, c=${c}\`.`,
      codeLines: [
        `a, b, c = ${a}, ${b}, ${c}`,
        bug,
        `print(f"{avg:.2f}")`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `avg = (a + b + c) / 3.0`],
      expectedOutput: avg,
      actualOutput: wrong,
      hint: "Division runs before addition unless you group the sum first.",
      explanation: "Without parentheses, only `c` is divided by `3`. Wrapping `(a + b + c)` fixes precedence.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const arr = Array.from({ length: randInt(4, 6) }, () => randInt(10, 99));
    const maxVal = Math.max(...arr);
    const negArr = arr.map((x) => -x);
    const expectedNegMax = Math.max(...negArr);
    const bug = `best = 0`;
    const fix = `best = nums[0]`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `best = 1`,
      `best = len(nums)`,
    ]);
    return {
      id: uid("py-m-max"),
      language: "python",
      difficulty: "medium",
      title: `Maximum fails on negative numbers`,
      description: `Fix \`best\` initialization so it finds the true maximum even when all numbers are negative (${maxVal} test vs negative test).`,
      codeLines: [
        `nums = [${negArr.join(", ")}]`,
        bug,
        `for x in nums:`,
        `    if x > best:`,
        `        best = x`,
        `print(best)`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `best = float("-inf")`, `best = nums[0] `],
      expectedOutput: String(expectedNegMax),
      actualOutput: "0",
      hint: "Initializing `best` to 0 fails if every element in the list is smaller than 0.",
      explanation: "Initialize `best` with the first element (`nums[0]`) so negative datasets return the actual maximum.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const PYTHON_HARD: GeneratorFn[] = [
  () => {
    const item = pick(["tag", "role", "device", "note"]);
    const first = pick(["ram", "ssd", "cpu", "gpu"]);
    const second = pick(["usb", "lan", "wifi", "oled"]);
    const bug = `def add_${item}(val, items=[]):`;
    const fix = `def add_${item}(val, items=None):`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `def add_${item}(val, items={}):`,
      `def add_${item}(val, items=()):`,
    ]);
    return {
      id: uid("py-h-mut"),
      language: "python",
      difficulty: "hard",
      title: `Mutable default argument trap`,
      description: `Prevent state from leaking across calls to \`add_${item}()\` by fixing the default parameter.`,
      codeLines: [
        bug,
        `    if items is None:`,
        `        items = []`,
        `    items.append(val)`,
        `    return items`,
        `print(add_${item}("${first}"))`,
        `print(add_${item}("${second}"))`,
      ],
      bugLine: 1,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: `['${first}']\n['${second}']`,
      actualOutput: `['${first}']\n['${first}', '${second}']`,
      hint: "Default list values are created once at function definition time in Python.",
      explanation: "Using `items=None` avoids reusing the same mutable list across calls; the body already initializes a fresh list when `items is None`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const mult = randInt(2, 5);
    const target = randInt(5, 12);
    const bug = `    if i == ${target}: return ${target}`;
    const fix = `    return total`;
    const expected = Array.from({ length: target }, (_, i) => i * mult).reduce((a, b) => a + b, 0);
    const { options, correctIndex } = buildOptions(fix, [
      `    return i * ${mult}`,
      `    return ${target}`,
      `    return total * ${mult}`,
    ]);
    return {
      id: uid("py-h-ret"),
      language: "python",
      difficulty: "hard",
      title: `Early return / wrong accumulator in loop`,
      description: `Fix the final return line so \`weighted_sum(${target})\` returns the accumulated total of \`i * ${mult}\` for \`i\` in \`range(${target})\`.`,
      codeLines: [
        `def weighted_sum(n):`,
        `    total = 0`,
        `    for i in range(n):`,
        `        total += i * ${mult}`,
        `    if n == 0:`,
        `        return 0`,
        bug,
        `print(weighted_sum(${target}))`,
      ],
      bugLine: 7,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: String(expected),
      actualOutput: "UnboundLocalError / wrong return value",
      hint: "After the loop finishes computing `total`, what should the function return?",
      explanation: "Returning `total` outputs the complete accumulated weighted sum.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const JS_EASY: GeneratorFn[] = [
  () => {
    const nums = Array.from({ length: randInt(3, 5) }, () => randInt(2, 12));
    const expected = nums.reduce((a, b) => a + b, 0);
    const name = pick(["sum", "total", "acc", "score"]);
    const bug = `let ${name};`;
    const fix = `let ${name} = 0;`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `const ${name} = 0;`,
      `let ${name} = "";`,
    ]);
    return {
      id: uid("js-e-init"),
      language: "javascript",
      difficulty: "easy",
      title: `Uninitialized accumulator yields NaN`,
      description: `Initialize \`${name}\` properly so the sum returns a number instead of \`NaN\`.`,
      codeLines: [
        `const nums = [${nums.join(", ")}];`,
        bug,
        `for (const n of nums) {`,
        `  ${name} += n;`,
        `}`,
        `console.log(${name});`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `let ${name}=0`],
      expectedOutput: String(expected),
      actualOutput: "NaN",
      hint: "Adding a number to `undefined` produces `NaN`. Also notice it is reassigned inside the loop.",
      explanation: "`let total = 0;` initializes a mutable numeric accumulator instead of `undefined`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const role = pick(["admin", "donor", "student"]);
    const bug = `if (role === "${role}"); {`;
    const fix = `if (role === "${role}") {`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `if (role = "${role}") {`,
      `if (role !== "${role}") {`,
    ]);
    return {
      id: uid("js-e-semi"),
      language: "javascript",
      difficulty: "easy",
      title: `Stray semicolon breaks if-statement`,
      description: `Fix the \`if\` statement so "Allowed" only logs when \`role\` is \`"${role}"\`.`,
      codeLines: [
        `const role = "guest";`,
        bug,
        `  console.log("Allowed");`,
        `}`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: "(nothing logged)",
      actualOutput: "Allowed",
      hint: "Look for an unexpected character right after the closing parenthesis of `if (...)`.",
      explanation: "The stray `;` terminates the `if` immediately, so `{ console.log('Allowed'); }` always executes.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const JS_MEDIUM: GeneratorFn[] = [
  () => {
    const raw = [randInt(10, 40), randInt(2, 9), randInt(100, 140), randInt(1, 5)];
    const sorted = [...raw].sort((a, b) => a - b);
    const lex = [...raw].sort();
    const bug = `const ordered = nums.sort();`;
    const fix = `const ordered = nums.sort((a, b) => a - b);`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `const ordered = nums.sort((a, b) => b - a);`,
      `const ordered = nums.reverse();`,
    ]);
    return {
      id: uid("js-m-sort"),
      language: "javascript",
      difficulty: "medium",
      title: `Lexicographical number sort bug`,
      description: `Sort \`nums\` numerically from smallest to largest.`,
      codeLines: [
        `const nums = [${raw.join(", ")}];`,
        bug,
        `console.log(ordered.join(", "));`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `const ordered = [...nums].sort((a, b) => a - b);`,
        `const ordered = nums.toSorted((a, b) => a - b);`,
      ],
      expectedOutput: sorted.join(", "),
      actualOutput: lex.join(", "),
      hint: "By default, `Array.prototype.sort()` compares elements as strings!",
      explanation: "Passing `(a, b) => a - b` sorts numbers by numeric value instead of UTF-16 string order.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const vals = Array.from({ length: randInt(4, 5) }, () => randInt(2, 8));
    const doubled = vals.map((x) => x * 2);
    const bug = `const doubled = vals.map((x) => { x * 2 });`;
    const fix = `const doubled = vals.map((x) => { return x * 2; });`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `const doubled = vals.forEach((x) => x * 2);`,
      `const doubled = vals.filter((x) => x * 2);`,
    ]);
    return {
      id: uid("js-m-map"),
      language: "javascript",
      difficulty: "medium",
      title: `Arrow function block missing return`,
      description: `Fix \`map()\` so it returns an array with every number doubled.`,
      codeLines: [
        `const vals = [${vals.join(", ")}];`,
        bug,
        `console.log(doubled.join(", "));`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `const doubled = vals.map((x) => x * 2);`,
        `const doubled = vals.map(x => x * 2);`,
        `const doubled = vals.map((x) => (x * 2));`,
      ],
      expectedOutput: doubled.join(", "),
      actualOutput: ", , , ".slice(0, (vals.length - 1) * 2),
      hint: "When an arrow function uses curly braces `{ ... }`, it does not implicitly return.",
      explanation: "Adding `return` (or dropping `{ }`) makes `map()` return the transformed values instead of `undefined`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const JS_HARD: GeneratorFn[] = [
  () => {
    const n = randInt(3, 5);
    const bug = `for (var i = 0; i < ${n}; i++) {`;
    const fix = `for (let i = 0; i < ${n}; i++) {`;
    const expected = Array.from({ length: n }, (_, i) => i).join(" ");
    const wrong = Array.from({ length: n }, () => n).join(" ");
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `for (const i = 0; i < ${n}; i++) {`,
      `for (var i = 1; i <= ${n}; i++) {`,
    ]);
    return {
      id: uid("js-h-closure"),
      language: "javascript",
      difficulty: "hard",
      title: `Async loop closure captures wrong index`,
      description: `Fix the loop declaration so each scheduled callback logs its own index \`0..${n - 1}\`.`,
      codeLines: [
        bug,
        `  setTimeout(() => console.log(i), 0);`,
        `}`,
      ],
      bugLine: 1,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: expected,
      actualOutput: wrong,
      hint: "`var` is function-scoped, so all callbacks share the exact same `i`. What keyword is block-scoped?",
      explanation: "Changing `var` to `let` creates a fresh binding of `i` for each iteration.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const base = randInt(10, 50);
    const bug = `const copy = original;`;
    const fix = `const copy = { ...original };`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `const copy = Object.freeze(original);`,
      `const copy = original.valueOf();`,
    ]);
    return {
      id: uid("js-h-ref"),
      language: "javascript",
      difficulty: "hard",
      title: `Object mutation via shared reference`,
      description: `Clone \`original\` into \`copy\` so updating \`copy.ram\` does not mutate \`original.ram\`.`,
      codeLines: [
        `const original = { ram: ${base} };`,
        bug,
        `copy.ram = ${base * 2};`,
        `console.log(original.ram);`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `const copy = Object.assign({}, original);`,
        `const copy = structuredClone(original);`,
      ],
      expectedOutput: String(base),
      actualOutput: String(base * 2),
      hint: "Assigning an object with `=` copies only the reference, not the properties.",
      explanation: "Using object spread `{ ...original }`, `Object.assign({}, original)`, or `structuredClone(original)` creates an independent copy.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const C_EASY: GeneratorFn[] = [
  () => {
    const a = randInt(3, 19);
    const b = randInt(2, 9);
    const expected = (a / b).toFixed(2);
    const wrong = Math.floor(a / b).toFixed(2);
    const bug = `    double ratio = a / b;`;
    const fix = `    double ratio = (double)a / b;`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `    double ratio = (int)(a / b);`,
      `    double ratio = a % b;`,
    ]);
    return {
      id: uid("c-e-div"),
      language: "c",
      difficulty: "easy",
      title: `Integer division truncates decimals`,
      description: `Fix the division so \`ratio\` preserves the fractional part of \`${a} / ${b}\`.`,
      codeLines: [
        `#include <stdio.h>`,
        `int main(void) {`,
        `    int a = ${a}, b = ${b};`,
        bug,
        `    printf("%.2f\\n", ratio);`,
        `    return 0;`,
        `}`,
      ],
      bugLine: 4,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `double ratio = a / (double)b;`,
        `double ratio = (double)a / (double)b;`,
        `double ratio = (float)a / b;`,
      ],
      expectedOutput: expected,
      actualOutput: wrong,
      hint: "When both operands are `int`, C performs integer division before assigning to `double`.",
      explanation: "Casting at least one operand to `double` forces floating-point division.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
  () => {
    const n = randInt(3, 6);
    const bug = `    for (int i = 0; i <= ${n}; i++)`;
    const fix = `    for (int i = 0; i < ${n}; i++)`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `    for (int i = 1; i <= ${n}; i++)`,
      `    for (int i = 0; i <= ${n} + 1; i++)`,
    ]);
    return {
      id: uid("c-e-oob"),
      language: "c",
      difficulty: "easy",
      title: `Array out-of-bounds loop`,
      description: `Fix the loop bound so it accesses only valid indices of \`arr[${n}]\`.`,
      codeLines: [
        `#include <stdio.h>`,
        `int main(void) {`,
        `    int arr[${n}] = {0};`,
        bug,
        `        printf("%d ", arr[i]);`,
        `    return 0;`,
        `}`,
      ],
      bugLine: 4,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `for (int i = 0; i <= ${n - 1}; i++)`],
      expectedOutput: Array(n).fill("0").join(" "),
      actualOutput: "Undefined behavior / garbage value at arr[n]",
      hint: `What are the valid indices for an array of size ${n} in C?`,
      explanation: `An array of length ${n} has indices \`0\` through \`${n - 1}\`. Use \`i < ${n}\`.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const C_MEDIUM: GeneratorFn[] = [
  () => {
    const bug = `    scanf("%d", num);`;
    const fix = `    scanf("%d", &num);`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `    scanf("%d", *num);`,
      `    scanf("%s", &num);`,
    ]);
    return {
      id: uid("c-m-scanf"),
      language: "c",
      difficulty: "medium",
      title: `Missing address-of operator in scanf`,
      description: `Fix \`scanf\` so it writes the integer safely into \`num\`.`,
      codeLines: [
        `#include <stdio.h>`,
        `int main(void) {`,
        `    int num = 0;`,
        bug,
        `    printf("%d\\n", num);`,
        `    return 0;`,
        `}`,
      ],
      bugLine: 4,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: "Reads and prints the entered integer",
      actualOutput: "Segmentation fault (core dumped)",
      hint: "`scanf` needs the memory address of `num`, not its value.",
      explanation: "The address-of operator `&num` passes a pointer so `scanf` can modify `num`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const C_HARD: GeneratorFn[] = [
  () => {
    const val = randInt(10, 99);
    const bug = `    int *p = NULL;`;
    const fix = `    int *p = &x;`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `    int *p = x;`,
      `    int p = &x;`,
    ]);
    return {
      id: uid("c-h-null"),
      language: "c",
      difficulty: "hard",
      title: `Null pointer dereference crash`,
      description: `Point \`p\` at \`x\` so dereferencing \`*p\` safely prints \`${val}\`.`,
      codeLines: [
        `#include <stdio.h>`,
        `int main(void) {`,
        `    int x = ${val};`,
        bug,
        `    printf("%d\\n", *p);`,
        `    return 0;`,
        `}`,
      ],
      bugLine: 4,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: String(val),
      actualOutput: "Segmentation fault (dereferencing NULL)",
      hint: "Assign the memory address of `x` to pointer `p`.",
      explanation: "Dereferencing `NULL` crashes the program. `int *p = &x;` initializes `p` to point to `x`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const JAVA_EASY: GeneratorFn[] = [
  () => {
    const word = pick(["student", "donor", "laptop", "bridge"]);
    const bug = `if (role == "${word}") {`;
    const fix = `if (role.equals("${word}")) {`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `if (role = "${word}") {`,
      `if (role.compare("${word}")) {`,
    ]);
    return {
      id: uid("java-e-str"),
      language: "java",
      difficulty: "easy",
      title: `String comparison using == in Java`,
      description: `Fix the string content comparison so it returns true for matching text.`,
      codeLines: [
        `String role = new String("${word}");`,
        bug,
        `    System.out.println("Match");`,
        `}`,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `if ("${word}".equals(role)) {`,
        `if (role.equalsIgnoreCase("${word}")) {`,
      ],
      expectedOutput: "Match",
      actualOutput: "(nothing printed)",
      hint: "`==` compares object references in Java. What method compares string contents?",
      explanation: "In Java, use `.equals()` (or `Objects.equals()`) to compare `String` values instead of `==`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const JAVA_MEDIUM: GeneratorFn[] = [
  () => {
    const n = randInt(5, 10);
    const bug = `int sum = 1;`;
    const fix = `int sum = 0;`;
    const expected = (n * (n + 1)) / 2;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `int sum = -1;`,
      `int sum = ${n};`,
    ]);
    return {
      id: uid("java-m-sum"),
      language: "java",
      difficulty: "medium",
      title: `Wrong accumulator identity value`,
      description: `Fix \`sum\` so the loop computes \`1 + 2 + ... + ${n} = ${expected}\`.`,
      codeLines: [
        bug,
        `for (int i = 1; i <= ${n}; i++) {`,
        `    sum += i;`,
        `}`,
        `System.out.println(sum);`,
      ],
      bugLine: 1,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: String(expected),
      actualOutput: String(expected + 1),
      hint: "What is the identity element for addition?",
      explanation: "Sums must start at `0` (products start at `1`). Starting at `1` adds an extra 1 to every result.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const JAVA_HARD: GeneratorFn[] = [
  () => {
    const n = randInt(10, 40);
    const bug = `        this.ram = ram;`;
    const fix = `        this.ram = newRam;`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `        newRam = this.ram;`,
      `        this.ram = 0;`,
    ]);
    return {
      id: uid("java-h-ctor"),
      language: "java",
      difficulty: "hard",
      title: `Self-assignment in constructor`,
      description: `Fix the constructor so \`laptop.ram\` is set to \`${n}\` instead of staying \`0\`.`,
      codeLines: [
        `class Laptop {`,
        `    int ram;`,
        `    Laptop(int newRam) {`,
        bug,
        `    }`,
        `}`,
      ],
      bugLine: 4,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `ram = newRam;`],
      expectedOutput: `laptop.ram == ${n}`,
      actualOutput: "laptop.ram == 0",
      hint: "Look at the parameter name vs the right-hand side of the assignment.",
      explanation: "`this.ram = ram;` assigns the field to itself (0). Use `this.ram = newRam;`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const SQL_EASY: GeneratorFn[] = [
  () => {
    const col = pick(["ram_gb", "storage_gb", "quiz_points"]);
    const bug = `WHERE ${col} = NULL;`;
    const fix = `WHERE ${col} IS NULL;`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `WHERE ${col} == NULL;`,
      `WHERE ${col} != NULL;`,
    ]);
    return {
      id: uid("sql-e-null"),
      language: "sql",
      difficulty: "easy",
      title: `Comparing NULL with = in SQL`,
      description: `Fix the \`WHERE\` clause so it returns rows where \`${col}\` has no value.`,
      codeLines: [
        `SELECT id, title`,
        `FROM laptops`,
        bug,
      ],
      bugLine: 3,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `where ${col} is null`],
      expectedOutput: `Returns rows with NULL ${col}`,
      actualOutput: "0 rows returned (NULL = NULL is UNKNOWN)",
      hint: "In SQL, `NULL` cannot be compared using `=`. What keyword tests for NULL?",
      explanation: "SQL uses three-valued logic, so `IS NULL` (or `IS NOT NULL`) is required instead of `= NULL`.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const SQL_MEDIUM: GeneratorFn[] = [
  () => {
    const minCount = randInt(2, 5);
    const bug = `WHERE COUNT(*) >= ${minCount};`;
    const fix = `HAVING COUNT(*) >= ${minCount};`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `ORDER BY COUNT(*) >= ${minCount};`,
      `LIMIT COUNT(*) >= ${minCount};`,
    ]);
    return {
      id: uid("sql-m-having"),
      language: "sql",
      difficulty: "medium",
      title: `Aggregate filter in WHERE instead of HAVING`,
      description: `Filter grouped brands that have at least \`${minCount}\` laptops.`,
      codeLines: [
        `SELECT brand, COUNT(*) AS total`,
        `FROM laptops`,
        `GROUP BY brand`,
        bug,
      ],
      bugLine: 4,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix],
      expectedOutput: `Brands with ${minCount}+ laptops`,
      actualOutput: "ERROR: aggregate functions are not allowed in WHERE",
      hint: "Which SQL clause filters groups AFTER `GROUP BY`?",
      explanation: "`WHERE` filters rows before grouping; `HAVING` filters grouped aggregate results.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const SQL_HARD: GeneratorFn[] = [
  () => {
    const bug = `DELETE FROM borrow_requests;`;
    const fix = `DELETE FROM borrow_requests WHERE status = 'cancelled';`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `DROP TABLE borrow_requests;`,
      `DELETE borrow_requests WHERE status = 'cancelled';`,
    ]);
    return {
      id: uid("sql-h-del"),
      language: "sql",
      difficulty: "hard",
      title: `Missing WHERE clause wipes whole table`,
      description: `Fix the query so it deletes ONLY rows where \`status = 'cancelled'\`.`,
      codeLines: [
        `-- Clean up cancelled requests only`,
        bug,
      ],
      bugLine: 2,
      buggyLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [
        fix,
        `delete from borrow_requests where status='cancelled'`,
      ],
      expectedOutput: "Deletes only cancelled borrow_requests rows",
      actualOutput: "WARNING: Deletes ALL rows in borrow_requests!",
      hint: "Add a `WHERE` filter targeting `status = 'cancelled'`.",
      explanation: "A `DELETE` without `WHERE` removes every row in the table.",
      patchOptions: options,
      correctOptionIndex: correctIndex,
    };
  },
];

const BANK: Record<ConcreteDebugLanguage, Record<ConcreteDebugDifficulty, GeneratorFn[]>> = {
  python: { easy: PYTHON_EASY, medium: PYTHON_MEDIUM, hard: PYTHON_HARD },
  javascript: { easy: JS_EASY, medium: JS_MEDIUM, hard: JS_HARD },
  c: { easy: C_EASY, medium: C_MEDIUM, hard: C_HARD },
  java: { easy: JAVA_EASY, medium: JAVA_MEDIUM, hard: JAVA_HARD },
  sql: { easy: SQL_EASY, medium: SQL_MEDIUM, hard: SQL_HARD },
};

const ALL_LANGUAGES: ConcreteDebugLanguage[] = [
  "python",
  "javascript",
  "c",
  "java",
  "sql",
];
const ALL_DIFFICULTIES: ConcreteDebugDifficulty[] = ["easy", "medium", "hard"];

export function generateDebugChallenge(
  language: DebugLanguage = "all",
  difficulty: DebugDifficulty = "all"
): DebugChallenge {
  const chosenLang: ConcreteDebugLanguage =
    language === "all" ? pick(ALL_LANGUAGES) : language;
  const chosenDiff: ConcreteDebugDifficulty =
    difficulty === "all" ? pick(ALL_DIFFICULTIES) : difficulty;

  const pool = BANK[chosenLang][chosenDiff];
  const fn = pick(pool);
  return fn();
}
