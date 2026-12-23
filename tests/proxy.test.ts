import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy, config } from "@/proxy";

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

  it("melindungi route /pengajuan melalui matcher proxy", () => {
    expect(config.matcher).toContain("/pengajuan/:path*");
  });

  it("melindungi halaman monitoring observer root / dan /data-pekerjaan serta seluruh route internal", async () => {
    expect(config.matcher).toContain("/");
    expect(config.matcher).toContain("/data-pekerjaan/:path*");
    expect(config.matcher).toContain("/dashboard/:path*");
    expect(config.matcher).toContain("/pekerjaan/:path*");
    expect(config.matcher).toContain("/pengajuan/:path*");
    expect(config.matcher).toContain("/notifikasi/:path*");
    expect(config.matcher).toContain("/admin/:path*");
    expect(config.matcher).not.toContain("/login");
    expect(config.matcher).not.toContain("/:path*");

    const rootRes = await proxy(new NextRequest("http://localhost:3000/"));
    expect(rootRes.status).toBe(307);
    expect(rootRes.headers.get("location")).toBe("http://localhost:3000/login");

    const dataRes = await proxy(
      new NextRequest("http://localhost:3000/data-pekerjaan")
    );
    expect(dataRes.status).toBe(307);
    expect(dataRes.headers.get("location")).toBe("http://localhost:3000/login");

    const rootAuthed = await proxy(
      new NextRequest("http://localhost:3000/", {
        headers: { cookie: "better-auth.session_token=valid-token.sig" },
      })
    );
    expect(rootAuthed.status).toBe(200);

    const dataAuthed = await proxy(
      new NextRequest("https://demo-apps-ten.vercel.app/data-pekerjaan", {
        headers: {
          cookie: "__Secure-better-auth.session_token=valid-token.sig",
        },
      })
    );
    expect(dataAuthed.status).toBe(200);
  });
});
