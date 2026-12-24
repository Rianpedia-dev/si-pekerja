"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { authClient } from "@/lib/auth-client";
import { APP_NAME } from "@/lib/brand";
import { isOfflineBrowser, toFriendlyActionError } from "@/lib/error-utils";
import type { UserAccount } from "@/types/domain";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function PublicNavbar({
  user,
}: {
  user: Pick<UserAccount, "name" | "username" | "email" | "role">;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Tutup drawer mobile saat layar melebar ke ukuran desktop/tablet
  React.useEffect(() => {
    const mql = window.matchMedia("(min-width: 768px)");
    const handleChange = () => {
      if (mql.matches) setMenuOpen(false);
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  const handleLogout = React.useCallback(async () => {
    if (isOfflineBrowser()) {
      toast.info("Koneksi internet terputus. Tidak dapat keluar saat offline.");
      return;
    }
    try {
      setMenuOpen(false);
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    }
  }, [router]);

  const navItems = [
    {
      title: "Dashboard",
      href: "/",
      icon: LayoutDashboard,
      active: pathname === "/",
    },
    {
      title: "Data Pekerjaan",
      href: "/data-pekerjaan",
      icon: ClipboardList,
      active:
        pathname === "/data-pekerjaan" ||
        pathname.startsWith("/data-pekerjaan/"),
    },
  ];

  return (
    <header className="glass-chrome no-print sticky top-0 z-40 border-b border-border/60 shadow-[var(--elevation-bar)]">
      <div className="w-full min-w-0 px-3 sm:px-4 md:px-6 lg:px-8 xl:px-10 2xl:px-12">
        <div className="flex h-14 items-center justify-between gap-2 md:h-16 xl:h-[72px]">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 xl:gap-3"
          >
            <AppLogo size="md" />
            <span className="min-w-0">
              <span className="block truncate text-sm leading-tight font-bold tracking-tight text-foreground xl:text-base">
                {APP_NAME}
              </span>
              <span className="hidden text-[10px] leading-tight text-muted-foreground sm:block xl:text-[11px]">
                Monitoring Observer
              </span>
            </span>
          </Link>

          <nav
            className="hidden items-center gap-1 md:flex xl:gap-2"
            aria-label="Navigasi observer"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 xl:h-11 xl:gap-2.5 xl:px-4 xl:text-base",
                  item.active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="size-4 shrink-0 xl:size-[18px]" />
                <span>{item.title}</span>
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-10 md:hidden"
              aria-expanded={menuOpen}
              aria-controls="public-mobile-nav"
              aria-haspopup="dialog"
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
            <ThemeToggle className="hidden md:inline-flex md:size-9 xl:size-11" />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className="hidden md:inline-flex h-9 items-center rounded-lg px-2.5 text-left xl:h-11"
                  >
                    <div className="flex max-w-[160px] flex-col items-start leading-tight">
                      <span className="w-full truncate text-xs font-medium text-foreground xl:text-sm">
                        {user.name}
                      </span>
                      <span className="w-full truncate text-[10.5px] capitalize text-muted-foreground">
                        {user.role}
                      </span>
                    </div>
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
                    <span className="text-xs font-semibold text-foreground">
                      {user.name}
                    </span>
                    <span className="text-[11px] font-normal text-muted-foreground">
                      @{user.username || user.email} •{" "}
                      <span className="capitalize">{user.role}</span>
                    </span>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => void handleLogout()}
                >
                  <LogOut className="size-3.5" />
                  <span>Keluar</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex size-9 text-destructive hover:bg-destructive/10 hover:text-destructive xl:size-11"
              aria-label="Keluar"
              title="Keluar"
              onClick={() => void handleLogout()}
            >
              <LogOut className="size-4 xl:size-[18px]" />
            </Button>
          </div>
        </div>
      </div>

      {/* Drawer menu mobile — mengikuti pola sidebar mobile halaman admin/operator */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          id="public-mobile-nav"
          side="right"
          showCloseButton={false}
          className="w-(--sidebar-width) max-w-[85vw] gap-0 bg-sidebar p-0 text-sidebar-foreground md:hidden"
          style={
            {
              "--sidebar-width": "18rem",
            } as React.CSSProperties
          }
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Menu observer</SheetTitle>
            <SheetDescription>Navigasi halaman monitoring observer</SheetDescription>
          </SheetHeader>

          <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-1">
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="flex min-w-0 items-center gap-2.5 rounded-md px-1 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <AppLogo size="md" />
              <span className="truncate text-[13px] leading-tight font-bold tracking-tight text-sidebar-foreground">
                {APP_NAME}
              </span>
            </Link>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 shrink-0"
              aria-label="Tutup menu"
              onClick={() => setMenuOpen(false)}
            >
              <X className="size-4" />
            </Button>
          </div>

          <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-auto pt-1">
            <div className="p-2">
              <div className="flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium text-sidebar-foreground/70">
                Menu
              </div>
              <div className="flex flex-col gap-1 pt-0.5">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={item.active ? "page" : undefined}
                    className={cn(
                      "flex h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring [&_svg]:size-4 [&_svg]:shrink-0",
                      item.active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <item.icon />
                    <span className="truncate">{item.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-sidebar-border p-2.5">
            <div className="flex flex-col gap-0.5 rounded-md bg-sidebar-accent/40 px-2.5 py-2">
              <span className="truncate text-xs font-semibold text-sidebar-foreground">
                {user.name}
              </span>
              <span className="truncate text-[11px] capitalize text-sidebar-foreground/70">
                @{user.username || user.email} • {user.role}
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              className="h-10 w-full justify-start gap-2.5 text-xs font-medium"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {mounted && theme === "dark" ? (
                <>
                  <Sun className="size-4" />
                  <span>Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="size-4" />
                  <span>Mode Gelap</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="h-10 w-full justify-start gap-2.5 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => void handleLogout()}
            >
              <LogOut className="size-4" />
              <span>Keluar</span>
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
