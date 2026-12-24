"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  SplitLoginCard,
  type SplitLoginResult,
} from "@/components/auth/split-login-card";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { authClient } from "@/lib/auth-client";
import { APP_NAME } from "@/lib/brand";
import { isOfflineBrowser, toFriendlyActionError } from "@/lib/error-utils";
import { getDefaultHomeRoute, normalizeUserRole } from "@/lib/permissions";
import { toast } from "sonner";

const DEMO_ACCOUNTS = [
  { label: "Admin", username: "admin", password: "Password123!" },
  { label: "Operator", username: "operator", password: "Password123!" },
  { label: "Observer", username: "observer", password: "Password123!" },
] as const;

export default function LoginPage() {
  const router = useRouter();

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [redirectPath, setRedirectPath] = React.useState<string>("/dashboard");

  const performSignIn = async (
    targetUsername: string,
    targetPassword: string
  ): Promise<SplitLoginResult> => {
    if (isOfflineBrowser()) {
      return {
        ok: false,
        error:
          "Koneksi internet terputus. Pastikan perangkat terhubung sebelum masuk.",
      };
    }

    const normalized = targetUsername.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,30}$/.test(normalized)) {
      return {
        ok: false,
        error:
          "Username minimal 3 karakter (huruf, angka, titik, atau garis bawah).",
      };
    }

    try {
      const res = await authClient.signIn.username({
        username: normalized,
        password: targetPassword,
      });

      if (res.error) {
        const msg = (res.error.message || "").toLowerCase();
        if (
          msg.includes("invalid") ||
          msg.includes("credential") ||
          msg.includes("password") ||
          msg.includes("username")
        ) {
          return {
            ok: false,
            error: "Username atau kata sandi tidak sesuai.",
          };
        }
        if (msg.includes("banned")) {
          return {
            ok: false,
            error: "Akun Anda sedang dinonaktifkan oleh Administrator.",
          };
        }
        return {
          ok: false,
          error:
            "Layanan sedang dalam pemeliharaan singkat. Silakan coba beberapa saat lagi.",
        };
      }

      const role = normalizeUserRole(
        (res.data?.user as { role?: string | null } | undefined)?.role
      );
      setRedirectPath(getDefaultHomeRoute(role));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: toFriendlyActionError(err).error,
      };
    }
  };

  const handleSuccess = React.useCallback(() => {
    toast.success("Berhasil masuk.");
    router.push(redirectPath);
    router.refresh();
  }, [redirectPath, router]);

  return (
    <div className="login-page relative flex min-h-dvh items-center justify-center bg-transparent px-4 py-16">
      <div className="absolute inset-x-0 top-0 flex items-center justify-end gap-2 px-3 py-2.5 sm:px-6">
        <ThemeToggle />
      </div>

      <SplitLoginCard
        glass
        logo={
          <div className="flex items-center justify-center gap-3">
            <AppLogo size="md" className="shrink-0 shadow-none ring-0" />
            <span className="text-lg font-bold tracking-tight text-foreground">
              {APP_NAME}
            </span>
          </div>
        }
        username={username}
        password={password}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onSubmitLogin={({ username: u, password: p }) => performSignIn(u, p)}
        onSuccess={handleSuccess}
        demoAccounts={DEMO_ACCOUNTS}
      />
    </div>
  );
}
