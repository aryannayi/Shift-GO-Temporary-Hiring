import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "shiftgo_token";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionRole = "WORKER" | "BUSINESS" | "ADMIN";
export type SessionAccountStatus = "ACTIVE" | "SUSPENDED" | "PENDING";

export interface SessionPayload {
  userId: string;
  role: SessionRole;
  status: SessionAccountStatus;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.startsWith("replace-with-")) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be configured in production.");
    }
    return new TextEncoder().encode("shiftgo-dev-fallback-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    role: payload.role,
    status: payload.status,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.userId !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.status !== "string"
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      role: payload.role as SessionRole,
      status: payload.status as SessionAccountStatus,
    };
  } catch {
    return null;
  }
}
