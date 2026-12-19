"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/components/providers/app-store";
import { toast } from "sonner";

export function AccessDenied({
  title = "Akses Dibatasi (Khusus Admin)",
  description = "Role Anda saat ini tidak memiliki izin untuk membuka halaman ini. Fitur ini dilindungi oleh kebijakan RBAC (Admin vs Operator).",
}: {
  title?: string;
  description?: string;
}) {
  const { quickSwitchRole } = useAppStore();

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-3 sm:p-4">
      <Card className="w-full max-w-md border-rose-200 dark:border-rose-900">
        <CardContent className="flex flex-col items-center gap-4 pt-7 pb-6 text-center">
          <div className="flex size-12 sm:size-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <ShieldAlert className="size-6 sm:size-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">{title}</h2>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 pt-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center">
            <Button
              variant="outline"
              className="h-10 sm:h-8 w-full sm:w-auto"
              render={<Link href="/pekerjaan" />}
            >
              <ArrowLeft className="size-4 mr-1.5" />
              Kembali ke Data Pekerjaan
            </Button>
            <Button
              className="h-10 sm:h-8 w-full sm:w-auto"
              onClick={() => {
                quickSwitchRole("admin");
                toast.success("Beralih ke mode Admin (demo).");
              }}
            >
              <RefreshCw className="size-4 mr-1.5" />
              Uji sebagai Admin
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
