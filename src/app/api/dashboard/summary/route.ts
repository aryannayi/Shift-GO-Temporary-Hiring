import { NextResponse } from "next/server";
import {
  BookingStatus,
  OfferStatus,
  Role,
  ShiftStatus,
  VerificationStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ApiError, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireRole([Role.WORKER, Role.BUSINESS, Role.ADMIN]);

    if (user.role === Role.BUSINESS) {
      if (!user.businessProfile) {
        throw new ApiError("Business profile not found.", 404, "PROFILE_NOT_FOUND");
      }

      const businessId = user.businessProfile.id;

      const [ownedShifts, applicants, activeBookings, rescueShifts, earningsAgg] =
        await Promise.all([
          prisma.shift.findMany({
            where: { businessId },
            include: {
              _count: {
                select: {
                  applications: true,
                  offers: true,
                  bookings: true,
                },
              },
            },
            orderBy: { startAt: "asc" },
          }),
          prisma.application.findMany({
            where: { shift: { businessId } },
            include: {
              shift: { select: { id: true, title: true, area: true, startAt: true } },
              worker: {
                include: {
                  user: { select: { id: true, name: true, phone: true } },
                },
              },
            },
            orderBy: [{ aiMatchScore: "desc" }, { appliedAt: "desc" }],
            take: 25,
          }),
          prisma.booking.findMany({
            where: {
              shift: { businessId },
              status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
            },
            include: {
              shift: {
                select: { id: true, title: true, startAt: true, endAt: true, area: true },
              },
              worker: {
                include: {
                  user: { select: { id: true, name: true, phone: true } },
                },
              },
              attendance: true,
            },
            orderBy: { confirmedAt: "desc" },
          }),
          prisma.shift.findMany({
            where: {
              businessId,
              status: ShiftStatus.RESCUE_ACTIVE,
            },
            include: {
              offers: {
                where: { isRescue: true },
                include: {
                  worker: {
                    include: { user: { select: { id: true, name: true } } },
                  },
                },
              },
            },
          }),
          prisma.earningsRecord.aggregate({
            where: {
              booking: {
                shift: { businessId },
              },
            },
            _sum: { totalAmount: true },
          }),
        ]);

      const simulatedPayoutsIssued = Number(earningsAgg._sum.totalAmount ?? 0);

      return NextResponse.json({
        role: Role.BUSINESS,
        businessProfile: user.businessProfile,
        ownedShifts,
        applicants,
        activeBookings,
        simulatedPayoutsIssued: Math.round(simulatedPayoutsIssued * 100) / 100,
        rescueStatus: {
          rescueActiveCount: rescueShifts.length,
          rescueShifts,
        },
      });
    }

    if (user.role === Role.WORKER) {
      if (!user.workerProfile) {
        throw new ApiError("Worker profile not found.", 404, "PROFILE_NOT_FOUND");
      }

      const workerId = user.workerProfile.id;
      const now = new Date();

      const [, activeBookings, pendingOffers, earningsHistory, nearbyShifts] =
        await Promise.all([
          prisma.offer.updateMany({
            where: {
              workerId,
              status: OfferStatus.PENDING,
              expiresAt: { lt: now },
            },
            data: { status: OfferStatus.EXPIRED },
          }),
          prisma.booking.findMany({
            where: {
              workerId,
              status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
            },
            include: {
              shift: {
                include: {
                  business: {
                    select: {
                      id: true,
                      businessName: true,
                      area: true,
                      address: true,
                    },
                  },
                },
              },
              attendance: true,
            },
            orderBy: { confirmedAt: "desc" },
          }),
          prisma.offer.findMany({
            where: {
              workerId,
              status: OfferStatus.PENDING,
              expiresAt: { gt: now },
            },
            include: {
              shift: {
                include: {
                  business: {
                    select: { id: true, businessName: true, area: true },
                  },
                },
              },
            },
            orderBy: { expiresAt: "asc" },
          }),
          prisma.earningsRecord.findMany({
            where: {
              booking: { workerId },
            },
            include: {
              booking: {
                select: {
                  id: true,
                  shift: {
                    select: {
                      id: true,
                      title: true,
                      area: true,
                      startAt: true,
                      endAt: true,
                    },
                  },
                },
              },
            },
            orderBy: { recordedAt: "desc" },
          }),
          prisma.shift.findMany({
            where: {
              status: { in: [ShiftStatus.OPEN, ShiftStatus.RESCUE_ACTIVE] },
              ...(user.workerProfile.preferredArea
                ? {
                    area: {
                      contains: user.workerProfile.preferredArea,
                      mode: "insensitive",
                    },
                  }
                : {}),
            },
            include: {
              business: {
                select: { id: true, businessName: true, area: true, city: true },
              },
            },
            orderBy: { startAt: "asc" },
            take: 10,
          }),
        ]);

      const totalEarnings = earningsHistory.reduce(
        (sum, rec) => sum + Number(rec.totalAmount),
        0
      );

      return NextResponse.json({
        role: Role.WORKER,
        workerProfile: user.workerProfile,
        activeBookings,
        pendingOffers,
        earningsHistory,
        totalEarnings: Math.round(totalEarnings * 100) / 100,
        nearbyShifts,
      });
    }

    // ADMIN summary
    const [pendingVerifications, openShifts, rescueShifts, totalBookings] =
      await Promise.all([
        prisma.businessProfile.count({
          where: { verificationStatus: VerificationStatus.PENDING },
        }),
        prisma.shift.count({ where: { status: ShiftStatus.OPEN } }),
        prisma.shift.count({ where: { status: ShiftStatus.RESCUE_ACTIVE } }),
        prisma.booking.count(),
      ]);

    return NextResponse.json({
      role: Role.ADMIN,
      pendingVerifications,
      openShifts,
      rescueShifts,
      totalBookings,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load dashboard summary.");
  }
}
