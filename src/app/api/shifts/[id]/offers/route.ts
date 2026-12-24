import { NextResponse } from "next/server";
import { ApplicationStatus, OfferStatus, Role, ShiftStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit, notifyUser } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

const createOfferSchema = z.object({
  workerId: z.string().trim().min(1),
  expiresInMinutes: z.coerce.number().int().min(5).max(1440).default(30),
  isRescue: z.boolean().optional().default(false),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole([Role.BUSINESS]);
    if (!user.businessProfile) {
      throw new ApiError("Business profile not found.", 404, "PROFILE_NOT_FOUND");
    }

    const { id: shiftId } = await context.params;
    const body = await request.json();
    const { workerId, expiresInMinutes, isRescue } = createOfferSchema.parse(body);

    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
    });

    if (!shift) {
      throw new ApiError("Shift not found.", 404, "SHIFT_NOT_FOUND");
    }

    if (shift.businessId !== user.businessProfile.id) {
      throw new ApiError(
        "You can only send offers for your own shifts.",
        403,
        "FORBIDDEN"
      );
    }

    if (
      shift.status !== ShiftStatus.OPEN &&
      shift.status !== ShiftStatus.RESCUE_ACTIVE
    ) {
      throw new ApiError(
        "Cannot send offers for a shift that is not open.",
        409,
        "SHIFT_NOT_OPEN"
      );
    }

    if (shift.bookedCount >= shift.capacity) {
      throw new ApiError("This shift is already at full capacity.", 409, "SHIFT_FULL");
    }

    const worker = await prisma.workerProfile.findUnique({
      where: { id: workerId },
      include: { user: { select: { id: true, name: true } } },
    });

    if (!worker) {
      throw new ApiError("Worker profile not found.", 404, "WORKER_NOT_FOUND");
    }

    const existingPendingOffer = await prisma.offer.findFirst({
      where: {
        shiftId: shift.id,
        workerId: worker.id,
        status: OfferStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
    });

    if (existingPendingOffer) {
      throw new ApiError(
        "An active pending offer already exists for this worker on this shift.",
        409,
        "OFFER_ALREADY_PENDING"
      );
    }

    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    const offer = await prisma.$transaction(async (tx) => {
      const created = await tx.offer.create({
        data: {
          shiftId: shift.id,
          workerId: worker.id,
          agreedRate: shift.hourlyRate,
          termsVersion: "v1",
          isRescue,
          status: OfferStatus.PENDING,
          expiresAt,
        },
      });

      await tx.application.updateMany({
        where: {
          shiftId: shift.id,
          workerId: worker.id,
          status: ApplicationStatus.APPLIED,
        },
        data: { status: ApplicationStatus.SHORTLISTED },
      });

      return created;
    });

    await Promise.all([
      notifyUser({
        userId: worker.user.id,
        title: isRescue ? "Urgent Rescue Shift Offer" : "New Shift Offer",
        message: `${user.businessProfile.businessName} sent you an offer for "${shift.title}" at ₹${shift.hourlyRate}/hr. Expires in ${expiresInMinutes} mins.`,
        type: isRescue ? "RESCUE_OFFER" : "OFFER_RECEIVED",
      }),
      logAudit({
        actorId: user.id,
        action: "OFFER_SENT",
        targetType: "Offer",
        targetId: offer.id,
        metadata: {
          shiftId: shift.id,
          workerId: worker.id,
          agreedRate: offer.agreedRate.toString(),
          expiresInMinutes,
          isRescue,
        },
      }),
    ]);

    return NextResponse.json({ offer }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to send offer.");
  }
}
