import { NextResponse } from "next/server";
import { BookingStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit, notifyUser } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

const businessProposeSchema = z.object({
  extraHoursProposed: z.coerce.number().min(0.5).max(4),
});

const workerApproveSchema = z.object({
  approve: z.literal(true),
});

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole([Role.BUSINESS, Role.WORKER]);
    const { id: bookingId } = await context.params;
    const body = await request.json();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        attendance: true,
        sourceOffer: true,
        earnings: true,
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

    if (!booking || !booking.attendance) {
      throw new ApiError("Booking or attendance record not found.", 404, "NOT_FOUND");
    }

    if (user.role === Role.BUSINESS) {
      if (booking.shift.businessId !== user.businessProfile?.id) {
        throw new ApiError("You do not own this shift.", 403, "FORBIDDEN");
      }

      if (
        booking.status !== BookingStatus.CONFIRMED &&
        booking.status !== BookingStatus.CHECKED_IN
      ) {
        throw new ApiError(
          `Cannot propose extra hours when booking status is ${booking.status}.`,
          409,
          "INVALID_BOOKING_STATUS"
        );
      }

      const { extraHoursProposed } = businessProposeSchema.parse(body);

      const attendance = await prisma.attendanceRecord.update({
        where: { id: booking.attendance.id },
        data: {
          extraHoursProposed,
          extraHoursApproved: false,
        },
      });

      await Promise.all([
        notifyUser({
          userId: booking.worker.user.id,
          title: "Extra Hours Proposed",
          message: `${booking.shift.business.businessName} proposed ${extraHoursProposed} extra hour(s) for "${booking.shift.title}". Open your booking to approve.`,
          type: "EXTRA_HOURS_PROPOSED",
        }),
        logAudit({
          actorId: user.id,
          action: "EXTRA_HOURS_PROPOSED",
          targetType: "Booking",
          targetId: booking.id,
          metadata: { extraHoursProposed },
        }),
      ]);

      return NextResponse.json({ attendance });
    }

    // WORKER role
    if (booking.workerId !== user.workerProfile?.id) {
      throw new ApiError("You do not own this booking.", 403, "FORBIDDEN");
    }

    workerApproveSchema.parse(body);

    const proposed = Number(booking.attendance.extraHoursProposed);
    if (proposed <= 0) {
      throw new ApiError(
        "No extra hours have been proposed for this booking.",
        409,
        "NO_EXTRA_HOURS_PROPOSED"
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const attendance = await tx.attendanceRecord.update({
        where: { id: booking.attendance!.id },
        data: { extraHoursApproved: true },
      });

      let earnings = booking.earnings;
      if (earnings) {
        const agreedRate = Number(booking.sourceOffer.agreedRate);
        const baseAmount = Number(earnings.baseAmount);
        const extraAmount = round2(proposed * agreedRate);
        const totalAmount = round2(baseAmount + extraAmount);

        earnings = await tx.earningsRecord.update({
          where: { id: earnings.id },
          data: {
            extraAmount,
            totalAmount,
          },
        });
      }

      return { attendance, earnings };
    });

    await Promise.all([
      notifyUser({
        userId: booking.shift.business.userId,
        title: "Extra Hours Approved",
        message: `${user.name} approved ${proposed} extra hour(s) for "${booking.shift.title}".`,
        type: "EXTRA_HOURS_APPROVED",
      }),
      logAudit({
        actorId: user.id,
        action: "EXTRA_HOURS_APPROVED",
        targetType: "Booking",
        targetId: booking.id,
        metadata: {
          extraHoursApproved: proposed,
          earningsRecalculated: Boolean(result.earnings),
        },
      }),
    ]);

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to process extra hours.");
  }
}
