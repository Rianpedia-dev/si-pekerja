import * as React from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireServerSession } from "@/lib/auth-server";
import { fetchAuthorizedDatabaseSnapshot } from "@/lib/db-queries";
import { AppStoreProvider } from "@/components/providers/app-store";
import { AppShellClient } from "@/components/layout/app-shell-client";
import { AnimatedLoader } from "@/components/ui/animated-loader-1";

async function AuthenticatedAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireServerSession();
  if (session.user.role === "observer") {
    redirect("/");
  }
  const snapshot = await fetchAuthorizedDatabaseSnapshot(session.user);

  return (
    <AppStoreProvider initialDb={snapshot} initialUser={session.user}>
      <AppShellClient>{children}</AppShellClient>
    </AppStoreProvider>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AnimatedLoader fullScreen />}>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
