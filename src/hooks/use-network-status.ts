"use client";

import * as React from "react";

export interface NetworkStatus {
  isOnline: boolean;
  wasOffline: boolean;
  checking: boolean;
  checkConnection: () => Promise<boolean>;
}

export function useNetworkStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = React.useState(true);
  const [wasOffline, setWasOffline] = React.useState(false);
  const [checking, setChecking] = React.useState(false);

  const checkConnection = React.useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
      setWasOffline(true);
      return false;
    }

    setChecking(true);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const res = await fetch("/api/health", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const ok = res.ok;
      setIsOnline(ok);
      if (!ok) setWasOffline(true);
      return ok;
    } catch {
      setIsOnline(false);
      setWasOffline(true);
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    if (navigator.onLine === false) {
      setIsOnline(false);
      setWasOffline(true);
    }

    const handleOnline = () => {
      void checkConnection();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setWasOffline(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [checkConnection]);

  return { isOnline, wasOffline, checking, checkConnection };
}
