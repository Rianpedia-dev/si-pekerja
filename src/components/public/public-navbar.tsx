"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ClipboardList,
  LayoutDashboard,
  LogIn,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { APP_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function PublicNavbar() {
  const pathname = usePathname();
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
    <header className="no-print sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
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
                Monitoring Publik
              </span>
            </span>
          </Link>

          <nav
            className="hidden items-center gap-1 md:flex xl:gap-2"
            aria-label="Navigasi publik"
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
            <Button
              className="hidden h-10 px-3 md:inline-flex md:h-9 xl:h-11 xl:px-4 xl:text-base"
              render={<Link href="/login" />}
              aria-label="Masuk ke halaman login"
            >
              <LogIn className="size-4 xl:size-[18px]" />
              <span>Masuk</span>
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
            <SheetTitle>Menu publik</SheetTitle>
            <SheetDescription>Navigasi halaman publik</SheetDescription>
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
              className="h-10 w-full justify-start gap-2.5 text-xs font-medium"
              render={<Link href="/login" onClick={() => setMenuOpen(false)} />}
              aria-label="Masuk ke halaman login"
            >
              <LogIn className="size-4" />
              <span>Masuk</span>
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
