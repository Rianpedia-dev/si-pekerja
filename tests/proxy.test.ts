import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("Next.js 16 proxy.ts route guard", () => {
  it("redirects unauthenticated requests to /login when session cookie is missing", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("allows requests carrying standard Better Auth session cookie", async () => {
    const res = await proxy(
      new NextRequest("http://localhost:3000/dashboard", {
        headers: { cookie: "better-auth.session_token=valid-token.sig" },
      })
    );
    expect(res.status).toBe(200);
  });

  it("allows requests carrying __Secure- Better Auth session cookie (production HTTPS)", async () => {
    const res = await proxy(
      new NextRequest("https://demo-apps-ten.vercel.app/dashboard", {
        headers: { cookie: "__Secure-better-auth.session_token=valid-token.sig" },
      })
    );
    expect(res.status).toBe(200);
  });
});
