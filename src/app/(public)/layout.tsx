import * as React from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PublicShell } from "@/components/public/public-shell";
import { AnimatedLoader } from "@/components/ui/animated-loader-1";
import { requireServerSession } from "@/lib/auth-server";
import { getDefaultHomeRoute } from "@/lib/permissions";

async function AuthenticatedObserverShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireServerSession();
  if (session.user.role !== "observer") {
    redirect(getDefaultHomeRoute(session.user.role));
  }

  return (
    <PublicShell
      user={{
        name: session.user.name,
        username: session.user.username,
        email: session.user.email,
        role: session.user.role,
      }}
    >
      {children}
    </PublicShell>
  );
}

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AnimatedLoader fullScreen />}>
      <AuthenticatedObserverShell>{children}</AuthenticatedObserverShell>
    </Suspense>
  );
}
