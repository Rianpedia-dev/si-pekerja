import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  out: "./drizzle",
  schema: ["./src/db/auth-schema.ts", "./src/db/schema.ts"],
  schemaFilter: ["public", "better_auth"],
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
