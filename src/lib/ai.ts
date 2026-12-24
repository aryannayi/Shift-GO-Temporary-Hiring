import { GoogleGenAI, Type } from "@google/genai";

const GEMINI_MODEL = "gemini-2.5-flash";
const AI_TIMEOUT_MS = 8000;

export interface GenerateShiftDescriptionInput {
  title: string;
  businessType: string;
  area: string;
  hourlyRate: number;
  durationHours: number;
  notes?: string;
}

export interface GenerateShiftDescriptionResult {
  description: string;
  requiredSkills: string[];
  usedFallback: boolean;
}

export interface ExplainWorkerMatchInput {
  shift: {
    title: string;
    requiredSkills: string[];
    area: string;
    hourlyRate: number | string;
  };
  worker: {
    name?: string;
    skills: string[];
    preferredArea?: string | null;
    city?: string | null;
    rating?: number;
    completedJobs?: number;
  };
}

export interface ExplainWorkerMatchResult {
  score: number;
  reason: string;
  usedFallback: boolean;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.startsWith("replace-with-")) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Gemini request timed out after ${ms}ms`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

function buildFallbackShiftDescription(
  input: GenerateShiftDescriptionInput
): GenerateShiftDescriptionResult {
  const cleanTitle = input.title.trim();
  const cleanArea = input.area.trim();
  const cleanType = input.businessType.trim();
  const notesLine = input.notes?.trim()
    ? ` Key expectations: ${input.notes.trim()}.`
    : "";

  const description = [
    `Seeking a reliable ${cleanTitle} for a ${input.durationHours}-hour shift at our ${cleanType} in ${cleanArea}, Ahmedabad at ₹${input.hourlyRate}/hr.`,
    `Arrive 10 minutes early for check-in OTP verification and brief shift handover.${notesLine}`,
  ].join(" ");

  const lower = `${cleanTitle} ${cleanType} ${input.notes ?? ""}`.toLowerCase();
  const suggested = new Set<string>();

  if (lower.includes("cashier") || lower.includes("pos") || lower.includes("billing")) {
    suggested.add("POS Billing");
    suggested.add("Cash Handling");
  }
  if (lower.includes("barista") || lower.includes("cafe") || lower.includes("coffee")) {
    suggested.add("Espresso Prep");
    suggested.add("Customer Service");
  }
  if (lower.includes("kitchen") || lower.includes("cook") || lower.includes("prep")) {
    suggested.add("Food Prep");
    suggested.add("Kitchen Hygiene");
  }
  if (lower.includes("warehouse") || lower.includes("pack") || lower.includes("inventory")) {
    suggested.add("Inventory Packing");
    suggested.add("Stock Sorting");
  }
  if (lower.includes("retail") || lower.includes("sales") || lower.includes("store")) {
    suggested.add("Customer Assistance");
    suggested.add("Shelf Merchandising");
  }
  if (suggested.size === 0) {
    suggested.add("Customer Service");
    suggested.add("Punctuality");
    suggested.add("Teamwork");
  }

  return {
    description,
    requiredSkills: Array.from(suggested).slice(0, 5),
    usedFallback: true,
  };
}

export async function generateShiftDescription(
  input: GenerateShiftDescriptionInput
): Promise<GenerateShiftDescriptionResult> {
  const client = getGeminiClient();
  if (!client) {
    return buildFallbackShiftDescription(input);
  }

  const prompt = [
    "Draft a concise, practical, human-editable shift description and 3 to 5 short required skills for an on-demand local shift in India.",
    `Title: ${input.title}`,
    `Business Type: ${input.businessType}`,
    `Area: ${input.area}`,
    `Hourly Rate: INR ${input.hourlyRate}`,
    `Duration: ${input.durationHours} hours`,
    input.notes ? `Manager Notes: ${input.notes}` : "Manager Notes: None",
    "Keep description under 60 words, clear and welcoming, with no markdown headings.",
  ].join("\n");

  try {
    const response = await withTimeout(
      client.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              requiredSkills: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ["description", "requiredSkills"],
          },
        },
      }),
      AI_TIMEOUT_MS
    );

    const rawText = response.text?.trim();
    if (!rawText) {
      return buildFallbackShiftDescription(input);
    }

    const parsed = JSON.parse(rawText) as {
      description?: unknown;
      requiredSkills?: unknown;
    };

    if (
      typeof parsed.description !== "string" ||
      !parsed.description.trim() ||
      !Array.isArray(parsed.requiredSkills)
    ) {
      return buildFallbackShiftDescription(input);
    }

    const skills = parsed.requiredSkills
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim())
      .slice(0, 6);

    return {
      description: parsed.description.trim(),
      requiredSkills: skills.length > 0 ? skills : ["Customer Service", "Punctuality"],
      usedFallback: false,
    };
  } catch {
    return buildFallbackShiftDescription(input);
  }
}

export function computeDeterministicMatchScore(
  input: ExplainWorkerMatchInput
): { score: number; matchedSkills: string[]; missingSkills: string[]; areaMatched: boolean } {
  const required = input.shift.requiredSkills.map((s) => s.trim()).filter(Boolean);
  const workerSkillsNorm = new Set(input.worker.skills.map(normalizeToken));

  const matchedSkills = required.filter((skill) =>
    workerSkillsNorm.has(normalizeToken(skill))
  );
  const missingSkills = required.filter(
    (skill) => !workerSkillsNorm.has(normalizeToken(skill))
  );

  // Skill overlap accounts for 70 points, area match 20 points, reliability/experience 10 points.
  const skillScore =
    required.length > 0
      ? Math.round((matchedSkills.length / required.length) * 70)
      : 50;

  const shiftArea = normalizeToken(input.shift.area);
  const preferredArea = input.worker.preferredArea
    ? normalizeToken(input.worker.preferredArea)
    : "";
  const areaMatched =
    preferredArea.length > 0 &&
    (preferredArea === shiftArea ||
      preferredArea.includes(shiftArea) ||
      shiftArea.includes(preferredArea));

  const areaScore = areaMatched ? 20 : 5;
  const completedJobs = input.worker.completedJobs ?? 0;
  const rating = input.worker.rating ?? 0;
  const experienceScore = Math.min(
    10,
    Math.round((completedJobs > 0 ? 4 : 0) + (rating >= 4 ? 6 : rating > 0 ? 3 : 2))
  );

  const score = Math.max(0, Math.min(100, skillScore + areaScore + experienceScore));
  return { score, matchedSkills, missingSkills, areaMatched };
}

export function buildFallbackMatchReason(
  input: ExplainWorkerMatchInput,
  stats: ReturnType<typeof computeDeterministicMatchScore>
): string {
  const skillSummary =
    stats.matchedSkills.length > 0
      ? `Matches ${stats.matchedSkills.length} of ${Math.max(1, input.shift.requiredSkills.length)} required skills (${stats.matchedSkills.join(", ")}).`
      : `Does not list the exact required skills (${input.shift.requiredSkills.join(", ") || "general shift skills"}).`;

  const areaSummary = stats.areaMatched
    ? `Preferred area aligns directly with ${input.shift.area}.`
    : `Preferred area (${input.worker.preferredArea ?? "unspecified"}) differs from ${input.shift.area}, so commute confirmation is recommended.`;

  return `${skillSummary} ${areaSummary}`;
}

export async function explainWorkerMatch(
  input: ExplainWorkerMatchInput
): Promise<ExplainWorkerMatchResult> {
  const stats = computeDeterministicMatchScore(input);
  const client = getGeminiClient();

  if (!client) {
    return {
      score: stats.score,
      reason: buildFallbackMatchReason(input, stats),
      usedFallback: true,
    };
  }

  const prompt = [
    "Write exactly 2 concise plain-English sentences explaining why this worker fits or lacks fit for the shift.",
    `Shift: ${input.shift.title} in ${input.shift.area} (INR ${input.shift.hourlyRate}/hr)`,
    `Required Skills: ${input.shift.requiredSkills.join(", ") || "None specified"}`,
    `Worker Skills: ${input.worker.skills.join(", ") || "None listed"}`,
    `Worker Preferred Area: ${input.worker.preferredArea ?? "Not specified"}`,
    `Worker Completed Jobs: ${input.worker.completedJobs ?? 0}, Rating: ${input.worker.rating ?? 0}`,
    `Computed Match Score: ${stats.score}/100`,
    `Matched Skills: ${stats.matchedSkills.join(", ") || "None"}`,
    `Missing Skills: ${stats.missingSkills.join(", ") || "None"}`,
    "Do not invent facts. Output plain text only (no bullet points or markdown).",
  ].join("\n");

  try {
    const response = await withTimeout(
      client.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
      }),
      AI_TIMEOUT_MS
    );

    const text = response.text?.trim();
    if (!text) {
      return {
        score: stats.score,
        reason: buildFallbackMatchReason(input, stats),
        usedFallback: true,
      };
    }

    return {
      score: stats.score,
      reason: text,
      usedFallback: false,
    };
  } catch {
    return {
      score: stats.score,
      reason: buildFallbackMatchReason(input, stats),
      usedFallback: true,
    };
  }
}
