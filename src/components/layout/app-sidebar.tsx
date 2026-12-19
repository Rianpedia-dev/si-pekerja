"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  Settings,
  Users,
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAppStore } from "@/components/providers/app-store";
import { getInitials } from "@/lib/format";

export function AppSidebar() {
  const pathname = usePathname();
  const { currentUser, unreadNotifCount } = useAppStore();
  const { isMobile, setOpenMobile } = useSidebar();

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
    <Sidebar collapsible="icon" className="no-print border-r border-sidebar-border">
      <SidebarHeader className="px-3 py-3.5">
        <Link
          href={isAdmin ? "/dashboard" : "/pekerjaan"}
          className="flex items-center gap-2.5 rounded-md px-1 py-0.5 transition-colors hover:bg-sidebar-accent/60"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Building2 className="size-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            SIPEKERJA
          </span>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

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

      <SidebarSeparator />

      <SidebarFooter className="p-2.5">
        <div className="flex items-center gap-2.5 rounded-md px-1.5 py-1 group-data-[collapsible=icon]:justify-center">
          <Avatar className="size-7 shrink-0">
            <AvatarFallback className="bg-accent text-accent-foreground text-[11px] font-semibold">
              {currentUser ? getInitials(currentUser.name) : "U"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-xs font-medium text-sidebar-foreground">
              {currentUser?.name ?? "Pengguna"}
            </p>
            <p className="truncate text-[11px] capitalize text-muted-foreground">
              {currentUser?.role ?? "guest"}
            </p>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
