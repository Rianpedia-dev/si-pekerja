"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { APP_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function PublicNavbar() {
  const pathname = usePathname();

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
            <ThemeToggle className="xl:size-11" />
            <Button
              className="h-10 px-2.5 sm:px-3 md:h-9 xl:h-11 xl:px-4 xl:text-base"
              render={<Link href="/login" />}
              aria-label="Masuk ke halaman login"
            >
              <LogIn className="size-4 xl:size-[18px]" />
              <span className="hidden sm:inline">Masuk</span>
            </Button>
          </div>
        </div>

        <nav
          className="grid grid-cols-2 gap-1 border-t border-border/70 py-1.5 md:hidden"
          aria-label="Navigasi publik mobile"
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                item.active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <item.icon className="size-4 shrink-0" />
              <span className="truncate">{item.title}</span>
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
