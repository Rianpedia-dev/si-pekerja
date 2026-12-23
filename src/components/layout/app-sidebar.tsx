"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bell,
  ClipboardList,
  FilePlus2,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  Users,
  X,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/shared/app-logo";
import { useAppStore } from "@/components/providers/app-store";
import { APP_NAME } from "@/lib/brand";

export function AppSidebar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { currentUser, unreadNotifCount, pendingPengajuanCount, pengajuanAttention, logout } =
    useAppStore();
  const { isMobile, setOpenMobile } = useSidebar();

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Otomatis tutup drawer sidebar di mobile setiap berpindah halaman
  React.useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [pathname, isMobile, setOpenMobile]);

  const isAdmin = currentUser?.role === "admin";

  const mainNav = [
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      title: "Data Pekerjaan",
      href: "/pekerjaan",
      icon: ClipboardList,
      active:
        pathname === "/pekerjaan" ||
        (pathname.startsWith("/pekerjaan/") && pathname !== "/pekerjaan/baru"),
    },
    {
      title: "Input Pekerjaan",
      href: "/pekerjaan/baru",
      icon: FilePlus2,
      active: pathname === "/pekerjaan/baru",
    },
    {
      title: "Pengajuan",
      href: "/pengajuan",
      icon: GitPullRequest,
      active: pathname === "/pengajuan" || pathname.startsWith("/pengajuan/"),
      badge: pendingPengajuanCount > 0 ? pendingPengajuanCount : undefined,
      dot: pengajuanAttention,
    },
    {
      title: "Notifikasi",
      href: "/notifikasi",
      icon: Bell,
      active: pathname === "/notifikasi",
      badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
    },
  ];

  const adminNav = [
    {
      title: "Pengguna",
      href: "/admin/users",
      icon: Users,
      active: pathname === "/admin/users",
    },
    {
      title: "Pengaturan",
      href: "/admin/pengaturan",
      icon: Settings,
      active: pathname === "/admin/pengaturan",
    },
  ];

  return (
    <Sidebar
      side={isMobile ? "right" : "left"}
      collapsible="icon"
      className="no-print app-sidebar border-sidebar-border md:border-r md:shadow-[var(--elevation-sidebar)]"
    >
      {isMobile ? (
        <div className="flex items-center justify-end px-3 pt-2.5 pb-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9"
            aria-label="Tutup menu"
            onClick={() => setOpenMobile(false)}
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <>
          <SidebarHeader className="h-14 shrink-0 flex-row items-center border-b border-sidebar-border/60 px-3 py-0 md:h-13">
            <Link
              href={isAdmin ? "/dashboard" : "/pekerjaan"}
              className="flex items-center gap-2.5 rounded-md px-1 py-0.5 transition-colors hover:bg-sidebar-accent/60 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
            >
              <AppLogo
                size="md"
                className="group-data-[collapsible=icon]:h-6 group-data-[collapsible=icon]:max-w-9 group-data-[collapsible=icon]:px-0.5"
              />
              <span className="text-[13px] font-bold leading-tight tracking-tight text-sidebar-foreground group-data-[collapsible=icon]:hidden">
                {APP_NAME}
              </span>
            </Link>
          </SidebarHeader>
        </>
      )}

      <SidebarContent className="pt-1">
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={item.active}
                    tooltip={item.title}
                    className="h-10 md:h-8"
                    render={<Link href={item.href} />}
                  >
                    <item.icon className="size-4" />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                  {item.badge !== undefined && (
                    <SidebarMenuBadge className="rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-white">
                      {item.badge}
                    </SidebarMenuBadge>
                  )}
                  {item.badge === undefined && "dot" in item && item.dot && (
                    <SidebarMenuBadge className="bg-transparent">
                      <span className="size-2 rounded-full bg-amber-500" />
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminNav.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={item.active}
                      tooltip={item.title}
                      className="h-10 md:h-8"
                      render={<Link href={item.href} />}
                    >
                      <item.icon className="size-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      {isMobile && (
        <>
          <SidebarSeparator />

          <SidebarFooter className="p-2.5 space-y-2">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start gap-2.5 h-10 text-xs font-medium"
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
              className="w-full justify-start gap-2.5 h-10 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => void logout()}
            >
              <LogOut className="size-4" />
              <span>Keluar</span>
            </Button>
          </SidebarFooter>
        </>
      )}

      <SidebarRail />
    </Sidebar>
  );
}
