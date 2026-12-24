import { NextResponse } from "next/server";
import { Role, ShiftStatus, VerificationStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireRole } from "@/lib/auth";
import {
  buildFallbackMatchReason,
  computeDeterministicMatchScore,
} from "@/lib/ai";
import { logAudit } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

const createShiftSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(10).max(2000),
    requiredSkills: z.array(z.string().trim().min(1)).min(1),
    locationAddress: z.string().trim().min(5).max(300),
    area: z.string().trim().min(2).max(100),
    latitude: z.number().optional().nullable(),
    longitude: z.number().optional().nullable(),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    hourlyRate: z.coerce.number().positive().max(100000),
    capacity: z.coerce.number().int().min(1).max(100),
    aiDraftUsed: z.boolean().optional().default(false),
  })
  .refine((data) => data.endAt > data.startAt, {
    message: "endAt must be after startAt.",
    path: ["endAt"],
  });

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const areaFilter = searchParams.get("area")?.trim();
    const skillFilter = searchParams.get("skill")?.trim().toLowerCase();
    const queryFilter = searchParams.get("q")?.trim();

    const shifts = await prisma.shift.findMany({
      where: {
        status: { in: [ShiftStatus.OPEN, ShiftStatus.RESCUE_ACTIVE] },
        ...(areaFilter
          ? { area: { contains: areaFilter, mode: "insensitive" } }
          : {}),
        ...(queryFilter
          ? {
              OR: [
                { title: { contains: queryFilter, mode: "insensitive" } },
                { description: { contains: queryFilter, mode: "insensitive" } },
                { area: { contains: queryFilter, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        business: {
          select: {
            id: true,
            businessName: true,
            businessType: true,
            area: true,
            city: true,
            verificationStatus: true,
          },
        },
      },
      orderBy: { startAt: "asc" },
    });

    const filteredShifts = skillFilter
      ? shifts.filter((shift) =>
          shift.requiredSkills.some((s) =>
            s.toLowerCase().includes(skillFilter)
          )
        )
      : shifts;

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== Role.WORKER || !currentUser.workerProfile) {
      return NextResponse.json({ shifts: filteredShifts });
    }

    const workerProfile = currentUser.workerProfile;
    const shiftIds = filteredShifts.map((s) => s.id);

    const [applications, bookings] = await Promise.all([
      prisma.application.findMany({
        where: {
          workerId: workerProfile.id,
          shiftId: { in: shiftIds },
        },
      }),
      prisma.booking.findMany({
        where: {
          workerId: workerProfile.id,
          shiftId: { in: shiftIds },
        },
      }),
    ]);

    const appByShift = new Map(applications.map((a) => [a.shiftId, a]));
    const bookingByShift = new Map(bookings.map((b) => [b.shiftId, b]));

    const enrichedShifts = filteredShifts.map((shift) => {
      const existingApp = appByShift.get(shift.id);
      const existingBooking = bookingByShift.get(shift.id);

      let matchScore = existingApp?.aiMatchScore ?? null;
      let matchReason = existingApp?.aiMatchReason ?? null;

      if (matchScore === null || !matchReason) {
        const matchInput = {
          shift: {
            title: shift.title,
            requiredSkills: shift.requiredSkills,
            area: shift.area,
            hourlyRate: shift.hourlyRate.toString(),
          },
          worker: {
            name: currentUser.name,
            skills: workerProfile.skills,
            preferredArea: workerProfile.preferredArea,
            city: workerProfile.city,
            rating: workerProfile.rating,
            completedJobs: workerProfile.completedJobs,
          },
        };
        const stats = computeDeterministicMatchScore(matchInput);
        matchScore = stats.score;
        matchReason = buildFallbackMatchReason(matchInput, stats);
      }

      return {
        ...shift,
        matchScore,
        matchReason,
        hasApplied: Boolean(existingApp),
        applicationStatus: existingApp?.status ?? null,
        hasBooked: Boolean(existingBooking),
        bookingStatus: existingBooking?.status ?? null,
      };
    });

    return NextResponse.json({ shifts: enrichedShifts });
  } catch (error) {
    return handleApiError(error, "Failed to fetch shifts.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole([Role.BUSINESS]);

    if (!user.businessProfile) {
      throw new ApiError("Business profile not found.", 404, "PROFILE_NOT_FOUND");
    }

    if (user.businessProfile.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ApiError(
        "Your business must be verified by an admin before posting shifts.",
        403,
        "BUSINESS_NOT_VERIFIED"
      );
    }

    const body = await request.json();
    const data = createShiftSchema.parse(body);

    const shift = await prisma.shift.create({
      data: {
        businessId: user.businessProfile.id,
        title: data.title,
        description: data.description,
        requiredSkills: data.requiredSkills,
        locationAddress: data.locationAddress,
        area: data.area,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        startAt: data.startAt,
        endAt: data.endAt,
        hourlyRate: data.hourlyRate,
        capacity: data.capacity,
        bookedCount: 0,
        status: ShiftStatus.OPEN,
        aiDraftUsed: data.aiDraftUsed,
      },
    });

    await logAudit({
      actorId: user.id,
      action: "SHIFT_CREATED",
      targetType: "Shift",
      targetId: shift.id,
      metadata: {
        title: shift.title,
        area: shift.area,
        capacity: shift.capacity,
        hourlyRate: shift.hourlyRate.toString(),
      },
    });

    return NextResponse.json({ shift }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create shift.");
  }
}
