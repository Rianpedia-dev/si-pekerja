"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Clock,
  LogOut,
  Moon,
  RefreshCw,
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAppStore } from "@/components/providers/app-store";
import { getInitials } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/pekerjaan") return "Data Pekerjaan";
  if (pathname === "/pekerjaan/baru") return "Input Pekerjaan";
  if (pathname.endsWith("/edit")) return "Edit Pekerjaan";
  if (pathname.startsWith("/pekerjaan/")) return "Detail Pekerjaan";
  if (pathname === "/notifikasi") return "Notifikasi Masa";
  if (pathname === "/admin/users") return "Pengguna";
  if (pathname === "/admin/pengaturan") return "Pengaturan";
  return "SIPEKERJA";
}

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const {
    db,
    currentUser,
    unreadNotifCount,
    markNotificationRead,
    markAllNotificationsRead,
    quickSwitchRole,
    logout,
  } = useAppStore();

  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const visibleNotifs = React.useMemo(() => {
    return db.notifikasi
      .filter((n) => {
        const p = db.pekerjaan.find(
          (x) => x.id === n.pekerjaanId && !x.deletedAt
        );
        if (!p) return false;
        if (currentUser?.role === "operator") {
          return p.createdBy === currentUser.id;
        }
        return true;
      })
      .slice(0, 5);
  }, [db.notifikasi, db.pekerjaan, currentUser]);

  const isAdmin = currentUser?.role === "admin";

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 md:h-13 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 sm:px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1 size-9 md:size-7" />
        <Separator orientation="vertical" className="h-4" />
        <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">
          {getPageTitle(pathname)}
        </h1>
      </div>

      <div className="flex items-center gap-1">
        {/* Popover Notifikasi */}
        <Popover>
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
                  onClick={() => {
                    markAllNotificationsRead();
                    toast.success("Semua ditandai dibaca.");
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
                  Tidak ada peringatan masa.
                </p>
              ) : (
                visibleNotifs.map((n) => {
                  const isOverdue = n.level === "OVERDUE";
                  return (
                    <Link
                      key={n.id}
                      href={`/pekerjaan/${n.pekerjaanId}`}
                      onClick={() => markNotificationRead(n.id)}
                      className={cn(
                        "flex items-start gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted",
                        !n.isRead && "bg-accent/35"
                      )}
                    >
                      {isOverdue ? (
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                      ) : (
                        <Clock className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                      )}
                      <p className="line-clamp-2 text-xs leading-snug text-foreground">
                        {n.pesan}
                      </p>
                    </Link>
                  );
                })
              )}
            </div>
            <div className="border-t border-border p-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="w-full h-7 text-xs"
                render={<Link href="/notifikasi" />}
              >
                Lihat Semua
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="size-9 md:size-8"
          aria-label="Ganti Tema"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {mounted && theme === "dark" ? (
            <Sun className="size-4" />
          ) : (
            <Moon className="size-4" />
          )}
        </Button>

        {/* User Menu (satu tempat untuk Ganti Role & Logout) */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-9 md:size-8 rounded-full ml-0.5"
              >
                <Avatar className="size-7">
                  <AvatarFallback className="bg-accent text-accent-foreground text-[11px] font-semibold">
                    {currentUser ? getInitials(currentUser.name) : "U"}
                  </AvatarFallback>
                </Avatar>
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
                <span className="text-xs font-semibold text-foreground">
                  {currentUser?.name ?? "Pengguna"}
                </span>
                <span className="text-[11px] font-normal text-muted-foreground">
                  {currentUser?.email ?? "-"}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                const next = isAdmin ? "operator" : "admin";
                quickSwitchRole(next);
                toast.success(
                  `Mode demo: ${next === "admin" ? "Admin" : "Operator"}`
                );
              }}
            >
              <RefreshCw className="size-3.5" />
              <span>Ganti ke {isAdmin ? "Operator" : "Admin"}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                logout();
                router.push("/login");
              }}
            >
              <LogOut className="size-3.5" />
              <span>Keluar</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
