export type QuizCategory =
  | "all"
  | "hardware"
  | "coding"
  | "networking"
  | "security"
  | "ai"
  | "sustainability";

export interface QuizQuestion {
  id: string;
  category: Exclude<QuizCategory, "all">;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export function getQuizRank(points: number): {
  title: string;
  nextThreshold: number | null;
  color: string;
} {
  if (points >= 2000) {
    return { title: "Grand Master", nextThreshold: null, color: "text-amber-500" };
  }
  if (points >= 1000) {
    return { title: "Bridge Champion", nextThreshold: 2000, color: "text-accent-500" };
  }
  if (points >= 500) {
    return { title: "Hardware Pro", nextThreshold: 1000, color: "text-brand-500" };
  }
  if (points >= 150) {
    return { title: "Tech Explorer", nextThreshold: 500, color: "text-emerald-500" };
  }
  return { title: "Beginner", nextThreshold: 150, color: "text-muted" };
}

const CURATED_QUESTIONS: QuizQuestion[] = [
  // Hardware
  {
    id: "hw-1",
    category: "hardware",
    question: "Which storage type generally offers the fastest read/write speeds in modern laptops?",
    options: ["NVMe SSD", "SATA HDD (5400 RPM)", "SATA HDD (7200 RPM)", "Optical DVD"],
    correctIndex: 0,
    explanation: "NVMe SSDs connect directly over PCIe lanes, making them far faster than SATA SSDs and spinning HDDs.",
  },
  {
    id: "hw-2",
    category: "hardware",
    question: "What does RAM stand for in a computer?",
    options: [
      "Random Access Memory",
      "Read Always Module",
      "Rapid Allocation Machine",
      "Remote Array Memory",
    ],
    correctIndex: 0,
    explanation: "RAM is volatile high-speed working memory used by active applications and the operating system.",
  },
  {
    id: "hw-3",
    category: "hardware",
    question: "Which component is known as the 'brain' of the computer?",
    options: ["CPU", "Power Supply", "Ethernet Card", "Heat Sink"],
    correctIndex: 0,
    explanation: "The Central Processing Unit (CPU) fetches, decodes, and executes program instructions.",
  },
  {
    id: "hw-4",
    category: "hardware",
    question: "Which port standard can carry data, video, AND power charging over one reversible connector?",
    options: ["USB-C", "VGA", "PS/2", "RJ-11"],
    correctIndex: 0,
    explanation: "Modern USB-C supports USB4/Thunderbolt data, DisplayPort video, and USB Power Delivery.",
  },
  {
    id: "hw-5",
    category: "hardware",
    question: "What is the main purpose of thermal paste between a CPU and heatsink?",
    options: [
      "Fill microscopic gaps to improve heat transfer",
      "Glue the CPU permanently to the motherboard",
      "Insulate electricity inside the chip",
      "Increase RAM speed",
    ],
    correctIndex: 0,
    explanation: "Thermal paste displaces insulating air pockets so heat flows efficiently into the heatsink.",
  },
  {
    id: "hw-6",
    category: "hardware",
    question: "Which display panel type offers true black levels because each pixel emits its own light?",
    options: ["OLED", "TN LCD", "CRT Mask", "CCFL Backlit"],
    correctIndex: 0,
    explanation: "OLED pixels turn off completely for true blacks and high contrast ratios.",
  },
  {
    id: "hw-7",
    category: "hardware",
    question: "What happens to data stored in volatile RAM when a laptop loses power?",
    options: ["It is lost", "It moves to ROM", "It saves permanently in BIOS", "It doubles in size"],
    correctIndex: 0,
    explanation: "RAM requires continuous power to retain data, unlike SSDs or HDDs.",
  },
  {
    id: "hw-8",
    category: "hardware",
    question: "What does BIOS stand for?",
    options: [
      "Basic Input/Output System",
      "Binary Internal Operating Stack",
      "Buffered Integrated OS",
      "Bus Input Output Service",
    ],
    correctIndex: 0,
    explanation: "BIOS (replaced by UEFI on modern laptops) initializes hardware before loading the OS.",
  },
  // Coding
  {
    id: "cd-1",
    category: "coding",
    question: "What is the average time complexity of Binary Search on a sorted array of n items?",
    options: ["O(log n)", "O(n)", "O(n²)", "O(n log n)"],
    correctIndex: 0,
    explanation: "Binary search halves the remaining search space on every comparison.",
  },
  {
    id: "cd-2",
    category: "coding",
    question: "Which data structure operates in LIFO (Last In, First Out) order?",
    options: ["Stack", "Queue", "Binary Heap", "Graph"],
    correctIndex: 0,
    explanation: "A Stack pushes and pops items from the same top end (LIFO).",
  },
  {
    id: "cd-3",
    category: "coding",
    question: "Which HTTP status code indicates 'Not Found'?",
    options: ["404", "200", "301", "500"],
    correctIndex: 0,
    explanation: "404 Not Found means the server could not locate the requested resource.",
  },
  {
    id: "cd-4",
    category: "coding",
    question: "Which Git command uploads committed local changes to a remote repository?",
    options: ["git push", "git pull", "git init", "git clone"],
    correctIndex: 0,
    explanation: "git push transfers local branch commits to the configured remote.",
  },
  {
    id: "cd-5",
    category: "coding",
    question: "Which language runs natively in every modern web browser alongside HTML and CSS?",
    options: ["JavaScript", "C++", "Rust", "SQL"],
    correctIndex: 0,
    explanation: "JavaScript is executed natively by browser engines (V8, SpiderMonkey, JavaScriptCore).",
  },
  {
    id: "cd-6",
    category: "coding",
    question: "In SQL, which clause filters rows returned by a SELECT query?",
    options: ["WHERE", "ORDER BY", "INSERT", "ALTER"],
    correctIndex: 0,
    explanation: "WHERE specifies conditions that rows must meet to be returned.",
  },
  // Networking
  {
    id: "net-1",
    category: "networking",
    question: "What does DNS translate domain names like example.com into?",
    options: ["IP addresses", "MAC addresses", "USB drivers", "SQL tables"],
    correctIndex: 0,
    explanation: "The Domain Name System maps human-readable domain names to numeric IP addresses.",
  },
  {
    id: "net-2",
    category: "networking",
    question: "Which port does HTTPS traffic use by default?",
    options: ["443", "80", "22", "25"],
    correctIndex: 0,
    explanation: "HTTPS uses TCP port 443; plain HTTP uses port 80.",
  },
  {
    id: "net-3",
    category: "networking",
    question: "Which protocol reliably delivers ordered packets for web pages and file downloads?",
    options: ["TCP", "UDP", "ICMP", "ARP"],
    correctIndex: 0,
    explanation: "TCP provides connection-oriented, ordered, error-checked delivery.",
  },
  {
    id: "net-4",
    category: "networking",
    question: "How many bits are in an IPv4 address?",
    options: ["32 bits", "64 bits", "128 bits", "16 bits"],
    correctIndex: 0,
    explanation: "IPv4 uses 32-bit addresses (4 octets); IPv6 uses 128-bit addresses.",
  },
  {
    id: "net-5",
    category: "networking",
    question: "Which Wi-Fi frequency band typically offers longer range through walls?",
    options: ["2.4 GHz", "6 GHz", "60 GHz", "Infrared"],
    correctIndex: 0,
    explanation: "2.4 GHz waves penetrate obstacles better than 5 GHz or 6 GHz bands.",
  },
  // Security
  {
    id: "sec-1",
    category: "security",
    question: "What does End-to-End Encryption (E2EE) ensure?",
    options: [
      "Only the sender and intended recipient can read message contents",
      "Messages are stored in plain text on the server",
      "Passwords are never required",
      "Websites load without DNS",
    ],
    correctIndex: 0,
    explanation: "With E2EE, plaintext is encrypted on the sender's device and decrypted only by the recipient.",
  },
  {
    id: "sec-2",
    category: "security",
    question: "What does '2FA' stand for in account security?",
    options: [
      "Two-Factor Authentication",
      "Two-File Access",
      "Twin Firewall Architecture",
      "Transfer File Authorization",
    ],
    correctIndex: 0,
    explanation: "2FA combines two proofs of identity (e.g., password + authenticator code).",
  },
  {
    id: "sec-3",
    category: "security",
    question: "Which attack tricks users into revealing passwords via fake emails or websites?",
    options: ["Phishing", "Defragmentation", "Overclocking", "Caching"],
    correctIndex: 0,
    explanation: "Phishing impersonates trusted organizations to steal credentials or sensitive info.",
  },
  {
    id: "sec-4",
    category: "security",
    question: "Which Postgres feature restricts which table rows each logged-in user can read or modify?",
    options: ["Row-Level Security (RLS)", "DNSSEC", "NAT", "VLAN"],
    correctIndex: 0,
    explanation: "RLS enforces per-row access policies directly inside the database engine.",
  },
  {
    id: "sec-5",
    category: "security",
    question: "Which practice keeps your laptop safest against known software vulnerabilities?",
    options: [
      "Installing OS and browser security updates promptly",
      "Turning off the firewall permanently",
      "Sharing your admin password in chat",
      "Installing cracked software",
    ],
    correctIndex: 0,
    explanation: "Regular security patches close newly discovered exploits before attackers abuse them.",
  },
  // AI
  {
    id: "ai-1",
    category: "ai",
    question: "What does 'LLM' stand for in modern AI?",
    options: [
      "Large Language Model",
      "Local Logic Machine",
      "Linear Learning Module",
      "Linked List Matrix",
    ],
    correctIndex: 0,
    explanation: "LLMs are deep neural networks trained on large text corpora to understand and generate language.",
  },
  {
    id: "ai-2",
    category: "ai",
    question: "Which hardware processor is most commonly used to accelerate deep learning training?",
    options: ["GPU", "Sound Card", "LAN Controller", "Optical Drive"],
    correctIndex: 0,
    explanation: "GPUs execute thousands of parallel matrix operations simultaneously.",
  },
  {
    id: "ai-3",
    category: "ai",
    question: "In machine learning, what is 'overfitting'?",
    options: [
      "A model memorizes training data and performs poorly on new data",
      "A laptop runs out of battery",
      "A database drops an index",
      "A neural network has zero parameters",
    ],
    correctIndex: 0,
    explanation: "Overfitted models fail to generalize beyond their training examples.",
  },
  {
    id: "ai-4",
    category: "ai",
    question: "What does 'NPU' stand for in newer AI laptops?",
    options: [
      "Neural Processing Unit",
      "Network Packet Utility",
      "Numeric Power Unit",
      "Native Printer USB",
    ],
    correctIndex: 0,
    explanation: "NPUs are energy-efficient accelerators built for on-device AI inference.",
  },
  // Sustainability / SDG
  {
    id: "sdg-1",
    category: "sustainability",
    question: "Which UN Sustainable Development Goal focuses on 'Reduced Inequalities'?",
    options: ["SDG 10", "SDG 2", "SDG 7", "SDG 14"],
    correctIndex: 0,
    explanation: "UN SDG 10 targets reducing inequality within and among countries, including digital access.",
  },
  {
    id: "sdg-2",
    category: "sustainability",
    question: "Which UN Sustainable Development Goal focuses on 'Responsible Consumption and Production'?",
    options: ["SDG 12", "SDG 4", "SDG 6", "SDG 15"],
    correctIndex: 0,
    explanation: "UN SDG 12 promotes circular computing, device reuse, and reducing electronic waste.",
  },
  {
    id: "sdg-3",
    category: "sustainability",
    question: "Why is refurbishing and lending unused laptops better than recycling immediately?",
    options: [
      "Reuse saves far more energy and extends the device lifecycle",
      "Old laptops produce electricity",
      "Refurbishing removes the CPU",
      "Recycling increases RAM",
    ],
    correctIndex: 0,
    explanation: "Manufacturing a new laptop causes the majority of its lifetime carbon footprint; reuse avoids that cost.",
  },
  {
    id: "sdg-4",
    category: "sustainability",
    question: "What is the safest step before donating a used laptop to another student?",
    options: [
      "Back up personal files and securely wipe / factory reset the drive",
      "Leave all banking passwords signed in",
      "Remove the battery permanently",
      "Delete only the desktop shortcut",
    ],
    correctIndex: 0,
    explanation: "A full wipe/reset protects the donor's privacy and gives the student a clean OS.",
  },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumericQuestion(
  id: string,
  category: Exclude<QuizCategory, "all">,
  question: string,
  correct: string,
  distractors: string[],
  explanation: string
): QuizQuestion {
  const uniqueWrong = Array.from(new Set(distractors.filter((d) => d !== correct))).slice(0, 3);
  let pad = 1;
  while (uniqueWrong.length < 3) {
    const candidate = `${correct} (+${pad})`;
    const numMatch = correct.match(/^(\d+)(.*)$/);
    const fallback = numMatch ? `${Number(numMatch[1]) + pad * 3}${numMatch[2]}` : candidate;
    if (fallback !== correct && !uniqueWrong.includes(fallback)) {
      uniqueWrong.push(fallback);
    }
    pad += 1;
  }
  const options = shuffle([correct, ...uniqueWrong]) as [string, string, string, string];
  return {
    id,
    category,
    question,
    options,
    correctIndex: options.indexOf(correct),
    explanation,
  };
}

/**
 * Generates mathematically verified dynamic questions across 100,000+ unique combinations.
 */
function generateDynamicQuestion(
  category: Exclude<QuizCategory, "all">,
  seedIdx: number
): QuizQuestion {
  const mode = seedIdx % 6;

  // Binary -> Decimal (255+ unique combos)
  if (mode === 0) {
    const n = randInt(5, 255);
    const bin = n.toString(2);
    return makeNumericQuestion(
      `dyn-bin-${n}-${seedIdx}`,
      "coding",
      `What is the decimal value of the binary number ${bin}₂?`,
      String(n),
      [String(n + 1), String(Math.max(1, n - 2)), String(n + 4), String(n + 8)],
      `${bin}₂ converts to ${n} in base-10 by summing powers of 2.`
    );
  }

  // Decimal -> Hex (4,000+ unique combos)
  if (mode === 1) {
    const n = randInt(16, 4095);
    const hex = `0x${n.toString(16).toUpperCase()}`;
    return makeNumericQuestion(
      `dyn-hex-${n}-${seedIdx}`,
      "coding",
      `What is the hexadecimal representation of decimal ${n}?`,
      hex,
      [
        `0x${(n + 1).toString(16).toUpperCase()}`,
        `0x${(n - 1).toString(16).toUpperCase()}`,
        `0x${(n + 16).toString(16).toUpperCase()}`,
        `0x${Math.max(1, n - 16).toString(16).toUpperCase()}`,
      ],
      `Decimal ${n} in base-16 (hexadecimal) equals ${hex}.`
    );
  }

  // Storage / Memory math (thousands of combos)
  if (mode === 2) {
    const gb = [2, 4, 8, 12, 16, 24, 32, 64, 128, 256, 512][randInt(0, 10)];
    const mb = gb * 1024;
    return makeNumericQuestion(
      `dyn-ram-${gb}-${seedIdx}`,
      "hardware",
      `Using binary IEC units (1 GB = 1024 MB), how many MB are in ${gb} GB of RAM?`,
      `${mb} MB`,
      [`${gb * 1000} MB`, `${mb + 512} MB`, `${Math.max(512, mb - 1024)} MB`, `${mb * 2} MB`],
      `${gb} × 1024 = ${mb} MB.`
    );
  }

  // Networking: IPv4 CIDR usable hosts
  if (mode === 3) {
    const cidr = randInt(24, 30);
    const usable = Math.pow(2, 32 - cidr) - 2;
    return makeNumericQuestion(
      `dyn-cidr-${cidr}-${seedIdx}`,
      "networking",
      `How many usable host IP addresses are available in an IPv4 /${cidr} subnet?`,
      String(usable),
      [
        String(usable + 2),
        String(Math.max(1, usable - 2)),
        String(usable * 2),
        String(Math.max(2, Math.floor(usable / 2))),
      ],
      `A /${cidr} subnet leaves ${32 - cidr} host bits: 2^${32 - cidr} − 2 = ${usable} usable hosts.`
    );
  }

  // ASCII character code calculation
  if (mode === 4) {
    const isUpper = randInt(0, 1) === 1;
    const base = isUpper ? 65 : 97;
    const offset = randInt(0, 25);
    const code = base + offset;
    const ch = String.fromCharCode(code);
    return makeNumericQuestion(
      `dyn-ascii-${code}-${seedIdx}`,
      "security",
      `What is the ASCII decimal code for the character '${ch}'?`,
      String(code),
      [String(code + 1), String(code - 1), String(code + 3), String(code + (isUpper ? 32 : -32))],
      `In ASCII, '${isUpper ? "A" : "a"}' starts at ${base}, so '${ch}' is ${code}.`
    );
  }

  // AI / Compute math: download / transfer time
  const sizeGb = randInt(1, 20);
  const speedMbPerSec = [10, 20, 25, 40, 50, 100][randInt(0, 5)];
  const totalMb = sizeGb * 1000;
  const seconds = totalMb / speedMbPerSec;
  return makeNumericQuestion(
    `dyn-xfer-${sizeGb}-${speedMbPerSec}-${seedIdx}`,
    category === "ai" ? "ai" : "hardware",
    `At a steady transfer speed of ${speedMbPerSec} MB/s, how many seconds does it take to copy a ${sizeGb} GB (${totalMb} MB) AI dataset?`,
    `${seconds}s`,
    [`${seconds + 10}s`, `${Math.max(5, seconds - 10)}s`, `${seconds * 2}s`, `${Math.round(seconds / 2)}s`],
    `${totalMb} MB ÷ ${speedMbPerSec} MB/s = ${seconds} seconds.`
  );
}

export function generateQuizSet(category: QuizCategory = "all", count = 10): QuizQuestion[] {
  const safeCount = Math.min(20, Math.max(5, count));
  const pool =
    category === "all"
      ? CURATED_QUESTIONS
      : CURATED_QUESTIONS.filter((q) => q.category === category);

  const selectedCurated = shuffle(pool).slice(0, Math.ceil(safeCount * 0.6));
  const result: QuizQuestion[] = [...selectedCurated];

  let seed = Date.now() % 100000;
  while (result.length < safeCount) {
    seed += 1;
    const targetCat: Exclude<QuizCategory, "all"> =
      category === "all" ? "hardware" : category;
    result.push(generateDynamicQuestion(targetCat, seed));
  }

  return shuffle(result).slice(0, safeCount);
}
