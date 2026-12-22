function parseOriginAndHost(rawUrl: string): { origin: string; host: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    return { origin: parsed.origin, host: parsed.host };
  } catch {
    return null;
  }
}

export interface AuthOriginConfig {
  allowedHosts: string[];
  trustedOrigins: string[];
  fallbackUrl: string;
}

/**
 * Menghasilkan daftar host & origin terpercaya untuk Better Auth
 * tanpa wildcard *.vercel.app atau domain demo hardcoded.
 */
export function resolveAuthOrigins(
  env: Record<string, string | undefined> = process.env
): AuthOriginConfig {
  const allowedHosts = new Set<string>();
  const trustedOrigins = new Set<string>();

  const candidates = [
    env.BETTER_AUTH_URL,
    ...(env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",") ?? []),
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const parsed = parseOriginAndHost(candidate);
    if (!parsed) continue;
    allowedHosts.add(parsed.host);
    trustedOrigins.add(parsed.origin);
  }

  const isNonProd = env.NODE_ENV !== "production";
  if (isNonProd || allowedHosts.size === 0) {
    allowedHosts.add("localhost:*");
    allowedHosts.add("127.0.0.1:*");
    trustedOrigins.add("http://localhost:3000");
    trustedOrigins.add("http://127.0.0.1:3000");
  }

  const primary = env.BETTER_AUTH_URL
    ? parseOriginAndHost(env.BETTER_AUTH_URL)?.origin
    : undefined;
  const vercelProd = env.VERCEL_PROJECT_PRODUCTION_URL
    ? parseOriginAndHost(env.VERCEL_PROJECT_PRODUCTION_URL)?.origin
    : undefined;

  return {
    allowedHosts: [...allowedHosts],
    trustedOrigins: [...trustedOrigins],
    fallbackUrl: primary || vercelProd || "http://localhost:3000",
  };
}
