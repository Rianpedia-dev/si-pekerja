"use client";

import * as React from "react";
import { SystemStatusView } from "@/components/shared/system-status-view";
import { isLikelyNetworkError } from "@/lib/error-utils";

export default function AppSegmentError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const [mode, setMode] = React.useState<"offline" | "maintenance">("maintenance");

  React.useEffect(() => {
    console.error("[AppSegmentError]", error);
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
    <SystemStatusView
      mode={mode}
      digest={digest || undefined}
      onRetry={() => retry()}
      fullScreen={false}
      homeHref="/dashboard"
    />
  );
}
