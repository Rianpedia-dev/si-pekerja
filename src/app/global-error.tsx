"use client";

import * as React from "react";
import { SystemStatusView } from "@/components/shared/system-status-view";
import { SiteBackground } from "@/components/layout/site-background";
import { isLikelyNetworkError } from "@/lib/error-utils";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.add(d?"dark":"light");r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const mode = isLikelyNetworkError(error) ? "offline" : "maintenance";

  React.useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : undefined;

  return (
    <html lang="id" suppressHydrationWarning className="h-full antialiased">
      <head>
        <title>{`Pemeliharaan Sistem — ${APP_NAME}`}</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-transparent font-sans text-foreground">
        <SiteBackground />
        <div className="relative z-10 flex min-h-svh flex-1 flex-col">
          <SystemStatusView
            mode={mode}
            digest={digest || undefined}
            onRetry={() => retry()}
            fullScreen
            homeHref="/login"
          />
        </div>
      </body>
    </html>
  );
}
