import { NextResponse } from "next/server";
import { AccountStatus, Role, VerificationStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, sanitizeUser, setSessionCookie } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const workerRegistrationSchema = z.object({
  role: z.literal("WORKER"),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(6).max(128),
  skills: z.array(z.string().trim().min(1)).default([]),
  bio: z.string().trim().max(500).optional(),
  preferredArea: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(80).default("Ahmedabad"),
});

const businessRegistrationSchema = z.object({
  role: z.literal("BUSINESS"),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(6).max(128),
  businessName: z.string().trim().min(2).max(120),
  businessType: z.string().trim().min(2).max(80),
  address: z.string().trim().min(4).max(250),
  city: z.string().trim().min(2).max(80).default("Ahmedabad"),
  area: z.string().trim().min(2).max(100),
  gstOrRegNumber: z.string().trim().max(50).optional(),
});

const registerSchema = z.discriminatedUnion("role", [
  workerRegistrationSchema,
  businessRegistrationSchema,
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid registration payload.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedEmail =
      data.email && data.email.length > 0 ? data.email.toLowerCase() : null;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: data.phone },
          ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
        ],
      },
      select: { id: true, phone: true, email: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this phone or email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(data.password);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          phone: data.phone,
          email: normalizedEmail,
          passwordHash,
          role: data.role === "BUSINESS" ? Role.BUSINESS : Role.WORKER,
          status: AccountStatus.ACTIVE,
        },
      });

      if (data.role === "WORKER") {
        await tx.workerProfile.create({
          data: {
            userId: user.id,
            skills: data.skills,
            bio: data.bio ?? null,
            preferredArea: data.preferredArea ?? null,
            city: data.city,
          },
        });
      } else {
        await tx.businessProfile.create({
          data: {
            userId: user.id,
            businessName: data.businessName,
            businessType: data.businessType,
            address: data.address,
            city: data.city,
            area: data.area,
            gstOrRegNumber: data.gstOrRegNumber ?? null,
            verificationStatus: VerificationStatus.PENDING,
          },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: {
          businessProfile: true,
          workerProfile: true,
        },
      });
    });

    await logAudit({
      actorId: createdUser.id,
      action: "USER_REGISTERED",
      targetType: "User",
      targetId: createdUser.id,
      metadata: { role: createdUser.role },
    });

    await setSessionCookie({
      userId: createdUser.id,
      role: createdUser.role,
      status: createdUser.status,
    });

    return NextResponse.json(
      { user: sanitizeUser(createdUser) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Failed to register account." },
      { status: 500 }
    );
  }
}
