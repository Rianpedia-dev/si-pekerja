"use client";

import * as React from "react";
import { SystemStatusView } from "@/components/shared/system-status-view";
import { isLikelyNetworkError } from "@/lib/error-utils";
import "./globals.css";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const [mode, setMode] = React.useState<"offline" | "maintenance">("maintenance");

  React.useEffect(() => {
    console.error("[GlobalError]", error);
    if (isLikelyNetworkError(error)) {
      setMode("offline");
    } else {
      setMode("maintenance");
    }
  }, [error]);

  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : undefined;

  return (
    <html lang="id" className="h-full antialiased">
      <head>
        <title>Pemeliharaan Sistem — SIPEKERJA</title>
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <SystemStatusView
          mode={mode}
          digest={digest || undefined}
          onRetry={() => retry()}
          fullScreen
          homeHref="/login"
        />
      </body>
    </html>
  );
}
