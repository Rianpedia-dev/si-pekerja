import * as React from "react";
import { PublicNavbar } from "@/components/public/public-navbar";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col overflow-x-clip bg-transparent">
      <PublicNavbar />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
