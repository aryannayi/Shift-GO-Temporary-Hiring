import { NextResponse } from "next/server";
import { Role, ShiftStatus, VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { handleApiError } from "@/lib/api";

export async function GET() {
  try {
    await requireRole([Role.ADMIN]);

    const [
      pendingBusinesses,
      allBusinesses,
      activeShifts,
      rescueActiveShifts,
      totalBookings,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.businessProfile.findMany({
        where: { verificationStatus: VerificationStatus.PENDING },
        include: {
          user: {
            select: { id: true, name: true, email: true, phone: true, createdAt: true },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.businessProfile.findMany({
        include: {
          user: {
            select: { id: true, name: true, email: true, phone: true, createdAt: true },
          },
        },
        orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
      }),
      prisma.shift.findMany({
        where: {
          status: {
            in: [ShiftStatus.OPEN, ShiftStatus.FILLED, ShiftStatus.IN_PROGRESS],
          },
        },
        include: {
          business: {
            select: { id: true, businessName: true, area: true, city: true },
          },
        },
        orderBy: { startAt: "asc" },
      }),
      prisma.shift.findMany({
        where: { status: ShiftStatus.RESCUE_ACTIVE },
        include: {
          business: {
            select: { id: true, businessName: true, area: true, city: true },
          },
        },
        orderBy: { startAt: "asc" },
      }),
      prisma.booking.count(),
      prisma.auditLog.findMany({
        include: {
          actor: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      pendingBusinesses,
      allBusinesses,
      activeShifts,
      rescueActiveShifts,
      totalBookings,
      recentAuditLogs,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load admin overview.");
  }
}
