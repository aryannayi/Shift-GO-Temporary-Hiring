import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type SessionRole,
} from "@/lib/jwt";

function getRoleDashboard(role: SessionRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "BUSINESS":
      return "/business";
    case "WORKER":
    default:
      return "/worker";
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const session = await verifySessionToken(token);
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  if (session.status === "SUSPENDED") {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("error", "suspended");
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/worker") && session.role !== "WORKER") {
    return NextResponse.redirect(
      new URL(getRoleDashboard(session.role), request.url)
    );
  }

  if (pathname.startsWith("/business") && session.role !== "BUSINESS") {
    return NextResponse.redirect(
      new URL(getRoleDashboard(session.role), request.url)
    );
  }

  if (pathname.startsWith("/admin") && session.role !== "ADMIN") {
    return NextResponse.redirect(
      new URL(getRoleDashboard(session.role), request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/worker/:path*", "/business/:path*", "/admin/:path*"],
};
