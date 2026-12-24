import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { AccountStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/jwt";

export {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
};

export type AuthenticatedUser = Prisma.UserGetPayload<{
  include: {
    businessProfile: true;
    workerProfile: true;
  };
}>;

export class AuthError extends Error {
  public readonly status: 401 | 403;
  public readonly code: string;

  constructor(message: string, status: 401 | 403, code: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function setSessionCookie(payload: SessionPayload): Promise<string> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return token;
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const session = await verifySessionToken(token);
  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      businessProfile: true,
      workerProfile: true,
    },
  });

  if (!user) {
    return null;
  }

  return user;
}

export type SanitizedUser = Omit<AuthenticatedUser, "passwordHash">;

export function sanitizeUser(user: AuthenticatedUser): SanitizedUser {
  const { passwordHash: _removed, ...rest } = user;
  void _removed;
  return rest;
}

export async function requireRole(
  allowedRoles: Role[]
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) {
    throw new AuthError("Authentication required.", 401, "UNAUTHORIZED");
  }

  if (user.status === AccountStatus.SUSPENDED) {
    throw new AuthError(
      "Your account has been suspended. Please contact support.",
      403,
      "ACCOUNT_SUSPENDED"
    );
  }

  if (!allowedRoles.includes(user.role)) {
    throw new AuthError(
      "You do not have permission to perform this action.",
      403,
      "FORBIDDEN"
    );
  }

  return user;
}
