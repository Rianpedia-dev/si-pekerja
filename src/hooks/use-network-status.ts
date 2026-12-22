"use client";

import * as React from "react";

export interface NetworkStatus {
  isOnline: boolean;
  wasOffline: boolean;
  checking: boolean;
  checkConnection: () => Promise<boolean>;
}

function subscribeBrowserOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getBrowserOnlineSnapshot() {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

function getBrowserOnlineServerSnapshot() {
  return true;
}

export function useNetworkStatus(): NetworkStatus {
  const browserOnline = React.useSyncExternalStore(
    subscribeBrowserOnline,
    getBrowserOnlineSnapshot,
    getBrowserOnlineServerSnapshot
  );
  const [apiOffline, setApiOffline] = React.useState(false);
  const [everOffline, setEverOffline] = React.useState(false);
  const [checking, setChecking] = React.useState(false);

  const isOnline = browserOnline && !apiOffline;
  const wasOffline = everOffline || !browserOnline;

  const checkConnection = React.useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setApiOffline(true);
      setEverOffline(true);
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
      setApiOffline(!ok);
      if (!ok) setEverOffline(true);
      return ok;
    } catch {
      setApiOffline(true);
      setEverOffline(true);
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      void checkConnection();
    };

    const handleOffline = () => {
      setEverOffline(true);
      setApiOffline(true);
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
