import { describe, expect, it } from "vitest";
import { resolveAuthOrigins } from "@/lib/auth-origins";

describe("resolveAuthOrigins", () => {
  it("excludes wildcard *.vercel.app and hardcoded demo domain in production", () => {
    const res = resolveAuthOrigins({
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://sipekerja.bgtk.go.id",
      BETTER_AUTH_TRUSTED_ORIGINS: "https://admin.bgtk.go.id",
      VERCEL_PROJECT_PRODUCTION_URL: "sipekerja-prod.vercel.app",
    });

    expect(res.allowedHosts).toContain("sipekerja.bgtk.go.id");
    expect(res.allowedHosts).toContain("admin.bgtk.go.id");
    expect(res.allowedHosts).toContain("sipekerja-prod.vercel.app");
    expect(res.allowedHosts).not.toContain("*.vercel.app");
    expect(res.allowedHosts).not.toContain("demo-apps-ten.vercel.app");
    expect(res.allowedHosts).not.toContain("localhost:*");

    expect(res.trustedOrigins).toContain("https://sipekerja.bgtk.go.id");
    expect(res.trustedOrigins).toContain("https://admin.bgtk.go.id");
    expect(res.trustedOrigins).not.toContain("https://*.vercel.app");
    expect(res.trustedOrigins).not.toContain("https://demo-apps-ten.vercel.app");
    expect(res.fallbackUrl).toBe("https://sipekerja.bgtk.go.id");
  });

  it("includes localhost origins in development or when no external host is set", () => {
    const devRes = resolveAuthOrigins({ NODE_ENV: "development" });
    expect(devRes.allowedHosts).toContain("localhost:*");
    expect(devRes.trustedOrigins).toContain("http://localhost:3000");

    const localProdRes = resolveAuthOrigins({ NODE_ENV: "production" });
    expect(localProdRes.allowedHosts).toContain("localhost:*");
    expect(localProdRes.fallbackUrl).toBe("http://localhost:3000");
  });
});
