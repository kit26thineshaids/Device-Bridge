import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { isGeminiConfigured, serverEnv } from "@/lib/env.server";
import {
  evaluateSubmissionStatically,
  getSolveBasePoints,
  type ConcreteSolveLanguage,
  type ConcreteSolveLevel,
  type SolveEvaluation,
  type SolveProblem,
} from "@/lib/solve/problems";

export async function generateSolveProblemWithAI(params: {
  language: ConcreteSolveLanguage;
  level: ConcreteSolveLevel;
}): Promise<{ problem: SolveProblem; generator: "gemini-ai" | "procedural-ai" } | null> {
  if (!isGeminiConfigured()) return null;

  try {
    const ai = new GoogleGenAI({ apiKey: serverEnv.geminiApiKey });
    const response = await ai.models.generateContent({
      model: serverEnv.geminiModel,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Generate a unique, realistic, engaging coding problem in ${params.language.toUpperCase()} classified strictly at the ${params.level.toUpperCase()} level. Return valid JSON matching the schema.`,
            },
          ],
        },
      ],
      config: {
        temperature: 0.9,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
            estimatedMinutes: { type: Type.NUMBER },
            targetComplexity: { type: Type.STRING },
            constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
            testCases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  input: { type: Type.STRING },
                  output: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ["input", "output"],
              },
            },
            starterCode: { type: Type.STRING },
            hint: { type: Type.STRING },
            solutionCode: { type: Type.STRING },
            requiredPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
            aiClassificationNote: { type: Type.STRING },
          },
          required: [
            "title",
            "description",
            "concepts",
            "estimatedMinutes",
            "targetComplexity",
            "constraints",
            "testCases",
            "starterCode",
            "hint",
            "solutionCode",
            "requiredPatterns",
            "aiClassificationNote",
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text ?? "{}") as Partial<SolveProblem>;
    if (!parsed.title || !parsed.description || !parsed.starterCode || !parsed.solutionCode) {
      return null;
    }

    return {
      generator: "gemini-ai",
      problem: {
        id: `ai-${params.language}-${Date.now().toString(36)}`,
        language: params.language,
        level: params.level,
        title: parsed.title,
        description: parsed.description,
        concepts: (parsed.concepts ?? ["Algorithms"]).slice(0, 4),
        estimatedMinutes: Math.min(60, Math.max(5, Math.round(parsed.estimatedMinutes ?? 15))),
        targetComplexity: parsed.targetComplexity ?? "O(n)",
        constraints: (parsed.constraints ?? []).slice(0, 5),
        testCases: (parsed.testCases ?? []).slice(0, 3),
        starterCode: parsed.starterCode,
        hint: parsed.hint ?? "Break the problem down into smaller sub-steps.",
        solutionCode: parsed.solutionCode,
        requiredPatterns: (parsed.requiredPatterns ?? ["return"]).slice(0, 6),
        aiClassificationNote:
          parsed.aiClassificationNote ??
          `AI Classifier: ${params.level.toUpperCase()} challenge in ${params.language}.`,
        basePoints: getSolveBasePoints(params.level),
      },
    };
  } catch (error) {
    console.error("Gemini solve generator fallback:", error);
    return null;
  }
}

export async function reviewSolveSubmission(params: {
  code: string;
  starterCode: string;
  language: ConcreteSolveLanguage;
  level: ConcreteSolveLevel;
  title: string;
  description: string;
  requiredPatterns: string[];
  targetComplexity: string;
}): Promise<SolveEvaluation> {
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
                text: `You are an expert code reviewer. Evaluate this student submission without executing it.
Problem (${params.language}, ${params.level}): ${params.title}
Description: ${params.description}
Target Complexity: ${params.targetComplexity}

Student Code:
\`\`\`${params.language}
${params.code}
\`\`\`

Score 0-100. Set passed=true if the algorithm solves the problem correctly (score >= 70). Also classify the effective skill level demonstrated.`,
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
              passed: { type: Type.BOOLEAN },
              score: { type: Type.NUMBER },
              classifiedLevel: {
                type: Type.STRING,
                enum: ["beginner", "intermediate", "advanced", "expert"],
              },
              timeComplexity: { type: Type.STRING },
              spaceComplexity: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              feedback: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              "passed",
              "score",
              "classifiedLevel",
              "timeComplexity",
              "spaceComplexity",
              "strengths",
              "feedback",
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text ?? "{}") as Partial<SolveEvaluation>;
      if (typeof parsed.passed === "boolean" && typeof parsed.score === "number") {
        const clampedScore = Math.min(100, Math.max(0, Math.round(parsed.score)));
        return {
          passed: parsed.passed && clampedScore >= 70,
          score: clampedScore,
          classifiedLevel: (parsed.classifiedLevel ?? params.level) as ConcreteSolveLevel,
          timeComplexity: parsed.timeComplexity ?? params.targetComplexity,
          spaceComplexity: parsed.spaceComplexity ?? "Estimated",
          strengths: (parsed.strengths ?? []).slice(0, 4),
          feedback: (parsed.feedback ?? []).slice(0, 4),
          analyzer: "gemini-ai",
        };
      }
    } catch (error) {
      console.error("Gemini solve review fallback:", error);
    }
  }

  return evaluateSubmissionStatically(
    params.code,
    params.starterCode,
    params.language,
    params.level,
    params.requiredPatterns,
    params.targetComplexity
  );
}
