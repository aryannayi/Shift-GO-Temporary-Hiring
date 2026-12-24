import { NextResponse } from "next/server";
import { BookingStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

const checkInSchema = z.object({
  otp: z.string().trim().length(6, "OTP must be 6 digits."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole([Role.WORKER]);
    if (!user.workerProfile) {
      throw new ApiError("Worker profile not found.", 404, "PROFILE_NOT_FOUND");
    }

    const { id: bookingId } = await context.params;
    const body = await request.json();
    const { otp } = checkInSchema.parse(body);

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { attendance: true },
    });

    if (!booking) {
      throw new ApiError("Booking not found.", 404, "BOOKING_NOT_FOUND");
    }

    if (booking.workerId !== user.workerProfile.id) {
      throw new ApiError("You can only check in to your own booking.", 403, "FORBIDDEN");
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ApiError(
        `Cannot check in when booking status is ${booking.status}.`,
        409,
        "INVALID_BOOKING_STATUS"
      );
    }

    if (otp !== booking.checkInOtp) {
      throw new ApiError("Invalid check-in OTP.", 400, "INVALID_OTP");
    }

    const now = new Date();

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CHECKED_IN,
        attendance: {
          update: {
            checkInAt: now,
            verifiedByOtp: true,
          },
        },
      },
      include: { attendance: true },
    });

    await logAudit({
      actorId: user.id,
      action: "BOOKING_CHECKED_IN",
      targetType: "Booking",
      targetId: booking.id,
      metadata: { checkInAt: now.toISOString(), verifiedByOtp: true },
    });

    return NextResponse.json({ booking: updated });
  } catch (error) {
    return handleApiError(error, "Failed to check in.");
  }
}
