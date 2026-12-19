"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Eye, EyeOff } from "lucide-react";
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
import { useAppStore } from "@/components/providers/app-store";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAppStore();

  const [email, setEmail] = React.useState("admin@sipekerja.go.id");
  const [password, setPassword] = React.useState("demo12345");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login(email, password);
    if (!res.ok) {
      setError(res.error ?? "Gagal masuk.");
      return;
    }
    toast.success("Berhasil masuk.");
    router.push(email.includes("operator") ? "/pekerjaan" : "/dashboard");
  };

  const quickLogin = (targetEmail: string, redirectTo: string) => {
    setEmail(targetEmail);
    setPassword("demo12345");
    setError(null);
    const res = login(targetEmail, "demo12345");
    if (res.ok) {
      router.push(redirectTo);
    } else {
      setError(res.error ?? "Gagal masuk.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/60 p-4">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Building2 className="size-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight">SIPEKERJA</h1>
          <p className="text-xs text-muted-foreground">
            Sistem Pencatatan &amp; Monitoring Pekerjaan
          </p>
        </div>

        <Card>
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
                  placeholder="nama@instansi.go.id"
                  className="h-10 text-base sm:h-9 sm:text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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

              <Button type="submit" className="h-10 w-full sm:h-9">
                Masuk
              </Button>
            </form>

            <div className="border-t border-border pt-3 space-y-2">
              <p className="text-center text-[11px] text-muted-foreground">
                Masuk cepat (demo)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 sm:h-8 text-xs"
                  onClick={() =>
                    quickLogin("admin@sipekerja.go.id", "/dashboard")
                  }
                >
                  Admin
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 sm:h-8 text-xs"
                  onClick={() =>
                    quickLogin("operator@sipekerja.go.id", "/pekerjaan")
                  }
                >
                  Operator
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
