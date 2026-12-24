import { NextResponse } from "next/server";
import { ApplicationStatus, Role, ShiftStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { explainWorkerMatch } from "@/lib/ai";
import { logAudit, notifyUser } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole([Role.WORKER]);
    if (!user.workerProfile) {
      throw new ApiError("Worker profile not found.", 404, "PROFILE_NOT_FOUND");
    }

    const { id: shiftId } = await context.params;

    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: {
        business: {
          select: { userId: true, businessName: true },
        },
      },
    });

    if (!shift) {
      throw new ApiError("Shift not found.", 404, "SHIFT_NOT_FOUND");
    }

    if (
      shift.status !== ShiftStatus.OPEN &&
      shift.status !== ShiftStatus.RESCUE_ACTIVE
    ) {
      throw new ApiError(
        "This shift is no longer accepting applications.",
        409,
        "SHIFT_NOT_OPEN"
      );
    }

    const existing = await prisma.application.findUnique({
      where: {
        shiftId_workerId: {
          shiftId: shift.id,
          workerId: user.workerProfile.id,
        },
      },
    });

    if (existing) {
      throw new ApiError(
        "You have already applied to this shift.",
        409,
        "ALREADY_APPLIED"
      );
    }

    const match = await explainWorkerMatch({
      shift: {
        title: shift.title,
        requiredSkills: shift.requiredSkills,
        area: shift.area,
        hourlyRate: shift.hourlyRate.toString(),
      },
      worker: {
        name: user.name,
        skills: user.workerProfile.skills,
        preferredArea: user.workerProfile.preferredArea,
        city: user.workerProfile.city,
        rating: user.workerProfile.rating,
        completedJobs: user.workerProfile.completedJobs,
      },
    });

    const application = await prisma.application.create({
      data: {
        shiftId: shift.id,
        workerId: user.workerProfile.id,
        status: ApplicationStatus.APPLIED,
        aiMatchReason: match.reason,
        aiMatchScore: match.score,
      },
    });

    await Promise.all([
      notifyUser({
        userId: shift.business.userId,
        title: "New Shift Application",
        message: `${user.name} applied for "${shift.title}" (${match.score}% match).`,
        type: "APPLICATION_RECEIVED",
      }),
      logAudit({
        actorId: user.id,
        action: "APPLICATION_SUBMITTED",
        targetType: "Application",
        targetId: application.id,
        metadata: {
          shiftId: shift.id,
          matchScore: match.score,
        },
      }),
    ]);

    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to submit application.");
  }
}
