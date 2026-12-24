import { NextResponse } from "next/server";
import { Role, VerificationStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit, notifyUser } from "@/lib/audit";
import { ApiError, handleApiError } from "@/lib/api";

const verifyBusinessSchema = z.object({
  verificationStatus: z.enum(["VERIFIED", "REJECTED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole([Role.ADMIN]);
    const { id: businessId } = await context.params;

    const body = await request.json();
    const { verificationStatus } = verifyBusinessSchema.parse(body);

    const existing = await prisma.businessProfile.findUnique({
      where: { id: businessId },
      select: { id: true, userId: true, businessName: true },
    });

    if (!existing) {
      throw new ApiError("Business profile not found.", 404, "BUSINESS_NOT_FOUND");
    }

    const updated = await prisma.businessProfile.update({
      where: { id: businessId },
      data: {
        verificationStatus: verificationStatus as VerificationStatus,
        verifiedAt: verificationStatus === "VERIFIED" ? new Date() : null,
      },
    });

    await Promise.all([
      notifyUser({
        userId: existing.userId,
        title:
          verificationStatus === "VERIFIED"
            ? "Business Account Verified"
            : "Business Verification Rejected",
        message:
          verificationStatus === "VERIFIED"
            ? `${existing.businessName} is now verified. You can start posting shifts on ShiftGo.`
            : `Verification for ${existing.businessName} was rejected. Please review your registration details.`,
        type: "BUSINESS_VERIFICATION",
      }),
      logAudit({
        actorId: admin.id,
        action: "BUSINESS_VERIFICATION_UPDATED",
        targetType: "BusinessProfile",
        targetId: updated.id,
        metadata: {
          businessName: existing.businessName,
          verificationStatus,
        },
      }),
    ]);

    return NextResponse.json({ businessProfile: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update business verification status.");
  }
}
