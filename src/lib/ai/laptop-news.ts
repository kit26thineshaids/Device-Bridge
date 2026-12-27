import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { isGeminiConfigured, serverEnv } from "@/lib/env.server";

export type LaptopNewsCategory =
  | "launch"
  | "student_tech"
  | "sustainability"
  | "price_drop"
  | "security"
  | "general";

export interface LaptopNewsItem {
  id: string;
  title: string;
  summary: string;
  ai_analysis: string;
  source_name: string;
  source_url: string;
  category: LaptopNewsCategory;
  published_at: string;
  fetched_at: string;
  image_url?: string | null;
}

interface RawRssItem {
  title: string;
  link: string;
  sourceName: string;
  description: string;
  pubDate: string;
}

const RSS_FEEDS = [
  "https://news.google.com/rss/search?q=laptop+release+OR+new+laptop+OR+student+laptop&hl=en-US&gl=US&ceid=US:en",
  "https://news.google.com/rss/search?q=refurbished+laptop+OR+laptop+donation+OR+e-waste+laptop&hl=en-US&gl=US&ceid=US:en",
];

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function stripHtml(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? match[1] : "";
}

function isSafeHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function fetchOuterWorldLaptopNews(maxItems = 12): Promise<RawRssItem[]> {
  const collected: RawRssItem[] = [];
  const seenUrls = new Set<string>();
  const perFeedCap = Math.max(1, Math.ceil(maxItems / RSS_FEEDS.length));

  for (const feedUrl of RSS_FEEDS) {
    let feedCount = 0;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(feedUrl, {
        signal: controller.signal,
        headers: { "User-Agent": "DeviceBridgeNewsBot/1.0" },
        next: { revalidate: 1800 },
      });
      clearTimeout(timeout);
      if (!res.ok) continue;

      const xml = await res.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];

      for (const itemXml of items) {
        const rawTitle = stripHtml(extractTag(itemXml, "title"));
        const rawLink = stripHtml(extractTag(itemXml, "link"));
        const rawSource = stripHtml(extractTag(itemXml, "source"));
        const rawDesc = stripHtml(extractTag(itemXml, "description"));
        const rawDate = stripHtml(extractTag(itemXml, "pubDate"));

        if (!rawTitle || !rawLink || !isSafeHttpsUrl(rawLink)) continue;
        if (seenUrls.has(rawLink)) continue;
        seenUrls.add(rawLink);

        // Google News appends " - Publisher" to title; clean it cleanly
        const sourceName =
          rawSource ||
          (rawTitle.includes(" - ") ? rawTitle.split(" - ").pop()!.trim() : "Tech News");
        const cleanTitle =
          rawSource && rawTitle.endsWith(` - ${rawSource}`)
            ? rawTitle.slice(0, -(` - ${rawSource}`.length)).trim()
            : rawTitle;

        const cleanSummary =
          rawDesc && rawDesc.length > 20 && rawDesc !== cleanTitle
            ? rawDesc.slice(0, 280)
            : `Reported by ${sourceName}. Open the article for full coverage and specifications.`;

        collected.push({
          title: cleanTitle.slice(0, 220),
          link: rawLink,
          sourceName: sourceName.slice(0, 80),
          description: cleanSummary,
          pubDate: rawDate,
        });
        feedCount += 1;

        if (feedCount >= perFeedCap || collected.length >= maxItems) break;
      }
    } catch {
      // Skip failing feed and continue with remaining feeds
    }
    if (collected.length >= maxItems) break;
  }

  return collected;
}

function classifyRuleBased(item: RawRssItem): {
  category: LaptopNewsCategory;
  aiAnalysis: string;
} {
  const hay = `${item.title} ${item.description}`.toLowerCase();

  if (/security|vulnerability|patch|bios|firmware|breach|malware|exploit|zero-day/.test(hay)) {
    return {
      category: "security",
      aiAnalysis:
        "AI Safety Bot: Security-related update. Students and donors using similar hardware should install the latest OS/firmware updates right away.",
    };
  }
  if (/refurbish|donat|e-waste|recycl|repair|sustainab|circular|right to repair/.test(hay)) {
    return {
      category: "sustainability",
      aiAnalysis:
        "AI Impact Bot: Directly supports UN SDG 12 (circular computing) — extending laptop lifecycles lowers e-waste and boosts affordable student access.",
    };
  }
  if (/deal|discount|price|cheap|budget|affordable|sale|under \$|under rs|₹/.test(hay)) {
    return {
      category: "price_drop",
      aiAnalysis:
        "AI Value Bot: Helpful pricing benchmark for donors and partners comparing budget-friendly student laptops.",
    };
  }
  if (/student|education|college|university|campus|chromebook|school|classroom/.test(hay)) {
    return {
      category: "student_tech",
      aiAnalysis:
        "AI Student Bot: Relevant to campus productivity, battery life, and coursework readiness for college learners.",
    };
  }
  if (/launch|announce|unveil|release|review|chip|intel|amd|ryzen|snapdragon|m4|m5|thinkpad|macbook|dell|hp|asus|lenovo|acer/.test(hay)) {
    return {
      category: "launch",
      aiAnalysis:
        "AI Hardware Bot: New hardware cycle detected — newer launches often increase donations of well-maintained previous-generation laptops.",
    };
  }

  return {
    category: "general",
    aiAnalysis:
      "AI News Bot: Tracked industry update covering the global laptop market and device ecosystem.",
  };
}

export async function analyzeLaptopNewsWithAI(
  rawItems: RawRssItem[]
): Promise<Omit<LaptopNewsItem, "id">[]> {
  const nowIso = new Date().toISOString();
  if (rawItems.length === 0) return [];

  let aiEnriched: Map<number, { category: LaptopNewsCategory; aiAnalysis: string }> = new Map();

  if (isGeminiConfigured()) {
    try {
      const ai = new GoogleGenAI({ apiKey: serverEnv.geminiApiKey });
      const promptItems = rawItems.map((item, idx) => ({
        index: idx,
        title: item.title,
        source: item.sourceName,
        summary: item.description.slice(0, 180),
      }));

      const response = await ai.models.generateContent({
        model: serverEnv.geminiModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: [
                  "You are the Laptop Today AI News Analyst for Device Bridge Platform (a zero-fee student laptop lending/donation initiative).",
                  "For each real laptop news headline below, assign ONE category and write ONE crisp 1-2 sentence AI analysis explaining what it means for students, donors, or sustainable computing (SDG 10 / SDG 12). Do not invent facts.",
                  JSON.stringify(promptItems),
                ].join("\n\n"),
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
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    index: { type: Type.NUMBER },
                    category: {
                      type: Type.STRING,
                      enum: [
                        "launch",
                        "student_tech",
                        "sustainability",
                        "price_drop",
                        "security",
                        "general",
                      ],
                    },
                    aiAnalysis: { type: Type.STRING },
                  },
                  required: ["index", "category", "aiAnalysis"],
                },
              },
            },
            required: ["items"],
          },
        },
      });

      const parsed = JSON.parse(response.text ?? "{}") as {
        items?: Array<{
          index: number;
          category: LaptopNewsCategory;
          aiAnalysis: string;
        }>;
      };
      if (parsed.items) {
        aiEnriched = new Map(
          parsed.items.map((x) => [
            x.index,
            { category: x.category, aiAnalysis: x.aiAnalysis },
          ])
        );
      }
    } catch (err) {
      console.error("Laptop Today Gemini analysis fallback:", err);
    }
  }

  return rawItems.map((item, idx) => {
    const analyzed = aiEnriched.get(idx) ?? classifyRuleBased(item);
    const parsedDate = item.pubDate ? new Date(item.pubDate) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? nowIso
      : parsedDate.toISOString();

    return {
      title: item.title,
      summary: item.description,
      ai_analysis: analyzed.aiAnalysis,
      source_name: item.sourceName,
      source_url: item.link,
      category: analyzed.category,
      published_at: publishedAt,
      fetched_at: nowIso,
      image_url: null,
    };
  });
}
