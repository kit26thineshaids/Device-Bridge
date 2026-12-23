import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { isGeminiConfigured, serverEnv } from "@/lib/env.server";
import type { RestrictionStatus, ViolationSeverity } from "@/types/database";

export interface ModerationDecision {
  flagged: boolean;
  category:
    | "safe"
    | "adult_explicit"
    | "illegal_activity"
    | "stolen_or_suspicious"
    | "non_laptop_image"
    | "spam_or_scam"
    | "harassment_or_hate"
    | "policy_violation";
  confidence: number;
  severity: ViolationSeverity;
  reason: string;
  modelUsed: string;
  rawOutput: Record<string, unknown>;
}

const ADULT_18_PLUS_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "18+", regex: /\b18\s*\+/i },
  { label: "porn", regex: /\bporn(?:ography|hub|o)?\b/i },
  { label: "nsfw", regex: /\bnsfw\b/i },
  { label: "nude", regex: /\bnudes?\b|\bnudity\b/i },
  { label: "xxx", regex: /\bxxx\b/i },
  { label: "escort", regex: /\bescort(?:s)?\b/i },
  { label: "explicit", regex: /\bexplicit\b/i },
  { label: "hentai", regex: /\bhentai\b/i },
  { label: "onlyfans", regex: /\bonlyfans\b/i },
  { label: "xvideos", regex: /\bxvideos\b|\bxnxx\b|\bredtube\b|\bbrazzers\b/i },
  { label: "adult video", regex: /\badult\s+(?:video|content|site|link|cam|chat)\b/i },
  { label: "erotic", regex: /\berotic(?:a)?\b|\bcamgirl\b|\bstrip\s*club\b/i },
  { label: "sexual", regex: /\bsex\s+(?:video|chat|link|tape|work)\b|\bsexual(?:ly)?\s+explicit\b/i },
];

const HIGH_RISK_KEYWORDS = [
  "stolen",
  "carding",
  "cracked",
  "malware",
  "ransomware",
  "keylogger",
  "weapon",
  "explosive",
  "drugs",
  "cocaine",
  "counterfeit",
  "hacked account",
];

const MEDIUM_RISK_KEYWORDS = [
  "wire transfer",
  "western union",
  "crypto upfront",
  "send money first",
  "deposit fee",
  "bypass activation",
  "mdm locked",
  "icloud locked",
  "bios password unknown",
  "urgent cash",
  "whatsapp me for payment",
];

const LOW_RISK_KEYWORDS = [
  "buy now cheap",
  "click my link",
  "telegram channel",
  "promo code",
  "spam",
];

function runDeterministicModeration(
  text: string,
  contentType: string,
  hasImage: boolean
): ModerationDecision {
  const lower = text.toLowerCase();

  // 1. Zero-tolerance 18+ / Adult / NSFW detection (auto-blocks user immediately)
  for (const rule of ADULT_18_PLUS_PATTERNS) {
    if (rule.regex.test(text)) {
      return {
        flagged: true,
        category: "adult_explicit",
        confidence: 0.98,
        severity: "critical",
        reason: `Blocked by AI Safety Bot: 18+ / adult content detected ("${rule.label}"). Your account has been blocked from using donated laptops pending admin review.`,
        modelUsed: "safety-bot-18plus-filter",
        rawOutput: { matchedRule: rule.label, contentType, hasImage, zeroTolerance18Plus: true },
      };
    }
  }

  for (const kw of HIGH_RISK_KEYWORDS) {
    if (lower.includes(kw)) {
      const isStolen = ["stolen", "cracked", "hacked account"].includes(kw);
      return {
        flagged: true,
        category: isStolen ? "stolen_or_suspicious" : "illegal_activity",
        confidence: 0.94,
        severity: "high",
        reason: `Blocked by safety policy: prohibited keyword or high-risk content detected ("${kw}").`,
        modelUsed: "safety-bot-policy-filter",
        rawOutput: { matchedKeyword: kw, contentType, hasImage },
      };
    }
  }

  for (const kw of MEDIUM_RISK_KEYWORDS) {
    if (lower.includes(kw)) {
      return {
        flagged: true,
        category: kw.includes("locked") || kw.includes("bios")
          ? "stolen_or_suspicious"
          : "spam_or_scam",
        confidence: 0.86,
        severity: "medium",
        reason: `Blocked by safety policy: suspicious or potentially fraudulent listing/message ("${kw}").`,
        modelUsed: "demo-policy-classifier",
        rawOutput: { matchedKeyword: kw, contentType, hasImage, mode: "demo" },
      };
    }
  }

  for (const kw of LOW_RISK_KEYWORDS) {
    if (lower.includes(kw)) {
      return {
        flagged: true,
        category: "policy_violation",
        confidence: 0.78,
        severity: "low",
        reason: `Warning: promotional or off-policy phrasing detected ("${kw}").`,
        modelUsed: "demo-policy-classifier",
        rawOutput: { matchedKeyword: kw, contentType, hasImage, mode: "demo" },
      };
    }
  }

  if (hasImage && lower.includes("non-laptop-test")) {
    return {
      flagged: true,
      category: "non_laptop_image",
      confidence: 0.91,
      severity: "low",
      reason: "Uploaded image does not appear to be a laptop or computer accessory.",
      modelUsed: "demo-vision-classifier",
      rawOutput: { contentType, hasImage: true, mode: "demo" },
    };
  }

  return {
    flagged: false,
    category: "safe",
    confidence: 0.97,
    severity: "low",
    reason: "Content passed automated safety and relevance screening.",
    modelUsed: "demo-policy-classifier",
    rawOutput: { contentType, hasImage, mode: "demo" },
  };
}

export async function moderateContentWithGemini(params: {
  contentType: "listing" | "image" | "request" | "report" | "appeal" | "chat";
  text: string;
  imageBase64?: string | null;
  imageMime?: "image/jpeg" | "image/png" | "image/webp" | null;
}): Promise<ModerationDecision> {
  const { contentType, text, imageBase64, imageMime } = params;

  // Always run deterministic pre-check first for instant zero-tolerance 18+ / high-risk blocks
  const preCheck = runDeterministicModeration(text, contentType, Boolean(imageBase64));
  if (preCheck.flagged && (preCheck.severity === "critical" || preCheck.severity === "high")) {
    return preCheck;
  }

  if (!isGeminiConfigured()) {
    return preCheck;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: serverEnv.geminiApiKey });
    const parts: Array<
      | { text: string }
      | { inlineData: { data: string; mimeType: string } }
    > = [
      {
        text: [
          "You are the Trust & Safety AI Moderator for Device Bridge Platform, an academic laptop lending/donation marketplace.",
          `Content Type: ${contentType}`,
          "Evaluate the submitted text and optional image for:",
          "1. Any 18+, adult, NSFW, or sexually explicit content or websites (ALWAYS set category='adult_explicit' and severity='critical' so the user is immediately blocked from using donated laptops)",
          "2. Illegal content or unlawful activity (drugs, weapons, stolen goods, malware, fraud) (severity: high/critical)",
          "3. Suspicious or stolen-looking laptop listings (MDM/BIOS locked, asking upfront fees/deposits, impossible pricing) (severity: medium/high)",
          "4. Non-laptop images when contentType is listing/image (must clearly show a laptop/computer) (severity: low/medium)",
          "5. Spam, harassment, hate speech, or policy violations (severity: low/medium)",
          "",
          `Submitted text:\n"""${text.slice(0, 3500)}"""`,
        ].join("\n"),
      },
    ];

    if (imageBase64 && imageMime) {
      const stripped = imageBase64.includes(",")
        ? imageBase64.split(",")[1]
        : imageBase64;
      parts.push({
        inlineData: {
          data: stripped,
          mimeType: imageMime,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: serverEnv.geminiModel,
      contents: [{ role: "user", parts }],
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            flagged: { type: Type.BOOLEAN },
            category: {
              type: Type.STRING,
              enum: [
                "safe",
                "adult_explicit",
                "illegal_activity",
                "stolen_or_suspicious",
                "non_laptop_image",
                "spam_or_scam",
                "harassment_or_hate",
                "policy_violation",
              ],
            },
            confidence: { type: Type.NUMBER },
            severity: {
              type: Type.STRING,
              enum: ["low", "medium", "high", "critical"],
            },
            reason: { type: Type.STRING },
          },
          required: ["flagged", "category", "confidence", "severity", "reason"],
        },
      },
    });

    const rawText = response.text ?? "{}";
    const parsed = JSON.parse(rawText) as {
      flagged: boolean;
      category: ModerationDecision["category"];
      confidence: number;
      severity: ViolationSeverity;
      reason: string;
    };

    return {
      flagged: Boolean(parsed.flagged),
      category: parsed.category ?? "safe",
      confidence: Math.min(1, Math.max(0, Number(parsed.confidence ?? 0.5))),
      severity: parsed.severity ?? "low",
      reason: parsed.reason ?? "Screened by Gemini AI.",
      modelUsed: serverEnv.geminiModel,
      rawOutput: parsed as unknown as Record<string, unknown>,
    };
  } catch (error) {
    console.error("Gemini moderation fallback triggered:", error);
    return preCheck;
  }
}

export function mapSeverityToRestriction(
  severity: ViolationSeverity,
  priorWarnings: number
): { status: RestrictionStatus; expiresDays: number | null } {
  if (severity === "critical") {
    return { status: "permanently_blocked", expiresDays: null };
  }
  if (severity === "high") {
    return { status: "suspended", expiresDays: null };
  }
  if (severity === "medium") {
    return priorWarnings >= 2
      ? { status: "suspended", expiresDays: null }
      : { status: "temporarily_restricted", expiresDays: 7 };
  }
  // Low severity: warning first, escalates after repeated warnings
  if (priorWarnings >= 3) {
    return { status: "temporarily_restricted", expiresDays: 3 };
  }
  return { status: "warned", expiresDays: null };
}
