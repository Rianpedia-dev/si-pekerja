export function isOfflineBrowser(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (isOfflineBrowser()) return true;
  if (!(err instanceof Error)) return false;

  const msg = err.message.toLowerCase();
  return (
    err.name === "TypeError" ||
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network request failed") ||
    msg.includes("load failed") ||
    msg.includes("err_internet_disconnected") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("fetch failed")
  );
}

export function toFriendlyActionError(err: unknown): {
  error: string;
  offline: boolean;
} {
  if (isOfflineBrowser() || isLikelyNetworkError(err)) {
    return {
      offline: true,
      error:
        "Koneksi internet sedang terputus. Data Anda aman — silakan periksa jaringan lalu coba lagi.",
    };
  }

  return {
    offline: false,
    error:
      "Sistem sedang dalam pemeliharaan singkat. Silakan coba beberapa saat lagi.",
  };
}

export type SafeActionFailure = {
  ok: false;
  offline: boolean;
  error: string;
};

export async function safeAction<T extends { ok: boolean; error?: string }>(
  fn: () => Promise<T>
): Promise<(T & { offline?: boolean; error?: string }) | SafeActionFailure> {
  if (isOfflineBrowser()) {
    return {
      ok: false,
      offline: true,
      error:
        "Koneksi internet sedang terputus. Perubahan belum dikirim, silakan periksa jaringan Anda.",
    };
  }

  try {
    return await fn();
  } catch (err) {
    const friendly = toFriendlyActionError(err);
    return {
      ok: false,
      offline: friendly.offline,
      error: friendly.error,
    };
  }
}
