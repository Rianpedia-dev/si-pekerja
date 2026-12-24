"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Clock,
  FileText,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AppLogo } from "@/components/shared/app-logo";
import { useAppStore } from "@/components/providers/app-store";
import { APP_NAME } from "@/lib/brand";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/pekerjaan") return "Data Pekerjaan";
  if (pathname === "/pekerjaan/baru") return "Input Pekerjaan";
  if (pathname.endsWith("/ajukan")) return "Ajukan Perubahan";
  if (pathname.endsWith("/edit")) return "Edit Pekerjaan";
  if (pathname.startsWith("/pekerjaan/")) return "Detail Pekerjaan";
  if (pathname === "/pengajuan") return "Pengajuan";
  if (pathname.startsWith("/pengajuan/")) return "Detail Pengajuan";
  if (pathname === "/notifikasi") return "Notifikasi";
  if (pathname === "/admin/users") return "Pengguna";
  if (pathname === "/admin/pengaturan") return "Pengaturan";
  return APP_NAME;
}

export function Topbar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const {
    db,
    currentUser,
    unreadNotifCount,
    markNotificationRead,
    markPengajuanNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useAppStore();

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [notifOpen, setNotifOpen] = React.useState(false);

  const visibleNotifs = React.useMemo(() => {
    const masa = db.notifikasi.map((n) => ({
      kind: "masa" as const,
      id: `m-${n.id}`,
      rawId: n.id,
      href: `/pekerjaan/${n.pekerjaanId}`,
      title: n.pesan,
      isRead: n.isRead,
      isOverdue: n.level === "OVERDUE",
      createdAt: n.createdAt,
    }));
    const pengajuan = (db.notifikasiPengajuan ?? []).map((n) => ({
      kind: "pengajuan" as const,
      id: `p-${n.id}`,
      rawId: n.id,
      href: `/pengajuan/${n.pengajuanId}`,
      title: n.judul,
      subtitle: n.pesan,
      isRead: n.isRead,
      isOverdue: false,
      createdAt: n.createdAt,
    }));
    return [...masa, ...pengajuan]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);
  }, [db.notifikasi, db.notifikasiPengajuan]);

  return (
    <header className="glass-chrome no-print sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3 shadow-[var(--elevation-bar)] sm:px-4 md:h-13">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="hidden md:inline-flex -ml-1 size-7" />
        <Separator orientation="vertical" className="hidden md:block h-4" />
        <Link
          href={currentUser.role === "admin" ? "/dashboard" : "/pekerjaan"}
          className="flex min-w-0 items-center gap-2 overflow-hidden md:hidden"
        >
          <AppLogo size="sm" />
          <span className="truncate text-[13px] font-bold tracking-tight text-foreground sm:text-sm">
            {APP_NAME}
          </span>
        </Link>
        <h1 className="hidden md:block truncate text-sm font-semibold text-foreground sm:text-base">
          {getPageTitle(pathname)}
        </h1>
      </div>

      <div className="flex items-center gap-1">
        {/* Popover Notifikasi */}
        <Popover open={notifOpen} onOpenChange={setNotifOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="relative size-9 md:size-8"
                aria-label="Notifikasi"
              />
            }
          >
            <Bell className="size-4" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
              </span>
            )}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[calc(100vw-1.5rem)] max-w-sm sm:w-80 p-0"
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-xs font-semibold">
                Notifikasi ({unreadNotifCount})
              </span>
              {unreadNotifCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    setNotifOpen(false);
                    const res = await markAllNotificationsRead();
                    if (res.ok) {
                      toast.success("Semua ditandai dibaca.");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                >
                  <CheckCheck className="size-3" />
                  Tandai semua
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-border">
              {visibleNotifs.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Tidak ada notifikasi baru.
                </p>
              ) : (
                visibleNotifs.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => {
                      setNotifOpen(false);
                      if (n.kind === "pengajuan") {
                        void markPengajuanNotificationRead(n.rawId);
                      } else {
                        void markNotificationRead(n.rawId);
                      }
                    }}
                    className={cn(
                      "flex items-start gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted",
                      !n.isRead && "bg-accent/35"
                    )}
                  >
                    {n.kind === "pengajuan" ? (
                      <FileText className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    ) : n.isOverdue ? (
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                    ) : (
                      <Clock className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                    )}
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-xs font-medium leading-snug text-foreground">
                        {n.title}
                      </p>
                      {"subtitle" in n && n.subtitle ? (
                        <p className="line-clamp-1 text-[11px] text-muted-foreground">
                          {n.subtitle}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                ))
              )}
            </div>
            <div className="border-t border-border p-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="w-full h-7 text-xs"
                onClick={() => setNotifOpen(false)}
                render={<Link href="/notifikasi" />}
              >
                Lihat Semua
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Theme toggle (desktop/iPad; di mobile berada di dalam sidebar) */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden md:inline-flex size-8"
          aria-label="Ganti Tema"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {mounted && theme === "dark" ? (
            <Sun className="size-4" />
          ) : (
            <Moon className="size-4" />
          )}
        </Button>

        {/* User Menu (desktop/iPad; di mobile berada di dalam sidebar) */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="hidden md:inline-flex h-9 items-center rounded-lg px-2.5 ml-0.5 text-left"
              >
                <div className="flex max-w-[160px] flex-col items-start leading-tight">
                  <span className="w-full truncate text-xs font-medium text-foreground">
                    {currentUser.name}
                  </span>
                  <span className="w-full truncate text-[10.5px] capitalize text-muted-foreground">
                    {currentUser.role}
                  </span>
                </div>
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
                <span className="text-xs font-semibold text-foreground">
                  {currentUser.name}
                </span>
                <span className="text-[11px] font-normal text-muted-foreground">
                  @{currentUser.username || currentUser.email} •{" "}
                  <span className="capitalize">{currentUser.role}</span>
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => void logout()}
            >
              <LogOut className="size-3.5" />
              <span>Keluar</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Tombol Logout langsung di navbar desktop */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="hidden md:inline-flex size-8 ml-0.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label="Keluar"
          title="Keluar"
          onClick={() => void logout()}
        >
          <LogOut className="size-4" />
        </Button>

        {/* Mobile hamburger menu di sebelah kanan */}
        <SidebarTrigger className="md:hidden ml-0.5 size-9 shrink-0" />
      </div>
    </header>
  );
}
