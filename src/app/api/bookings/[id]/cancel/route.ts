import { NextResponse } from "next/server";
import {
  AccountStatus,
  BookingStatus,
  OfferStatus,
  Role,
  ShiftStatus,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit, notifyUser } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

const cancelBookingSchema = z.object({
  cancelReason: z.string().trim().min(2).max(400).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole([Role.WORKER, Role.BUSINESS]);
    const { id: bookingId } = await context.params;
    const rawBody = await request.json().catch(() => ({}));
    const { cancelReason } = cancelBookingSchema.parse(rawBody);

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          shift: {
            include: {
              business: {
                select: { id: true, userId: true, businessName: true },
              },
            },
          },
          worker: {
            include: {
              user: { select: { id: true, name: true } },
            },
          },
        },
      });

      if (!booking) {
        throw new ApiError("Booking not found.", 404, "BOOKING_NOT_FOUND");
      }

      const isWorkerOwner =
        user.role === Role.WORKER && user.workerProfile?.id === booking.workerId;
      const isBusinessOwner =
        user.role === Role.BUSINESS &&
        user.businessProfile?.id === booking.shift.businessId;

      if (!isWorkerOwner && !isBusinessOwner) {
        throw new ApiError(
          "You do not have permission to cancel this booking.",
          403,
          "FORBIDDEN"
        );
      }

      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new ApiError(
          `Only CONFIRMED bookings can be cancelled (current status: ${booking.status}).`,
          409,
          "BOOKING_NOT_CANCELLABLE"
        );
      }

      const nextBookingStatus = isWorkerOwner
        ? BookingStatus.CANCELLED_BY_WORKER
        : BookingStatus.CANCELLED_BY_BUSINESS;

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: nextBookingStatus,
          cancelledAt: now,
          cancelReason:
            cancelReason ??
            (isWorkerOwner ? "Cancelled by worker" : "Cancelled by business"),
        },
      });

      const shiftStillUpcoming = booking.shift.endAt > now;
      const nextBookedCount = Math.max(0, booking.shift.bookedCount - 1);
      const nextShiftStatus = shiftStillUpcoming
        ? ShiftStatus.RESCUE_ACTIVE
        : booking.shift.status;

      await tx.shift.update({
        where: { id: booking.shiftId },
        data: {
          bookedCount: nextBookedCount,
          status: nextShiftStatus,
        },
      });

      const rescueRecipients: Array<{
        offerId: string;
        workerId: string;
        userId: string;
        name: string;
      }> = [];

      if (shiftStillUpcoming) {
        const excludedOffers = await tx.offer.findMany({
          where: {
            shiftId: booking.shiftId,
            status: { in: [OfferStatus.PENDING, OfferStatus.DECLINED, OfferStatus.ACCEPTED] },
          },
          select: { workerId: true },
        });

        const existingBookings = await tx.booking.findMany({
          where: { shiftId: booking.shiftId },
          select: { workerId: true },
        });

        const excludedWorkerIds = new Set<string>([
          booking.workerId,
          ...excludedOffers.map((o) => o.workerId),
          ...existingBookings.map((b) => b.workerId),
        ]);

        const candidateWorkers = await tx.workerProfile.findMany({
          where: {
            isAvailable: true,
            id: { notIn: Array.from(excludedWorkerIds) },
            user: { status: AccountStatus.ACTIVE },
            OR: [
              { preferredArea: { equals: booking.shift.area, mode: "insensitive" } },
              ...(booking.shift.requiredSkills.length > 0
                ? [{ skills: { hasSome: booking.shift.requiredSkills } }]
                : []),
            ],
          },
          include: {
            user: { select: { id: true, name: true } },
          },
          orderBy: [{ rating: "desc" }, { completedJobs: "desc" }],
          take: 3,
        });

        const rescueExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);

        for (const candidate of candidateWorkers) {
          const rescueOffer = await tx.offer.create({
            data: {
              shiftId: booking.shiftId,
              workerId: candidate.id,
              agreedRate: booking.shift.hourlyRate,
              termsVersion: "v1-rescue",
              isRescue: true,
              status: OfferStatus.PENDING,
              expiresAt: rescueExpiresAt,
            },
          });

          rescueRecipients.push({
            offerId: rescueOffer.id,
            workerId: candidate.id,
            userId: candidate.user.id,
            name: candidate.user.name,
          });
        }
      }

      return {
        updatedBooking,
        booking,
        shiftStillUpcoming,
        rescueRecipients,
        counterpartyUserId: isWorkerOwner
          ? booking.shift.business.userId
          : booking.worker.user.id,
      };
    });

    await Promise.all([
      notifyUser({
        userId: result.counterpartyUserId,
        title: "Shift Booking Cancelled",
        message: `Booking for "${result.booking.shift.title}" was cancelled. Reason: ${result.updatedBooking.cancelReason}`,
        type: "BOOKING_CANCELLED",
      }),
      logAudit({
        actorId: user.id,
        action: "BOOKING_CANCELLED",
        targetType: "Booking",
        targetId: result.updatedBooking.id,
        metadata: {
          status: result.updatedBooking.status,
          cancelReason: result.updatedBooking.cancelReason,
          shiftId: result.booking.shiftId,
        },
      }),
      ...result.rescueRecipients.map((recipient) =>
        notifyUser({
          userId: recipient.userId,
          title: "Urgent Rescue Shift Available!",
          message: `${result.booking.shift.business.businessName} needs immediate cover for "${result.booking.shift.title}" in ${result.booking.shift.area} at ₹${result.booking.shift.hourlyRate}/hr. Offer expires in 15 mins!`,
          type: "RESCUE_OFFER",
        })
      ),
      ...(result.shiftStillUpcoming
        ? [
            logAudit({
              actorId: user.id,
              action: "EMERGENCY_RESCUE_TRIGGERED",
              targetType: "Shift",
              targetId: result.booking.shiftId,
              metadata: {
                cancelledBookingId: result.updatedBooking.id,
                rescueOffersSent: result.rescueRecipients.length,
                recipientWorkerIds: result.rescueRecipients.map((r) => r.workerId),
              },
            }),
          ]
        : []),
    ]);

    return NextResponse.json({
      booking: result.updatedBooking,
      rescueOffersSent: result.rescueRecipients.length,
    });
  } catch (error) {
    return handleApiError(error, "Failed to cancel booking.");
  }
}
