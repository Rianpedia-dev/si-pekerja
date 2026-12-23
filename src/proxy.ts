import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Optimistic redirect di layer proxy tanpa query database ganda.
 * Validasi sesi penuh ke PostgreSQL tetap dijalankan di requireServerSession()
 * pada layout, Server Actions, dan API routes.
 */
export async function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/data-pekerjaan/:path*",
    "/dashboard/:path*",
    "/pekerjaan/:path*",
    "/pengajuan/:path*",
    "/notifikasi/:path*",
    "/admin/:path*",
  ],
};
