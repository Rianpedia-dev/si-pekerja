"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, usernameClient } from "better-auth/client/plugins";
import { ac, adminRole, observerRole, operatorRole } from "@/lib/permissions";

export const authClient = createAuthClient({
  plugins: [
    adminClient({
      ac,
      roles: {
        admin: adminRole,
        operator: operatorRole,
        observer: observerRole,
      },
    }),
    usernameClient(),
  ],
});
