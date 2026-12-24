export type BioDebugTopic =
  | "all"
  | "pcr"
  | "punnett"
  | "food_web"
  | "enzyme"
  | "ph_buffer"
  | "clinical";

export type ConcreteBioDebugTopic = Exclude<BioDebugTopic, "all">;
export type BioDebugDifficulty = "all" | "easy" | "medium" | "hard";
export type ConcreteBioDebugDifficulty = Exclude<BioDebugDifficulty, "all">;

export interface BioDebugChallenge {
  id: string;
  topic: ConcreteBioDebugTopic;
  difficulty: ConcreteBioDebugDifficulty;
  title: string;
  scenario: string;
  protocolLines: string[];
  errorLine: number; // 1-indexed
  errorLineText: string;
  fixedLineText: string;
  acceptedFixes: string[];
  expectedResult: string;
  actualResult: string;
  hint: string;
  explanation: string;
  patchOptions: [string, string, string, string];
  correctOptionIndex: number;
  basePoints: number;
}

export const BIO_DEBUG_TOPIC_LABELS: Record<BioDebugTopic, string> = {
  all: "All Bio Labs",
  pcr: "PCR Protocol",
  punnett: "Punnett Square",
  food_web: "Food Web",
  enzyme: "Enzyme Graph",
  ph_buffer: "Buffer & Dilutions",
  clinical: "Clinical Case",
};

export function getBioDebugBasePoints(difficulty: ConcreteBioDebugDifficulty): number {
  return difficulty === "hard" ? 40 : difficulty === "medium" ? 25 : 15;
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
  const seen = new Set<string>([correct.trim().toLowerCase()]);

  for (const d of distractors) {
    if (unique.length >= 4) break;
    const key = d.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(d);
  }

  let pad = 1;
  while (unique.length < 4) {
    const alt = `${correct} (alt ${pad})`;
    if (!seen.has(alt.toLowerCase())) {
      seen.add(alt.toLowerCase());
      unique.push(alt);
    }
    pad += 1;
  }

  for (let i = unique.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }

  return {
    options: unique as [string, string, string, string],
    correctIndex: unique.indexOf(correct),
  };
}

export function normalizeBioAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/°/g, "")
    .replace(/\s*([:=%×/(),-])\s*/g, "$1")
    .replace(/(\d)\s+(c|x|ml|kcal)\b/g, "$1$2");
}

export function checkBioDirectFix(
  submitted: string,
  acceptedFixes: string[]
): boolean {
  const norm = normalizeBioAnswer(submitted);
  if (!norm) return false;
  return acceptedFixes.some((f) => normalizeBioAnswer(f) === norm);
}

type GeneratorFn = () => BioDebugChallenge;

const PCR_CASES: GeneratorFn[] = [
  () => {
    const tm = randInt(58, 66);
    const anneal = tm - 5;
    const wrongAnneal = tm + 18;
    const bug = `Step 2 - Annealing: ${wrongAnneal} °C for 30 s`;
    const fix = `Step 2 - Annealing: ${anneal} °C for 30 s`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Step 2 - Annealing: 95 °C for 30 s`,
      `Step 2 - Annealing: 4 °C for 30 s`,
    ]);
    return {
      id: uid("bio-pcr-tm"),
      topic: "pcr",
      difficulty: "easy",
      title: `PCR Annealing Temperature Too High (Tm = ${tm} °C)`,
      scenario: `A student is amplifying a gene using primers with melting temperature Tm = ${tm} °C, but the gel shows zero DNA bands. Fix Step 2.`,
      protocolLines: [
        `Step 1 - Denaturation: 95 °C for 30 s`,
        bug,
        `Step 3 - Extension: 72 °C for 60 s (Taq polymerase)`,
        `Cycles: 30x, Final hold: 4 °C`,
      ],
      errorLine: 2,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `${anneal}C`, `${anneal} °C`, `${anneal}`],
      expectedResult: `Specific PCR band (annealing ≈ Tm - 5 °C = ${anneal} °C)`,
      actualResult: `No primers bind — completely blank gel`,
      hint: `Standard PCR annealing temperature is roughly 3–5 °C BELOW the primer Tm (${tm} °C).`,
      explanation: `At ${wrongAnneal} °C, primers cannot hybridize to the template DNA. Lowering annealing to ${anneal} °C (Tm − 5 °C) enables specific primer binding.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("easy"),
    };
  },
  () => {
    const bug = `Master Mix: Template DNA, Primers, dNTPs, MgCl2, Water`;
    const fix = `Master Mix: Template DNA, Primers, dNTPs, MgCl2, Taq Polymerase, Water`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Master Mix: Template DNA, Primers, RNAase, Water`,
      `Master Mix: Template DNA, Restriction Enzyme, Water`,
    ]);
    return {
      id: uid("bio-pcr-taq"),
      topic: "pcr",
      difficulty: "medium",
      title: `Missing Heat-Stable DNA Polymerase in PCR`,
      scenario: `Every thermal cycling step is programmed correctly, yet DNA copy number never increases after 35 cycles. Fix the Master Mix line.`,
      protocolLines: [
        `Reaction Volume: 25 µL`,
        bug,
        `Denature: 95 °C | Anneal: 58 °C | Extend: 72 °C`,
      ],
      errorLine: 2,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `add taq polymerase`, `taq polymerase`, `dna polymerase`],
      expectedResult: `Exponential DNA amplification (~2³⁵ copies)`,
      actualResult: `Only original template DNA remains`,
      hint: `Which heat-stable enzyme actually synthesizes the new DNA strand during the 72 °C extension step?`,
      explanation: `PCR requires a thermostable DNA polymerase (like Taq polymerase) to survive 95 °C denaturation and extend primers at 72 °C.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("medium"),
    };
  },
];

const PUNNETT_CASES: GeneratorFn[] = [
  () => {
    const trait = pick(["Tall stem (T/t)", "Purple flower (P/p)", "Round seed (R/r)"]);
    const bug = `Expected dominant:recessive phenotype ratio = 1:1`;
    const fix = `Expected dominant:recessive phenotype ratio = 3:1`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Expected dominant:recessive phenotype ratio = 2:1`,
      `Expected dominant:recessive phenotype ratio = 1:3`,
    ]);
    return {
      id: uid("bio-pun-mono"),
      topic: "punnett",
      difficulty: "easy",
      title: `Monohybrid Heterozygous Cross Error (${trait})`,
      scenario: `Fix the phenotype ratio predicted for crossing two heterozygous parents (Aa × Aa) under complete dominance.`,
      protocolLines: [
        `Cross: Aa × Aa (${trait})`,
        `Genotypes: AA (25%), Aa (50%), aa (25%)`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `3:1`, `75%:25%`],
      expectedResult: `75% dominant : 25% recessive (3:1)`,
      actualResult: `50% dominant : 50% recessive (incorrect — that's Aa × aa!)`,
      hint: `Count how many squares in AA, Aa, Aa, aa show the dominant allele A.`,
      explanation: `AA + Aa + Aa = 3 dominant phenotypes vs. 1 aa recessive phenotype, giving the classic Mendelian 3:1 ratio.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("easy"),
    };
  },
  () => {
    const bug = `Test cross (Aa × aa) recessive offspring = 25%`;
    const fix = `Test cross (Aa × aa) recessive offspring = 50%`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Test cross (Aa × aa) recessive offspring = 0%`,
      `Test cross (Aa × aa) recessive offspring = 75%`,
    ]);
    return {
      id: uid("bio-pun-test"),
      topic: "punnett",
      difficulty: "medium",
      title: `Mendelian Test Cross Probability Error`,
      scenario: `Fix the expected recessive offspring percentage for a test cross between Aa and aa.`,
      protocolLines: [
        `Parents: Aa (heterozygous) × aa (homozygous recessive)`,
        `Gametes: A, a  ×  a, a`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `50%`, `50`, `1:1`],
      expectedResult: `Aa (50%) and aa (50%)`,
      actualResult: `Wrong recessive fraction reported (25%)`,
      hint: `Half of the gametes from Aa carry 'a', and 100% of gametes from aa carry 'a'.`,
      explanation: `Crossing Aa × aa yields 2 Aa and 2 aa → 50% recessive offspring.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("medium"),
    };
  },
];

const FOOD_WEB_CASES: GeneratorFn[] = [
  () => {
    const producers = pick([10000, 20000, 50000, 100000]);
    const herb = producers * 0.1;
    const wrong = producers * 0.5;
    const fixVal = producers * 0.01;
    const bug = `Secondary consumers (carnivores) receive: ${wrong} kcal`;
    const fix = `Secondary consumers (carnivores) receive: ${fixVal} kcal`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Secondary consumers (carnivores) receive: ${herb} kcal`,
      `Secondary consumers (carnivores) receive: ${producers * 0.001} kcal`,
    ]);
    return {
      id: uid("bio-fw-10"),
      topic: "food_web",
      difficulty: "easy",
      title: `10% Energy Transfer Law Error`,
      scenario: `Using Lindeman's 10% trophic transfer rule, fix the energy available to secondary consumers.`,
      protocolLines: [
        `Producers (plants): ${producers} kcal`,
        `Primary consumers (herbivores): ${herb} kcal`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `${fixVal} kcal`, `${fixVal}`],
      expectedResult: `${fixVal} kcal (10% of ${herb} kcal)`,
      actualResult: `${wrong} kcal (violates thermodynamic energy loss)`,
      hint: `Only ~10% of energy moves from one trophic level to the next (90% is lost as heat).`,
      explanation: `10% of ${herb} kcal equals ${fixVal} kcal reaching secondary consumers.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("easy"),
    };
  },
];

const ENZYME_CASES: GeneratorFn[] = [
  () => {
    const bug = `Competitive inhibitor: lowers Vmax, Km unchanged`;
    const fix = `Competitive inhibitor: increases Km, Vmax unchanged`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Competitive inhibitor: lowers both Km and Vmax`,
      `Competitive inhibitor: permanently destroys the enzyme`,
    ]);
    return {
      id: uid("bio-enz-comp"),
      topic: "enzyme",
      difficulty: "hard",
      title: `Enzyme Kinetics Graph Misdiagnosis`,
      scenario: `A student analyzes a Michaelis-Menten curve with a reversible competitive inhibitor binding at the active site. Fix their conclusion.`,
      protocolLines: [
        `Experiment: Substrate concentration vs. Reaction velocity`,
        `Inhibitor type: Reversible competitive (binds active site)`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `increases km, vmax unchanged`, `higher km, same vmax`],
      expectedResult: `Apparent Km increases; high [S] still reaches original Vmax`,
      actualResult: `Described non-competitive inhibition by mistake`,
      hint: `Can adding lots of substrate outcompete a competitive inhibitor at the active site?`,
      explanation: `High substrate concentrations outcompete the inhibitor so Vmax stays unchanged, while apparent Km rises because more substrate is needed to reach ½ Vmax.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("hard"),
    };
  },
  () => {
    const bug = `At 80 °C, human amylase velocity doubles above 37 °C`;
    const fix = `At 80 °C, human amylase denatures and velocity drops to ~0`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `At 80 °C, enzyme permanently stores extra substrate`,
      `At 80 °C, pH becomes strongly alkaline automatically`,
    ]);
    return {
      id: uid("bio-enz-temp"),
      topic: "enzyme",
      difficulty: "easy",
      title: `Thermal Denaturation Curve Error`,
      scenario: `Human salivary amylase works best near 37 °C. Fix the lab report claim about heating it to 80 °C.`,
      protocolLines: [
        `Enzyme: Human salivary amylase (optimum ≈ 37 °C)`,
        `Condition: Heated to 80 °C for 5 minutes`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `denatures`, `velocity drops to 0`],
      expectedResult: `Active site unfolds (denaturation) → activity collapses`,
      actualResult: `Falsely assumed reaction rate rises indefinitely`,
      hint: `What happens to a protein's 3D active site shape when heated far above body temperature?`,
      explanation: `Excessive heat disrupts hydrogen and weak bonds in proteins, denaturing the active site and halting catalysis.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("easy"),
    };
  },
];

const PH_BUFFER_CASES: GeneratorFn[] = [
  () => {
    const c1 = pick([10, 5, 2, 4]);
    const c2 = pick([1, 0.5]);
    const v2 = pick([100, 200, 500, 1000]);
    const v1 = (c2 * v2) / c1;
    const wrongV1 = v1 * 2;
    const bug = `Volume of stock needed (V1) = ${wrongV1} mL`;
    const fix = `Volume of stock needed (V1) = ${v1} mL`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Volume of stock needed (V1) = ${v1 / 2} mL`,
      `Volume of stock needed (V1) = ${v2 - v1} mL`,
    ]);
    return {
      id: uid("bio-dil-c1v1"),
      topic: "ph_buffer",
      difficulty: "medium",
      title: `Buffer Dilution Error (C₁V₁ = C₂V₂)`,
      scenario: `Use the C₁V₁ = C₂V₂ calculator below to prepare ${v2} mL of ${c2} M buffer from a ${c1} M stock solution.`,
      protocolLines: [
        `Stock concentration (C1): ${c1} M`,
        `Target: C2 = ${c2} M, V2 = ${v2} mL`,
        bug,
        `Top up with distilled water to ${v2} mL`,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `${v1} mL`, `${v1}mL`, `${v1}`],
      expectedResult: `V1 = (${c2} × ${v2}) / ${c1} = ${v1} mL`,
      actualResult: `Prepared buffer is twice as concentrated (${wrongV1} mL)!`,
      hint: `Solve V1 = (C2 × V2) / C1 using the built-in Dilution Calculator!`,
      explanation: `By conservation of moles, C₁V₁ = C₂V₂ → V₁ = (${c2} × ${v2}) ÷ ${c1} = ${v1} mL.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("medium"),
    };
  },
  () => {
    const ph1 = randInt(3, 5);
    const ph2 = ph1 + 2;
    const bug = `pH ${ph1} is 2x more acidic than pH ${ph2}`;
    const fix = `pH ${ph1} is 100x more acidic than pH ${ph2}`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `pH ${ph1} is 10x more acidic than pH ${ph2}`,
      `pH ${ph1} is 20x more acidic than pH ${ph2}`,
    ]);
    return {
      id: uid("bio-ph-log"),
      topic: "ph_buffer",
      difficulty: "hard",
      title: `Logarithmic pH Scale Error`,
      scenario: `Fix the acidity comparison between a solution at pH ${ph1} and pH ${ph2}.`,
      protocolLines: [
        `Sample A: pH = ${ph1}`,
        `Sample B: pH = ${ph2}`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `100x`, `100`],
      expectedResult: `10^(ΔpH) = 10² = 100x higher [H⁺]`,
      actualResult: `Treated pH as linear instead of base-10 log scale`,
      hint: `Each 1-unit drop in pH equals a 10-fold increase in hydrogen ion concentration [H⁺].`,
      explanation: `Because pH = −log₁₀[H⁺], a difference of 2 pH units corresponds to 10² = 100× acidity.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("hard"),
    };
  },
];

const CLINICAL_CASES: GeneratorFn[] = [
  () => {
    const bug = `Prescribed treatment: Amoxicillin (antibiotic) to kill influenza virus`;
    const fix = `Prescribed treatment: Supportive care / antiviral (antibiotics target bacteria)`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Prescribed treatment: Double antibiotic dose for viral capsid`,
      `Prescribed treatment: Insulin injection to clear viral RNA`,
    ]);
    return {
      id: uid("bio-clin-abx"),
      topic: "clinical",
      difficulty: "easy",
      title: `Antibiotic Misuse on Viral Infection`,
      scenario: `A patient tests positive for Influenza A (virus). Fix the incorrect treatment plan in this clinical note.`,
      protocolLines: [
        `Diagnosis: Confirmed Influenza A (viral infection)`,
        `Symptoms: Fever, myalgia, cough (48h onset)`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `antiviral`, `supportive care`],
      expectedResult: `Appropriate antiviral/supportive therapy (prevents AMR)`,
      actualResult: `Ineffective treatment driving antibiotic resistance`,
      hint: `Do beta-lactam antibiotics work on viruses that lack peptidoglycan cell walls?`,
      explanation: `Antibiotics act only on bacterial structures like cell walls or ribosomes — never viruses.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("easy"),
    };
  },
  () => {
    const bug = `Safe emergency donor blood type for Type O- patient: Type AB+`;
    const fix = `Safe emergency donor blood type for Type O- patient: Type O-`;
    const { options, correctIndex } = buildOptions(fix, [
      bug,
      `Safe emergency donor blood type for Type O- patient: Type A+`,
      `Safe emergency donor blood type for Type O- patient: Type O+`,
    ]);
    return {
      id: uid("bio-clin-blood"),
      topic: "clinical",
      difficulty: "hard",
      title: `Fatal Blood Transfusion Mismatch`,
      scenario: `Fix the emergency red-blood-cell donor selection for a recipient with blood type O-negative.`,
      protocolLines: [
        `Recipient Blood Type: O- (has anti-A, anti-B, and anti-Rh antibodies)`,
        `Procedure: Packed RBC transfusion`,
        bug,
      ],
      errorLine: 3,
      errorLineText: bug,
      fixedLineText: fix,
      acceptedFixes: [fix, `O-`, `type O-`, `O negative`],
      expectedResult: `Type O- (zero A, B, or Rh antigens)`,
      actualResult: `Severe hemolytic transfusion reaction!`,
      hint: `Which donor red blood cells lack A, B, AND Rh(D) surface antigens?`,
      explanation: `O- recipients have antibodies against A, B, and Rh(D), so they can ONLY receive O- red blood cells.`,
      patchOptions: options,
      correctOptionIndex: correctIndex,
      basePoints: getBioDebugBasePoints("hard"),
    };
  },
];

const TOPIC_BANK: Record<ConcreteBioDebugTopic, GeneratorFn[]> = {
  pcr: PCR_CASES,
  punnett: PUNNETT_CASES,
  food_web: FOOD_WEB_CASES,
  enzyme: ENZYME_CASES,
  ph_buffer: PH_BUFFER_CASES,
  clinical: CLINICAL_CASES,
};

const ALL_TOPICS: ConcreteBioDebugTopic[] = [
  "pcr",
  "punnett",
  "food_web",
  "enzyme",
  "ph_buffer",
  "clinical",
];

export function generateBioDebugChallenge(
  topic: BioDebugTopic = "all",
  difficulty: BioDebugDifficulty = "all"
): BioDebugChallenge {
  const candidates = (topic === "all" ? ALL_TOPICS : [topic]).flatMap((t) =>
    TOPIC_BANK[t].map((fn) => fn())
  );

  const filtered =
    difficulty === "all"
      ? candidates
      : candidates.filter((c) => c.difficulty === difficulty);

  return pick(filtered.length > 0 ? filtered : candidates);
}
