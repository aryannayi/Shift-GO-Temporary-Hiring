import { NextResponse } from "next/server";
import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit, notifyUser } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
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

    const { id: bookingId } = await context.params;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          attendance: true,
          sourceOffer: true,
          earnings: true,
          shift: {
            include: {
              business: {
                select: { userId: true, businessName: true },
              },
            },
          },
        },
      });

      if (!booking) {
        throw new ApiError("Booking not found.", 404, "BOOKING_NOT_FOUND");
      }

      if (booking.workerId !== user.workerProfile!.id) {
        throw new ApiError("You can only check out of your own booking.", 403, "FORBIDDEN");
      }

      if (booking.status !== BookingStatus.CHECKED_IN) {
        throw new ApiError(
          `Cannot check out when booking status is ${booking.status}.`,
          409,
          "INVALID_BOOKING_STATUS"
        );
      }

      if (!booking.attendance) {
        throw new ApiError("Attendance record missing.", 500, "ATTENDANCE_MISSING");
      }

      const scheduledHours = Number(booking.attendance.scheduledHours);
      const agreedRate = Number(booking.sourceOffer.agreedRate);
      const extraHours = booking.attendance.extraHoursApproved
        ? Number(booking.attendance.extraHoursProposed)
        : 0;

      const baseAmount = round2(scheduledHours * agreedRate);
      const extraAmount = round2(extraHours * agreedRate);
      const totalAmount = round2(baseAmount + extraAmount);

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.COMPLETED,
          attendance: {
            update: {
              checkOutAt: now,
            },
          },
          earnings: {
            create: {
              baseAmount,
              extraAmount,
              totalAmount,
              currency: "INR",
              isSimulated: true,
              recordedAt: now,
            },
          },
        },
        include: {
          attendance: true,
          earnings: true,
        },
      });

      await tx.workerProfile.update({
        where: { id: booking.workerId },
        data: {
          completedJobs: { increment: 1 },
        },
      });

      return {
        updatedBooking,
        shiftTitle: booking.shift.title,
        businessUserId: booking.shift.business.userId,
        totalAmount,
      };
    });

    await Promise.all([
      notifyUser({
        userId: user.id,
        title: "Shift Completed & Earnings Recorded",
        message: `You completed "${result.shiftTitle}". Simulated earnings of ₹${result.totalAmount.toFixed(2)} INR have been recorded.`,
        type: "EARNINGS_RECORDED",
      }),
      notifyUser({
        userId: result.businessUserId,
        title: "Worker Checked Out",
        message: `${user.name} completed "${result.shiftTitle}" (total: ₹${result.totalAmount.toFixed(2)} INR).`,
        type: "BOOKING_COMPLETED",
      }),
      logAudit({
        actorId: user.id,
        action: "BOOKING_COMPLETED_EARNINGS_RECORDED",
        targetType: "Booking",
        targetId: result.updatedBooking.id,
        metadata: {
          checkOutAt: now.toISOString(),
          totalAmount: result.totalAmount,
          currency: "INR",
          isSimulated: true,
        },
      }),
    ]);

    return NextResponse.json({ booking: result.updatedBooking });
  } catch (error) {
    return handleApiError(error, "Failed to check out.");
  }
}
