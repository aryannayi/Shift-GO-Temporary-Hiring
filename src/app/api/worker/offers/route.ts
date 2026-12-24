import { NextResponse } from "next/server";
import { OfferStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ApiError, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireRole([Role.WORKER]);
    if (!user.workerProfile) {
      throw new ApiError("Worker profile not found.", 404, "PROFILE_NOT_FOUND");
    }

    const now = new Date();

    await prisma.offer.updateMany({
      where: {
        workerId: user.workerProfile.id,
        status: OfferStatus.PENDING,
        expiresAt: { lt: now },
      },
      data: {
        status: OfferStatus.EXPIRED,
      },
    });

    const offers = await prisma.offer.findMany({
      where: { workerId: user.workerProfile.id },
      include: {
        shift: {
          include: {
            business: {
              select: {
                id: true,
                businessName: true,
                businessType: true,
                area: true,
                city: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ offers });
  } catch (error) {
    return handleApiError(error, "Failed to fetch worker offers.");
  }
}
