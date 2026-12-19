import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as authSchema from "@/db/auth-schema";
import { ac, adminRole, operatorRole } from "@/lib/permissions";

export const auth = betterAuth({
  baseURL: {
    allowedHosts: [
      "localhost:*",
      "127.0.0.1:*",
      "demo-apps-ten.vercel.app",
      "*.vercel.app",
    ],
    fallback: process.env.BETTER_AUTH_URL || "http://localhost:3000",
    protocol: "auto",
  },
  trustedOrigins: [
    "http://localhost:3000",
    "https://demo-apps-ten.vercel.app",
    "https://*.vercel.app",
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
  ],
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
      },
      defaultRole: "operator",
      adminRoles: ["admin"],
    }),
    nextCookies(),
  ],
});
