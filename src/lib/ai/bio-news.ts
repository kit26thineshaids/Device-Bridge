import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { isGeminiConfigured, serverEnv } from "@/lib/env.server";

export type BioNewsCategory =
  | "genetics"
  | "medicine"
  | "neuroscience"
  | "biotech"
  | "ecology"
  | "general";

export interface BioNewsItem {
  id: string;
  title: string;
  summary: string;
  ai_analysis: string;
  source_name: string;
  source_url: string;
  category: BioNewsCategory;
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

const BIO_RSS_FEEDS = [
  "https://news.google.com/rss/search?q=CRISPR+OR+genetics+OR+biotechnology+breakthrough+OR+DNA+research&hl=en-US&gl=US&ceid=US:en",
  "https://news.google.com/rss/search?q=vaccine+research+OR+neuroscience+OR+medical+device+OR+ecology+climate+biology&hl=en-US&gl=US&ceid=US:en",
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

export async function fetchOuterWorldBioNews(maxItems = 12): Promise<RawRssItem[]> {
  const collected: RawRssItem[] = [];
  const seenUrls = new Set<string>();
  const perFeedCap = Math.max(1, Math.ceil(maxItems / BIO_RSS_FEEDS.length));

  for (const feedUrl of BIO_RSS_FEEDS) {
    let feedCount = 0;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(feedUrl, {
        signal: controller.signal,
        headers: { "User-Agent": "DeviceBridgeBioBot/1.0" },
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

        const sourceName =
          rawSource ||
          (rawTitle.includes(" - ") ? rawTitle.split(" - ").pop()!.trim() : "Science News");
        const cleanTitle =
          rawSource && rawTitle.endsWith(` - ${rawSource}`)
            ? rawTitle.slice(0, -(` - ${rawSource}`.length)).trim()
            : rawTitle;

        const cleanSummary =
          rawDesc && rawDesc.length > 20 && rawDesc !== cleanTitle
            ? rawDesc.slice(0, 280)
            : `Reported by ${sourceName}. Open the article for full research findings and methodology.`;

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
      // Skip failing feed and continue
    }
    if (collected.length >= maxItems) break;
  }

  return collected;
}

function classifyBioRuleBased(item: RawRssItem): {
  category: BioNewsCategory;
  aiAnalysis: string;
} {
  const hay = `${item.title} ${item.description}`.toLowerCase();

  if (/crispr|gene|genomic|dna|rna|mrna|mutation|chromosome|heredit/.test(hay)) {
    return {
      category: "genetics",
      aiAnalysis:
        "Why this matters for students: Advances in gene editing and sequencing shape modern labs, bioinformatics coursework, and future biotech careers.",
    };
  }
  if (/brain|neural|neuro|alzheimer|parkinson|synapse|cognit|memory|mental/.test(hay)) {
    return {
      category: "neuroscience",
      aiAnalysis:
        "Why this matters for students: Brain and neural-interface discoveries bridge physiology, psychology, and computational modeling.",
    };
  }
  if (/vaccine|clinical|cancer|antibiotic|therapy|virus|bacteria|hospital|medical device|drug|disease/.test(hay)) {
    return {
      category: "medicine",
      aiAnalysis:
        "Why this matters for students: Connects classroom microbiology, immunology, and anatomy directly to real-world healthcare innovation.",
    };
  }
  if (/ecology|climate|species|forest|ocean|biodivers|carbon|plant|ecosystem|conservation|wildlife/.test(hay)) {
    return {
      category: "ecology",
      aiAnalysis:
        "Why this matters for students: Highlights environmental biology in action — directly linked to UN SDG 13 (Climate Action) and SDG 15 (Life on Land).",
    };
  }
  if (/biotech|protein|enzyme|cell|stem cell|synthetic biology|lab|bioinform|microscop/.test(hay)) {
    return {
      category: "biotech",
      aiAnalysis:
        "Why this matters for students: Great case study for lab reports, research seminars, and understanding modern biotech instruments and software.",
    };
  }

  return {
    category: "general",
    aiAnalysis:
      "Why this matters for students: Stay current with emerging life-science research and interdisciplinary discoveries outside the textbook.",
  };
}

export async function analyzeBioNewsWithAI(
  rawItems: RawRssItem[]
): Promise<Omit<BioNewsItem, "id">[]> {
  const nowIso = new Date().toISOString();
  if (rawItems.length === 0) return [];

  let aiEnriched: Map<number, { category: BioNewsCategory; aiAnalysis: string }> = new Map();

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
                  "You are the Bio Today AI Science Analyst for Device Bridge Platform.",
                  "For each real biology / medical tech news headline below, assign ONE category and write ONE crisp 1-2 sentence AI summary starting with 'Why this matters for students:' explaining its relevance to biology, pre-med, or life-science learners. Do not invent facts.",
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
                        "genetics",
                        "medicine",
                        "neuroscience",
                        "biotech",
                        "ecology",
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
          category: BioNewsCategory;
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
      console.error("Bio Today Gemini analysis fallback:", err);
    }
  }

  return rawItems.map((item, idx) => {
    const analyzed = aiEnriched.get(idx) ?? classifyBioRuleBased(item);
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
