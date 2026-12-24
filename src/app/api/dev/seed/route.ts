import { NextResponse } from "next/server";
import {
  AccountStatus,
  Role,
  ShiftStatus,
  VerificationStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const DEMO_CREDENTIALS = {
  password: "Password123!",
  admin: "admin@shiftgo.in",
  businesses: ["brewbean@shiftgo.in", "freshmart@shiftgo.in"],
  workers: [
    "kabir@shiftgo.in",
    "neha@shiftgo.in",
    "vikram@shiftgo.in",
    "ananya@shiftgo.in",
  ],
};

function makeShiftWindow(
  baseDate: Date,
  startHour: number,
  durationHours: number
) {
  const startAt = new Date(baseDate);
  startAt.setHours(startHour, 0, 0, 0);
  const endAt = new Date(startAt.getTime() + durationHours * 60 * 60 * 1000);
  return { startAt, endAt };
}

export async function POST() {
  try {
    const existingAdmin = await prisma.user.findFirst({
      where: { role: Role.ADMIN },
      select: { id: true },
    });

    if (existingAdmin) {
      return NextResponse.json(
        {
          alreadySeeded: true,
          seeded: false,
          message: "Demo workspace already loaded.",
          credentials: DEMO_CREDENTIALS,
        },
        { status: 200 }
      );
    }

    // Pre-hash password before opening database transaction
    const demoPasswordHash = await hashPassword(DEMO_CREDENTIALS.password);
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const dayAfter = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const shift1Window = makeShiftWindow(tomorrow, 8, 5);
    const shift2Window = makeShiftWindow(tomorrow, 16, 6);
    const shift3Window = makeShiftWindow(dayAfter, 10, 4);

    const workerSeeds = [
      {
        name: "Kabir Desai",
        email: "kabir@shiftgo.in",
        phone: "9000000201",
        skills: ["Espresso Prep", "Customer Service", "POS Billing"],
        bio: "2 years experience in specialty coffee counters across CG Road.",
        preferredArea: "Navrangpura",
        latitude: 23.038,
        longitude: 72.562,
        rating: 4.8,
        completedJobs: 18,
      },
      {
        name: "Neha Parmar",
        email: "neha@shiftgo.in",
        phone: "9000000202",
        skills: ["POS Billing", "Cash Handling", "Customer Assistance"],
        bio: "Fast and accurate retail cashier comfortable with peak evening rushes.",
        preferredArea: "Satellite",
        latitude: 23.027,
        longitude: 72.518,
        rating: 4.7,
        completedJobs: 14,
      },
      {
        name: "Vikram Solanki",
        email: "vikram@shiftgo.in",
        phone: "9000000203",
        skills: ["Inventory Packing", "Stock Sorting", "Shelf Merchandising"],
        bio: "Reliable warehouse and grocery store operations helper.",
        preferredArea: "Vastrapur",
        latitude: 23.035,
        longitude: 72.529,
        rating: 4.6,
        completedJobs: 11,
      },
      {
        name: "Ananya Joshi",
        email: "ananya@shiftgo.in",
        phone: "9000000204",
        skills: ["Food Prep", "Kitchen Hygiene", "Customer Service"],
        bio: "Hospitality student available for weekend and evening shifts.",
        preferredArea: "Prahlad Nagar",
        latitude: 23.012,
        longitude: 72.509,
        rating: 4.9,
        completedJobs: 9,
      },
    ];

    const result = await prisma.$transaction(
      async (tx) => {
        const [admin, business1User, business2User] = await Promise.all([
          tx.user.upsert({
            where: { phone: "9000000001" },
            update: {},
            create: {
              name: "Aarav Mehta (Admin)",
              email: "admin@shiftgo.in",
              phone: "9000000001",
              passwordHash: demoPasswordHash,
              role: Role.ADMIN,
              status: AccountStatus.ACTIVE,
            },
          }),
          tx.user.upsert({
            where: { phone: "9000000101" },
            update: {},
            create: {
              name: "Rohan Shah",
              email: "brewbean@shiftgo.in",
              phone: "9000000101",
              passwordHash: demoPasswordHash,
              role: Role.BUSINESS,
              status: AccountStatus.ACTIVE,
            },
          }),
          tx.user.upsert({
            where: { phone: "9000000102" },
            update: {},
            create: {
              name: "Priya Patel",
              email: "freshmart@shiftgo.in",
              phone: "9000000102",
              passwordHash: demoPasswordHash,
              role: Role.BUSINESS,
              status: AccountStatus.ACTIVE,
            },
          }),
          ...workerSeeds.map((w) =>
            tx.user.upsert({
              where: { phone: w.phone },
              update: {},
              create: {
                name: w.name,
                email: w.email,
                phone: w.phone,
                passwordHash: demoPasswordHash,
                role: Role.WORKER,
                status: AccountStatus.ACTIVE,
              },
            })
          ),
        ]);

        const workerUsers = await tx.user.findMany({
          where: { phone: { in: workerSeeds.map((w) => w.phone) } },
          select: { id: true, phone: true },
        });
        const workerUserIdByPhone = new Map(
          workerUsers.map((u) => [u.phone, u.id])
        );

        const [b1Profile, b2Profile] = await Promise.all([
          tx.businessProfile.upsert({
            where: { userId: business1User.id },
            update: {},
            create: {
              userId: business1User.id,
              businessName: "Brew & Bean Cafe",
              businessType: "Cafe & Bakery",
              address: "14 CG Road, Near Municipal Market, Navrangpura",
              city: "Ahmedabad",
              area: "Navrangpura",
              latitude: 23.0365,
              longitude: 72.5611,
              gstOrRegNumber: "24AABCB1234F1Z5",
              verificationStatus: VerificationStatus.VERIFIED,
              verifiedAt: now,
            },
          }),
          tx.businessProfile.upsert({
            where: { userId: business2User.id },
            update: {},
            create: {
              userId: business2User.id,
              businessName: "FreshMart Express",
              businessType: "Retail Supermarket",
              address: "Plot 8, Jodhpur Cross Road, Satellite",
              city: "Ahmedabad",
              area: "Satellite",
              latitude: 23.0258,
              longitude: 72.5194,
              gstOrRegNumber: "24AABCF5678G1Z9",
              verificationStatus: VerificationStatus.VERIFIED,
              verifiedAt: now,
            },
          }),
          ...workerSeeds.map((w) => {
            const userId = workerUserIdByPhone.get(w.phone)!;
            return tx.workerProfile.upsert({
              where: { userId },
              update: {},
              create: {
                userId,
                skills: w.skills,
                bio: w.bio,
                preferredArea: w.preferredArea,
                city: "Ahmedabad",
                latitude: w.latitude,
                longitude: w.longitude,
                isAvailable: true,
                rating: w.rating,
                completedJobs: w.completedJobs,
              },
            });
          }),
        ]);

        const existingShiftCount = await tx.shift.count({
          where: { businessId: { in: [b1Profile.id, b2Profile.id] } },
        });

        let shiftsCreated = 0;
        if (existingShiftCount === 0) {
          await tx.shift.createMany({
            data: [
              {
                businessId: b1Profile.id,
                title: "Morning Barista & Counter Lead",
                description:
                  "Handle morning espresso orders, pastry display, and counter POS billing during the 8 AM rush at Brew & Bean Cafe.",
                requiredSkills: ["Espresso Prep", "Customer Service", "POS Billing"],
                locationAddress:
                  "14 CG Road, Near Municipal Market, Navrangpura, Ahmedabad",
                area: "Navrangpura",
                latitude: 23.0365,
                longitude: 72.5611,
                startAt: shift1Window.startAt,
                endAt: shift1Window.endAt,
                hourlyRate: 220,
                capacity: 2,
                bookedCount: 0,
                status: ShiftStatus.OPEN,
                aiDraftUsed: false,
              },
              {
                businessId: b2Profile.id,
                title: "Evening POS Cashier",
                description:
                  "Operate checkout lane 2 during evening grocery peak hours, process UPI/card/cash payments, and assist shoppers.",
                requiredSkills: [
                  "POS Billing",
                  "Cash Handling",
                  "Customer Assistance",
                ],
                locationAddress:
                  "Plot 8, Jodhpur Cross Road, Satellite, Ahmedabad",
                area: "Satellite",
                latitude: 23.0258,
                longitude: 72.5194,
                startAt: shift2Window.startAt,
                endAt: shift2Window.endAt,
                hourlyRate: 200,
                capacity: 2,
                bookedCount: 0,
                status: ShiftStatus.OPEN,
                aiDraftUsed: false,
              },
              {
                businessId: b2Profile.id,
                title: "Express Store Restocking & Packing",
                description:
                  "Unpack morning produce crates, restock aisles, and pack express delivery bags for Satellite store orders.",
                requiredSkills: [
                  "Inventory Packing",
                  "Stock Sorting",
                  "Shelf Merchandising",
                ],
                locationAddress:
                  "Plot 8, Jodhpur Cross Road, Satellite, Ahmedabad",
                area: "Satellite",
                latitude: 23.0258,
                longitude: 72.5194,
                startAt: shift3Window.startAt,
                endAt: shift3Window.endAt,
                hourlyRate: 185,
                capacity: 3,
                bookedCount: 0,
                status: ShiftStatus.OPEN,
                aiDraftUsed: false,
              },
            ],
          });
          shiftsCreated = 3;
        }

        return {
          adminId: admin.id,
          shiftsCreated,
        };
      },
      { maxWait: 15000, timeout: 30000 }
    );

    await logAudit({
      actorId: result.adminId,
      action: "DEV_SEED_COMPLETED",
      targetType: "System",
      targetId: "seed",
      metadata: {
        shiftsCreated: result.shiftsCreated,
        city: "Ahmedabad",
      },
    });

    return NextResponse.json(
      {
        alreadySeeded: false,
        seeded: true,
        message: "Ahmedabad demo accounts and shifts created successfully.",
        credentials: DEMO_CREDENTIALS,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Seed error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to seed demo data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
