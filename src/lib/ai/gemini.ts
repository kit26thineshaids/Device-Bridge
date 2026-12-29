import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { isGeminiConfigured, serverEnv } from "@/lib/env.server";
import type { Laptop } from "@/types/database";

const PLATFORM_FAQ_CONTEXT = `
Device Bridge Platform Facts:
- Built by DEVICE BRIDGE TEAM. Contact email: devicebridgekit@gmail.com.
- Supports UN SDG 10 (Reduced Inequalities) and SDG 12 (Responsible Consumption and Production).
- Free for financially struggling college students: zero rental fees or deposits are allowed.
- Student accounts require uploading a Student ID card and admin approval before login.
- Faculty/Senior accounts require uploading a Staff ID card.
- Only approved Donors can publish laptop listings, and every listing requires admin approval before appearing in the Marketplace.
- Lending listings have a return deadline (up to 365 days); overdue borrowers get a 2-day warning message and are automatically blocked if not returned on time. Donation listings transfer permanently.
- Private handover details and messages are protected by Web Crypto End-to-End Encryption (ECDH P-256 + AES-GCM).
- All listings, images, requests, reports, chats, and appeals pass AI moderation (including 18+ safety auto-blocking) before publishing.
- Restricted users can submit an appeal on the Safety & Restrictions page (/restrictions).
- Learning & Coding Arenas (all earn Profile Points and live leaderboards):
  • Laptop Today (/laptop-today): daily world laptop news analyzed by AI bot.
  • Bio Today (/bio-today): daily biology, genetics/CRISPR, vaccine, neuroscience, biotech & ecology news analyzed for life-science students.
  • Bio Debug (/bio-debug): interactive biology lab error simulator (PCR, Punnett, food web, enzyme, buffer pH dilution, clinical diagnosis) + built-in Dilution, Molarity, BMI & Hardy-Weinberg calculators earning Profile Points.
  • Quiz Today (/quiz-today): 100,000+ tech quiz questions (Hardware, Coding, Networking, Security, AI, Green Tech).
  • Debug Today (/debug-today): unlimited buggy programs in Python, JavaScript, C, Java, and SQL.
  • Solve Bridge (/solve-bridge): unlimited coding programs across 9 languages classified by AI level (Beginner, Intermediate, Advanced, Expert).
`;

export async function generateStudentChatReply(params: {
  message: string;
  availableLaptops: Laptop[];
}): Promise<{ reply: string; suggestedLaptopIds: string[]; mode: "gemini" | "builtin" }> {
  const { message, availableLaptops } = params;
  const catalogSummary = availableLaptops
    .slice(0, 12)
    .map(
      (l) =>
        `ID:${l.id} | ${l.brand} ${l.model} | ${l.processor} | ${l.ram_gb}GB RAM | ${l.storage_gb}GB ${l.storage_type} | ${l.condition} | ${l.listing_type} | Location:${l.location ?? "Campus"}`
    )
    .join("\n");

  if (isGeminiConfigured()) {
    try {
      const ai = new GoogleGenAI({ apiKey: serverEnv.geminiApiKey });
      const response = await ai.models.generateContent({
        model: serverEnv.geminiModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `${PLATFORM_FAQ_CONTEXT}\n\nCurrently Available Laptops:\n${catalogSummary || "None currently listed"}\n\nStudent Question: ${message}\n\nRespond concisely, helpfully, and factually using ONLY the platform facts and laptops listed above.`,
              },
            ],
          },
        ],
        config: { temperature: 0.3 },
      });

      const reply =
        response.text?.trim() ||
        "I'm here to help you find an available laptop or explain how Device Bridge works.";
      const mentionedIds = availableLaptops
        .filter((l) => reply.toLowerCase().includes(l.model.toLowerCase()))
        .map((l) => l.id)
        .slice(0, 3);

      return { reply, suggestedLaptopIds: mentionedIds, mode: "gemini" };
    } catch (error) {
      console.error("Gemini chat fallback:", error);
    }
  }

  // Grounded built-in platform assistant (works immediately even without GEMINI_API_KEY)
  const q = message.toLowerCase().trim();

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return {
      reply:
        "Hello! Welcome to Device Bridge Platform. I can help you with:\n• Available laptops & specs (/marketplace)\n• Student / Donor / Faculty registration & approval rules\n• Quiz Today (/quiz-today), Debug Today (/debug-today), Solve Bridge (/solve-bridge), and Laptop Today (/laptop-today)\n• Return deadlines, safety rules & appeals (/restrictions)\n\nWhat would you like to know?",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("contact") || q.includes("email") || q.includes("admin") || q.includes("support")) {
    return {
      reply:
        "You can reach the Device Bridge Admin Team at devicebridgekit@gmail.com. Admins review Student ID approvals, Donor laptop listings, safety reports, 18+ moderation logs, and appeals from the Admin Control Center.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("quiz")) {
    return {
      reply:
        "Visit Quiz Today (/quiz-today) to practice 100,000+ tech questions across Hardware, Coding, Networking, Security, AI, and Green Tech. Score 60%+ to win! Points (+10/correct, +25 win bonus, +15 perfect bonus) are saved directly to your Profile (/profile) and live leaderboard.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("debug") || q.includes("bug")) {
    return {
      reply:
        "Open Debug Today (/debug-today) to fix unlimited generated buggy programs in Python, JavaScript, C, Java, and SQL. Edit the buggy line directly for a +10 bonus or pick a Quick Patch! Earn up to +60 pts per challenge plus a +15 bonus every 3-win streak.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("solve") || q.includes("coding") || q.includes("code") || q.includes("program")) {
    return {
      reply:
        "Head to Solve Bridge (/solve-bridge) to code unlimited programs across 9 languages (Python, JavaScript, TypeScript, Java, C, C++, Go, Rust, SQL) classified by AI level (Beginner +20, Intermediate +35, Advanced +55, Expert +80, plus +10 no-hint bonus & +20 every 3-streak). All points combine on your Profile!",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("bio debug") || q.includes("pcr") || q.includes("punnett") || q.includes("enzyme") || q.includes("molarity") || q.includes("dilution") || q.includes("hardy")) {
    return {
      reply:
        "Open Bio Debug (/bio-debug) to fix PCR protocols, Punnett crosses, food web energy laws, enzyme graphs, buffer pH dilutions, and clinical cases — with built-in C₁V₁ = C₂V₂, Molarity, BMI, and Hardy-Weinberg calculators! All points save directly to your Profile.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("bio") || q.includes("biology") || q.includes("crispr") || q.includes("dna") || q.includes("vaccine") || q.includes("medicine")) {
    return {
      reply:
        "Visit Bio Today (/bio-today) for daily refreshed world news on genetics/CRISPR, vaccines, neuroscience, biotechnology, medical devices, and ecology — with AI Science Notes explaining why each breakthrough matters for students!",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("news") || q.includes("laptop today") || q.includes("today")) {
    return {
      reply:
        "Check out Laptop Today (/laptop-today) for daily world laptop news analyzed by our AI News Bot — covering launches, deals, repairability, and sustainability (UN SDG 12).",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("point") || q.includes("leaderboard") || q.includes("rank") || q.includes("profile")) {
    return {
      reply:
        "You earn Profile Points across all 3 arenas:\n• Quiz Today (/quiz-today)\n• Debug Today (/debug-today)\n• Solve Bridge (/solve-bridge)\n\nView your combined Grand Total, ranks, streaks, and badges anytime on /profile.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("student") || q.includes("register") || q.includes("signup") || q.includes("sign up") || q.includes("id card")) {
    return {
      reply:
        "Students can register at /auth/student by uploading a Student ID card (JPG, PNG, WebP, or PDF up to 5 MB). After registering, an admin reviews and approves your account before you can log in and request laptops. Faculty/Seniors upload a Staff ID card at /auth/faculty.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("donate") || q.includes("lend") || q.includes("donor")) {
    return {
      reply:
        "Only approved Donors can list laptops for Lending or Donation via /auth/donor. Every new listing starts as pending review and requires admin approval + AI moderation before going live. Zero fees or deposits are allowed.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (q.includes("overdue") || q.includes("return") || q.includes("deadline") || q.includes("due")) {
    return {
      reply:
        "Borrowed laptops must be returned on or before the due date. Device Bridge sends an automatic return warning 2 days before the deadline. If a laptop is not returned on time, the borrower's account is automatically blocked and admins are notified.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  if (
    q.includes("restrict") ||
    q.includes("ban") ||
    q.includes("block") ||
    q.includes("appeal") ||
    q.includes("security") ||
    q.includes("encrypt") ||
    q.includes("18+") ||
    q.includes("safe")
  ) {
    return {
      reply:
        "Device Bridge enforces strict safety: AI moderation (including instant 18+ auto-blocking) screens chats, listings, images, requests, reports, and appeals, and private handover messages use Web Crypto End-to-End Encryption (ECDH P-256 + AES-GCM). Open /security to manage keys, verify peer Safety Numbers, back up keys, or use the zero-upload AES-256-GCM vault. If your account is restricted, you can submit an appeal on /restrictions.",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  const matching = availableLaptops.filter((l) => {
    const text = `${l.brand} ${l.model} ${l.processor} ${l.description} ${l.listing_type}`.toLowerCase();
    if (q.includes("ai") || q.includes("ml") || q.includes("data") || q.includes("16gb") || q.includes("heavy")) {
      return l.ram_gb >= 16 || text.includes("i7") || text.includes("ryzen 7") || text.includes("m1") || text.includes("m2");
    }
    if (q.includes("donat")) return l.listing_type === "donation";
    if (q.includes("lend") || q.includes("borrow")) return l.listing_type === "lending";
    return q.split(/\s+/).some((word) => word.length > 2 && text.includes(word));
  });

  const picks = (matching.length > 0 ? matching : availableLaptops).slice(0, 3);
  if (picks.length === 0) {
    return {
      reply:
        "No approved laptops are currently available in the Marketplace. Check back soon, browse Laptop Today (/laptop-today), or practice on Quiz Today (/quiz-today), Debug Today (/debug-today), and Solve Bridge (/solve-bridge)!",
      suggestedLaptopIds: [],
      mode: "builtin",
    };
  }

  const listText = picks
    .map(
      (l) =>
        `• ${l.brand} ${l.model} (${l.processor}, ${l.ram_gb}GB RAM, ${l.storage_gb}GB ${l.storage_type}, ${l.listing_type})`
    )
    .join("\n");

  return {
    reply: `Here are the best currently available matches from our live catalog (zero fees for approved students):\n${listText}\n\nOpen /marketplace to view full specs and send a borrow/claim request.`,
    suggestedLaptopIds: picks.map((p) => p.id),
    mode: "builtin",
  };
}

export async function recommendLaptopsWithAI(params: {
  course: string;
  workload: string;
  preferType: "any" | "lending" | "donation";
  availableLaptops: Laptop[];
}): Promise<{
  recommendations: Array<{ laptopId: string; matchReason: string; score: number }>;
  mode: "gemini" | "builtin";
}> {
  const { course, workload, preferType, availableLaptops } = params;
  const filtered = availableLaptops.filter((l) =>
    preferType === "any" ? true : l.listing_type === preferType
  );

  if (filtered.length === 0) {
    return { recommendations: [], mode: isGeminiConfigured() ? "gemini" : "builtin" };
  }

  if (isGeminiConfigured()) {
    try {
      const ai = new GoogleGenAI({ apiKey: serverEnv.geminiApiKey });
      const list = filtered.map((l) => ({
        id: l.id,
        name: `${l.brand} ${l.model}`,
        processor: l.processor,
        ram_gb: l.ram_gb,
        storage: `${l.storage_gb}GB ${l.storage_type}`,
        condition: l.condition,
        listing_type: l.listing_type,
      }));

      const response = await ai.models.generateContent({
        model: serverEnv.geminiModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Match the top 3 laptops for this student.\nCourse/Major: ${course}\nWorkload: ${workload}\nAvailable Laptops JSON: ${JSON.stringify(list)}`,
              },
            ],
          },
        ],
        config: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    laptopId: { type: Type.STRING },
                    matchReason: { type: Type.STRING },
                    score: { type: Type.NUMBER },
                  },
                  required: ["laptopId", "matchReason", "score"],
                },
              },
            },
            required: ["recommendations"],
          },
        },
      });

      const parsed = JSON.parse(response.text ?? "{}") as {
        recommendations?: Array<{ laptopId: string; matchReason: string; score: number }>;
      };
      if (parsed.recommendations?.length) {
        return {
          recommendations: parsed.recommendations.slice(0, 3),
          mode: "gemini",
        };
      }
    } catch (error) {
      console.error("Gemini recommend fallback:", error);
    }
  }

  const heavyWorkload = /ai|ml|data|cad|video|android|docker|unity|compiler|deep learning/i.test(
    `${course} ${workload}`
  );

  const scored = filtered
    .map((l) => {
      let score = 70;
      if (heavyWorkload && l.ram_gb >= 16) score += 22;
      else if (!heavyWorkload && l.ram_gb >= 8) score += 15;
      if (l.storage_type === "NVMe" || l.storage_type === "SSD") score += 6;
      if (l.condition === "like_new") score += 4;
      const reason = heavyWorkload
        ? `${l.ram_gb}GB RAM and ${l.processor} comfortably handle ${course} builds, IDEs, and ${workload}.`
        : `Reliable ${l.condition.replace("_", " ")} ${l.brand} ${l.model} (${l.ram_gb}GB RAM, ${l.storage_gb}GB ${l.storage_type}) ideal for ${course} coursework.`;
      return { laptopId: l.id, matchReason: reason, score: Math.min(99, score) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return { recommendations: scored, mode: "builtin" };
}
