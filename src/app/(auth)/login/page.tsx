"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { APP_NAME, APP_SUBTITLE } from "@/lib/brand";
import { isOfflineBrowser, toFriendlyActionError } from "@/lib/error-utils";
import { getDefaultHomeRoute, normalizeUserRole } from "@/lib/permissions";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const performSignIn = async (targetEmail: string, targetPassword: string) => {
    if (isOfflineBrowser()) {
      setError(
        "Koneksi internet terputus. Pastikan perangkat terhubung ke internet sebelum masuk."
      );
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await authClient.signIn.email({
        email: targetEmail.trim().toLowerCase(),
        password: targetPassword,
      });

      if (res.error) {
        const msg = (res.error.message || "").toLowerCase();
        if (
          msg.includes("invalid") ||
          msg.includes("credential") ||
          msg.includes("password")
        ) {
          setError("Email atau kata sandi tidak sesuai.");
        } else if (msg.includes("banned")) {
          setError("Akun Anda sedang dinonaktifkan oleh Administrator.");
        } else {
          setError(
            "Layanan sedang dalam pemeliharaan singkat. Silakan coba beberapa saat lagi."
          );
        }
        return;
      }

      toast.success("Berhasil masuk.");
      const role = normalizeUserRole(
        (res.data?.user as { role?: string | null } | undefined)?.role
      );
      router.push(getDefaultHomeRoute(role));
      router.refresh();
    } catch (err) {
      setError(toFriendlyActionError(err).error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }
    await performSignIn(email, password);
  };

  return (
    <div className="login-page relative flex min-h-svh items-center justify-center bg-transparent p-4 pt-16">
      <div className="absolute inset-x-0 top-0 flex items-center justify-end gap-2 px-3 py-2.5 sm:px-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm space-y-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <AppLogo size="lg" className="shadow-none ring-0" />
          <h1 className="text-lg font-bold tracking-tight">{APP_NAME}</h1>
          <p className="text-xs text-muted-foreground">{APP_SUBTITLE}</p>
        </div>

        <Card className="login-card">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Masuk</CardTitle>
            <CardDescription className="text-xs">
              Gunakan akun yang terdaftar di sistem.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@arsipku.id"
                  className="h-10 text-base sm:h-9 sm:text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs">
                  Kata Sandi
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    className="h-10 pr-9 text-base sm:h-9 sm:text-sm"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Tampilkan sandi"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="h-10 w-full sm:h-9"
                disabled={loading}
              >
                {loading && (
                  <SquareLoader
                    size="xs"
                    className="mr-2"
                    squareClassName="bg-primary-foreground"
                  />
                )}
                Masuk
              </Button>
            </form>

            <div className="border-t border-border pt-3 space-y-2">
              <p className="text-center text-[11px] text-muted-foreground">
                Akun uji awal (development)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 sm:h-8 text-xs"
                  disabled={loading}
                  onClick={() => {
                    const demoPass = "Password123!";
                    setEmail("admin@sipekerja.go.id");
                    setPassword(demoPass);
                    void performSignIn("admin@sipekerja.go.id", demoPass);
                  }}
                >
                  Admin
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 sm:h-8 text-xs"
                  disabled={loading}
                  onClick={() => {
                    const demoPass = "Password123!";
                    setEmail("operator@sipekerja.go.id");
                    setPassword(demoPass);
                    void performSignIn("operator@sipekerja.go.id", demoPass);
                  }}
                >
                  Operator
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 sm:h-8 text-xs"
                  disabled={loading}
                  onClick={() => {
                    const demoPass = "Password123!";
                    setEmail("observer@sipekerja.go.id");
                    setPassword(demoPass);
                    void performSignIn("observer@sipekerja.go.id", demoPass);
                  }}
                >
                  Observer
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
