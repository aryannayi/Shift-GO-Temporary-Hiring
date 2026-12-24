import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ApiError, handleApiError } from "@/lib/api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const currentUser = await getCurrentUser();

    const shift = await prisma.shift.findUnique({
      where: { id },
      include: {
        business: {
          select: {
            id: true,
            userId: true,
            businessName: true,
            businessType: true,
            address: true,
            area: true,
            city: true,
            verificationStatus: true,
          },
        },
      },
    });

    if (!shift) {
      throw new ApiError("Shift not found.", 404, "SHIFT_NOT_FOUND");
    }

    const isAdmin = currentUser?.role === Role.ADMIN;
    const isShiftOwner =
      currentUser?.role === Role.BUSINESS &&
      currentUser.businessProfile?.id === shift.businessId;

    if (isAdmin || isShiftOwner) {
      const [applications, offers, bookings] = await Promise.all([
        prisma.application.findMany({
          where: { shiftId: shift.id },
          include: {
            worker: {
              include: {
                user: {
                  select: { id: true, name: true, phone: true, email: true },
                },
              },
            },
          },
          orderBy: [{ aiMatchScore: "desc" }, { appliedAt: "asc" }],
        }),
        prisma.offer.findMany({
          where: { shiftId: shift.id },
          include: {
            worker: {
              include: {
                user: {
                  select: { id: true, name: true, phone: true },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.booking.findMany({
          where: { shiftId: shift.id },
          include: {
            worker: {
              include: {
                user: {
                  select: { id: true, name: true, phone: true },
                },
              },
            },
            attendance: true,
            earnings: true,
          },
          orderBy: { confirmedAt: "desc" },
        }),
      ]);

      return NextResponse.json({
        shift,
        applications,
        offers,
        bookings,
      });
    }

    if (currentUser?.role === Role.WORKER && currentUser.workerProfile) {
      const [myApplication, myOffer, myBooking] = await Promise.all([
        prisma.application.findUnique({
          where: {
            shiftId_workerId: {
              shiftId: shift.id,
              workerId: currentUser.workerProfile.id,
            },
          },
        }),
        prisma.offer.findFirst({
          where: {
            shiftId: shift.id,
            workerId: currentUser.workerProfile.id,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.booking.findUnique({
          where: {
            shiftId_workerId: {
              shiftId: shift.id,
              workerId: currentUser.workerProfile.id,
            },
          },
          include: {
            attendance: true,
            earnings: true,
          },
        }),
      ]);

      return NextResponse.json({
        shift,
        myApplication,
        myOffer,
        myBooking,
      });
    }

    return NextResponse.json({ shift });
  } catch (error) {
    return handleApiError(error, "Failed to fetch shift details.");
  }
}
