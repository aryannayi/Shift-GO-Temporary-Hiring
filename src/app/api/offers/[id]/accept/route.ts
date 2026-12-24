import { NextResponse } from "next/server";
import { BookingStatus, OfferStatus, Role, ShiftStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit, notifyUser } from "@/lib/audit";
import {
  ApiError,
  computeScheduledHours,
  generateCheckInOtp,
  handleApiError,
} from "@/lib/api";

interface LockedOfferRow {
  id: string;
  shiftId: string;
  workerId: string;
  agreedRate: string | number;
  status: OfferStatus;
  expiresAt: Date;
}

interface LockedShiftRow {
  id: string;
  businessId: string;
  title: string;
  status: ShiftStatus;
  bookedCount: number;
  capacity: number;
  startAt: Date;
  endAt: Date;
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole([Role.WORKER]);
    if (!user.workerProfile) {
      throw new ApiError("Worker profile not found.", 404, "PROFILE_NOT_FOUND");
    }

    const workerId = user.workerProfile.id;
    const { id: offerId } = await context.params;

    const result = await prisma.$transaction(async (tx) => {
      const offerRows = await tx.$queryRaw<LockedOfferRow[]>`
        SELECT id, "shiftId", "workerId", "agreedRate", status, "expiresAt"
        FROM "Offer"
        WHERE id = ${offerId}
        FOR UPDATE
      `;

      const offer = offerRows[0];
      if (!offer) {
        throw new ApiError("Offer not found.", 404, "OFFER_NOT_FOUND");
      }

      if (offer.workerId !== workerId) {
        throw new ApiError("This offer does not belong to you.", 403, "FORBIDDEN");
      }

      const now = new Date();
      if (offer.status !== OfferStatus.PENDING) {
        throw new ApiError(
          `Offer cannot be accepted because its status is ${offer.status}.`,
          409,
          "OFFER_NOT_PENDING"
        );
      }

      if (new Date(offer.expiresAt) <= now) {
        throw new ApiError("This offer has expired.", 409, "OFFER_EXPIRED");
      }

      const shiftRows = await tx.$queryRaw<LockedShiftRow[]>`
        SELECT id, "businessId", title, status, "bookedCount", capacity, "startAt", "endAt"
        FROM "Shift"
        WHERE id = ${offer.shiftId}
        FOR UPDATE
      `;

      const shift = shiftRows[0];
      if (!shift) {
        throw new ApiError("Shift not found.", 404, "SHIFT_NOT_FOUND");
      }

      if (
        shift.status !== ShiftStatus.OPEN &&
        shift.status !== ShiftStatus.RESCUE_ACTIVE
      ) {
        throw new ApiError(
          "This shift is no longer open for booking.",
          409,
          "SHIFT_NOT_OPEN"
        );
      }

      if (shift.bookedCount >= shift.capacity) {
        throw new ApiError(
          "Shift capacity has already been filled.",
          409,
          "SHIFT_FULL"
        );
      }

      const overlappingBooking = await tx.booking.findFirst({
        where: {
          workerId,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
          shift: {
            startAt: { lt: shift.endAt },
            endAt: { gt: shift.startAt },
          },
        },
        include: {
          shift: { select: { title: true, startAt: true, endAt: true } },
        },
      });

      if (overlappingBooking) {
        throw new ApiError(
          `You already have an overlapping booking ("${overlappingBooking.shift.title}").`,
          409,
          "BOOKING_TIME_CONFLICT"
        );
      }

      const existingShiftBooking = await tx.booking.findUnique({
        where: {
          shiftId_workerId: {
            shiftId: shift.id,
            workerId,
          },
        },
      });

      if (existingShiftBooking) {
        throw new ApiError(
          "You already have a booking record for this shift.",
          409,
          "ALREADY_BOOKED"
        );
      }

      await tx.offer.update({
        where: { id: offer.id },
        data: {
          status: OfferStatus.ACCEPTED,
          respondedAt: now,
        },
      });

      const checkInOtp = generateCheckInOtp();
      const scheduledHours = computeScheduledHours(
        new Date(shift.startAt),
        new Date(shift.endAt)
      );

      const booking = await tx.booking.create({
        data: {
          shiftId: shift.id,
          workerId,
          sourceOfferId: offer.id,
          status: BookingStatus.CONFIRMED,
          checkInOtp,
          confirmedAt: now,
          attendance: {
            create: {
              scheduledHours,
              extraHoursProposed: 0,
              extraHoursApproved: false,
              verifiedByOtp: false,
            },
          },
        },
        include: {
          attendance: true,
        },
      });

      const nextBookedCount = shift.bookedCount + 1;
      const nextShiftStatus =
        nextBookedCount >= shift.capacity ? ShiftStatus.FILLED : shift.status;

      await tx.shift.update({
        where: { id: shift.id },
        data: {
          bookedCount: nextBookedCount,
          status: nextShiftStatus,
        },
      });

      const business = await tx.businessProfile.findUniqueOrThrow({
        where: { id: shift.businessId },
        select: { userId: true, businessName: true },
      });

      return {
        booking,
        shiftTitle: shift.title,
        shiftId: shift.id,
        businessUserId: business.userId,
        nextShiftStatus,
      };
    });

    await Promise.all([
      notifyUser({
        userId: result.businessUserId,
        title: "Shift Booking Confirmed",
        message: `${user.name} accepted your offer for "${result.shiftTitle}".`,
        type: "BOOKING_CONFIRMED",
      }),
      logAudit({
        actorId: user.id,
        action: "OFFER_ACCEPTED_BOOKING_CONFIRMED",
        targetType: "Booking",
        targetId: result.booking.id,
        metadata: {
          offerId,
          shiftId: result.shiftId,
          nextShiftStatus: result.nextShiftStatus,
        },
      }),
    ]);

    return NextResponse.json({ booking: result.booking }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to accept offer.");
  }
}
