import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { generateShiftDescription } from "@/lib/ai";
import { handleApiError } from "@/lib/api";

const jobDescriptionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  businessType: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(100),
  hourlyRate: z.coerce.number().positive().max(100000),
  durationHours: z.coerce.number().positive().max(24),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  try {
    await requireRole([Role.BUSINESS]);

    const body = await request.json();
    const parsed = jobDescriptionSchema.parse(body);

    const draft = await generateShiftDescription(parsed);

    return NextResponse.json({
      description: draft.description,
      requiredSkills: draft.requiredSkills,
      usedFallback: draft.usedFallback,
    });
  } catch (error) {
    return handleApiError(error, "Failed to generate job description.");
  }
}
