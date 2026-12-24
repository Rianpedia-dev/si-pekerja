import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, username } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as authSchema from "@/db/auth-schema";
import { ac, adminRole, observerRole, operatorRole } from "@/lib/permissions";
import { resolveAuthOrigins } from "@/lib/auth-origins";

const authOrigins = resolveAuthOrigins();

export const auth = betterAuth({
  baseURL: {
    allowedHosts: authOrigins.allowedHosts,
    fallback: authOrigins.fallbackUrl,
    protocol: "auto",
  },
  trustedOrigins: authOrigins.trustedOrigins,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schemaName: "better_auth",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  plugins: [
    admin({
      ac,
      roles: {
        admin: adminRole,
        operator: operatorRole,
        observer: observerRole,
      },
      defaultRole: "operator",
      adminRoles: ["admin"],
    }),
    username({
      minUsernameLength: 3,
      maxUsernameLength: 30,
      usernameValidator: (val) => /^[a-z0-9_.]+$/.test(val),
    }),
    nextCookies(),
  ],
});
