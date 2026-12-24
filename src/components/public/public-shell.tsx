import * as React from "react";
import { PublicNavbar } from "@/components/public/public-navbar";
import type { UserAccount } from "@/types/domain";

export function PublicShell({
  user,
  children,
}: {
  user: Pick<UserAccount, "name" | "username" | "email" | "role">;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col overflow-x-clip bg-transparent">
      <PublicNavbar user={user} />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
