import { describe, expect, it } from "vitest";
import {
  isDemoFileUrl,
  parseUploadApiResponse,
  withDownloadParam,
} from "@/lib/upload-client";

describe("upload-client helpers", () => {
  it("detects demo/mock URLs", () => {
    expect(isDemoFileUrl(null)).toBe(true);
    expect(isDemoFileUrl("")).toBe(true);
    expect(isDemoFileUrl("#mock-img-1")).toBe(true);
    expect(isDemoFileUrl("/api/files/images/a.png")).toBe(false);
  });

  it("appends download=1 and encoded name only for internal file routes", () => {
    expect(withDownloadParam("/api/files/rab/x.pdf", "RAB Final.pdf")).toBe(
      "/api/files/rab/x.pdf?download=1&name=RAB%20Final.pdf"
    );
    expect(withDownloadParam("/api/public/files/images/x.png", "foto.png")).toBe(
      "/api/public/files/images/x.png?download=1&name=foto.png"
    );
    expect(withDownloadParam("#mock-rab", "x.pdf")).toBe("#mock-rab");
    expect(withDownloadParam("data:image/png;base64,abc", "x.png")).toBe(
      "data:image/png;base64,abc"
    );
  });

  it("handles 413, non-JSON, and JSON responses cleanly", async () => {
    const r413 = new Response("Payload Too Large", { status: 413 });
    expect((await parseUploadApiResponse(r413)).error).toContain("4 MB");

    const rHtml = new Response("<html>Error</html>", {
      status: 500,
      headers: { "content-type": "text/html" },
    });
    expect((await parseUploadApiResponse(rHtml)).error).toBeTruthy();

    const rOk = new Response(JSON.stringify({ fileUrl: "/api/files/a.pdf" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    expect((await parseUploadApiResponse(rOk)).fileUrl).toBe("/api/files/a.pdf");
  });
});
