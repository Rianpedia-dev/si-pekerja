"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useAppStore } from "@/components/providers/app-store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { currentUser, hydrated } = useAppStore();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  // Otomatis ciutkan sidebar ke mode ikon pada iPad Portrait (768px - 1023px)
  React.useEffect(() => {
    const syncSidebarByWidth = () => {
      if (window.innerWidth >= 768 && window.innerWidth < 1024) {
        setSidebarOpen(false);
      } else if (window.innerWidth >= 1024) {
        setSidebarOpen(true);
      }
    };
    syncSidebarByWidth();
    const mql = window.matchMedia("(min-width: 1024px)");
    mql.addEventListener("change", syncSidebarByWidth);
    return () => mql.removeEventListener("change", syncSidebarByWidth);
  }, []);

  React.useEffect(() => {
    if (hydrated && !currentUser) {
      router.replace("/login");
    }
  }, [hydrated, currentUser, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-2">
          <div className="size-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground">Memuat SIPEKERJA…</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return null;
  }

  return (
    <SidebarProvider open={sidebarOpen} onOpenChange={setSidebarOpen}>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <Topbar />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-3.5 sm:px-4 sm:py-4 md:px-5 md:py-5 lg:px-6 lg:py-5">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
