import { NextResponse } from "next/server";
import { AccountStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sanitizeUser, setSessionCookie, verifyPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Phone or email is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const normalizedInput = {
      identifier:
        typeof body?.identifier === "string"
          ? body.identifier
          : typeof body?.email === "string"
            ? body.email
            : typeof body?.phone === "string"
              ? body.phone
              : "",
      password: typeof body?.password === "string" ? body.password : "",
    };

    const parsed = loginSchema.safeParse(normalizedInput);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid login credentials.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const maybeEmail = identifier.includes("@")
      ? identifier.toLowerCase()
      : undefined;

    const user = await prisma.user.findFirst({
      where: maybeEmail ? { email: maybeEmail } : { phone: identifier },
      include: {
        businessProfile: true,
        workerProfile: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid phone/email or password." },
        { status: 401 }
      );
    }

    if (user.status === AccountStatus.SUSPENDED) {
      return NextResponse.json(
        { error: "Your account is suspended. Please contact support." },
        { status: 403 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid phone/email or password." },
        { status: 401 }
      );
    }

    await setSessionCookie({
      userId: user.id,
      role: user.role,
      status: user.status,
    });

    void logAudit({
      actorId: user.id,
      action: "USER_LOGIN",
      targetType: "User",
      targetId: user.id,
    }).catch(console.error);

    return NextResponse.json({ user: sanitizeUser(user) });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Failed to log in." },
      { status: 500 }
    );
  }
}
