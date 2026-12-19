import * as React from "react";
import { Suspense } from "react";
import { requireServerSession } from "@/lib/auth-server";
import { fetchAuthorizedDatabaseSnapshot } from "@/lib/db-queries";
import { AppStoreProvider } from "@/components/providers/app-store";
import { AppShellClient } from "@/components/layout/app-shell-client";

async function AuthenticatedAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireServerSession();
  const snapshot = await fetchAuthorizedDatabaseSnapshot(session.user);

  return (
    <AppStoreProvider initialDb={snapshot} initialUser={session.user}>
      <AppShellClient>{children}</AppShellClient>
    </AppStoreProvider>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-2">
            <div className="size-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="text-xs text-muted-foreground">Memuat SIPEKERJA…</p>
          </div>
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
