import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { isGeminiConfigured, serverEnv } from "@/lib/env.server";
import type { Laptop } from "@/types/database";

const PLATFORM_FAQ_CONTEXT = `
Device Bridge Platform Facts:
- Built by DEVICE BRIDGE TEAM (Department of CSE & AIDS).
- Supports UN SDG 10 (Reduced Inequalities) and SDG 12 (Responsible Consumption and Production).
- Free for financially struggling college students: zero rental fees or deposits are allowed.
- Lending listings have a return deadline (up to 365 days); Donation listings transfer permanently.
- Private handover details and messages are protected by Web Crypto End-to-End Encryption (ECDH P-256 + AES-GCM).
- All listings, images, requests, reports, and appeals pass AI moderation before publishing.
- Restricted users can submit an appeal on the Safety & Restrictions page (/restrictions).
`;

export async function generateStudentChatReply(params: {
  message: string;
  availableLaptops: Laptop[];
}): Promise<{ reply: string; suggestedLaptopIds: string[]; mode: "gemini" | "demo" }> {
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

  // Grounded Demo Mode chatbot
  const q = message.toLowerCase();
  if (q.includes("donate") || q.includes("lend") || q.includes("donor")) {
    return {
      reply:
        "Donors, faculty, seniors, and IT partners can sign in via the Donor or Faculty portal (/auth/donor or /auth/faculty) and list unused laptops for either Lending or Donation. Every listing is screened by AI moderation before going live, and zero fees are charged.",
      suggestedLaptopIds: [],
      mode: "demo",
    };
  }
  if (q.includes("restrict") || q.includes("ban") || q.includes("appeal") || q.includes("security") || q.includes("encrypt")) {
    return {
      reply:
        "Device Bridge uses AI moderation to block spam, scams, adult/illegal content, and suspicious devices, plus Web Crypto E2EE (ECDH + AES-GCM) for private handover messages. If your account is warned or restricted, you can submit an appeal anytime on /restrictions.",
      suggestedLaptopIds: [],
      mode: "demo",
    };
  }

  const matching = availableLaptops.filter((l) => {
    const text = `${l.brand} ${l.model} ${l.processor} ${l.description} ${l.listing_type}`.toLowerCase();
    if (q.includes("ai") || q.includes("ml") || q.includes("coding") || q.includes("cs") || q.includes("16gb")) {
      return l.ram_gb >= 16 || text.includes("i7") || text.includes("ryzen 7") || text.includes("m1");
    }
    if (q.includes("donat")) return l.listing_type === "donation";
    if (q.includes("lend") || q.includes("borrow")) return l.listing_type === "lending";
    return q.split(/\s+/).some((word) => word.length > 2 && text.includes(word));
  });

  const picks = (matching.length > 0 ? matching : availableLaptops).slice(0, 3);
  if (picks.length === 0) {
    return {
      reply:
        "No laptops are currently marked available in the catalog. Check back soon or contact your department coordinator.",
      suggestedLaptopIds: [],
      mode: "demo",
    };
  }

  const listText = picks
    .map(
      (l) =>
        `• ${l.brand} ${l.model} (${l.processor}, ${l.ram_gb}GB RAM, ${l.storage_gb}GB ${l.storage_type}, ${l.listing_type})`
    )
    .join("\n");

  return {
    reply: `Here are the best currently available matches from our catalog (free of cost for verified students):\n${listText}\n\nOpen the Marketplace to view specs and send a borrow/claim request.`,
    suggestedLaptopIds: picks.map((p) => p.id),
    mode: "demo",
  };
}

export async function recommendLaptopsWithAI(params: {
  course: string;
  workload: string;
  preferType: "any" | "lending" | "donation";
  availableLaptops: Laptop[];
}): Promise<{
  recommendations: Array<{ laptopId: string; matchReason: string; score: number }>;
  mode: "gemini" | "demo";
}> {
  const { course, workload, preferType, availableLaptops } = params;
  const filtered = availableLaptops.filter((l) =>
    preferType === "any" ? true : l.listing_type === preferType
  );

  if (filtered.length === 0) {
    return { recommendations: [], mode: isGeminiConfigured() ? "gemini" : "demo" };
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

  return { recommendations: scored, mode: "demo" };
}
