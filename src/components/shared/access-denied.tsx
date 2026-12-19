"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function AccessDenied({
  title = "Akses Dibatasi (Khusus Admin)",
  description = "Role Anda saat ini tidak memiliki izin untuk membuka halaman ini. Fitur ini dilindungi oleh kebijakan RBAC (Admin vs Operator).",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-3 sm:p-4">
      <Card className="w-full max-w-md border-rose-200 dark:border-rose-900">
        <CardContent className="flex flex-col items-center gap-4 pt-7 pb-6 text-center">
          <div className="flex size-12 sm:size-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <ShieldAlert className="size-6 sm:size-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">
              {title}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          <div className="pt-2 w-full sm:w-auto">
            <Button
              variant="outline"
              className="h-10 sm:h-8 w-full sm:w-auto"
              render={<Link href="/pekerjaan" />}
            >
              <ArrowLeft className="size-4 mr-1.5" />
              Kembali ke Data Pekerjaan
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
