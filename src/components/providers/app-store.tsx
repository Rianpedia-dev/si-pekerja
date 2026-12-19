"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  isOfflineBrowser,
  safeAction,
  toFriendlyActionError,
} from "@/lib/error-utils";
import {
  createPekerjaanAction,
  deletePekerjaanAction,
  generateNextNomorAction,
  quickUpdateProgresAction,
  updatePekerjaanAction,
} from "@/actions/pekerjaan.actions";
import {
  createInstansiAction,
  createPerusahaanAction,
  deleteInstansiAction,
  deletePerusahaanAction,
} from "@/actions/master.actions";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  runDeadlineCheckAction,
} from "@/actions/notifikasi.actions";
import { updatePengaturanAction } from "@/actions/pengaturan.actions";
import {
  createUserAccountAction,
  resetUserPasswordAction,
  toggleBanUserAccountAction,
  updateUserAccountAction,
} from "@/actions/users.actions";
import type {
  DemoDatabase,
  Instansi,
  Pekerjaan,
  PekerjaanInput,
  PekerjaanStatus,
  PengaturanSistem,
  Perusahaan,
  UserAccount,
  UserRole,
} from "@/types/domain";
import { toast } from "sonner";

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  offline?: boolean;
  data?: T;
}

interface AppStoreValue {
  db: DemoDatabase;
  currentUser: UserAccount;
  unreadNotifCount: number;
  // Auth
  logout: () => Promise<void>;
  // Pekerjaan
  addPekerjaan: (input: PekerjaanInput) => Promise<ActionResult<{ id: string }>>;
  updatePekerjaan: (
    id: string,
    input: PekerjaanInput
  ) => Promise<ActionResult<{ id: string }>>;
  quickUpdateProgres: (
    id: string,
    bobotBaru: number,
    statusBaru: PekerjaanStatus,
    catatan: string
  ) => Promise<ActionResult>;
  deletePekerjaan: (id: string) => Promise<ActionResult>;
  generateNextNomor: () => Promise<string | null>;
  // Master Data
  addInstansi: (nama: string, kode: string) => Promise<ActionResult<Instansi>>;
  deleteInstansi: (id: string) => Promise<ActionResult>;
  addPerusahaan: (
    nama: string,
    kontak: string,
    alamat: string
  ) => Promise<ActionResult<Perusahaan>>;
  deletePerusahaan: (id: string) => Promise<ActionResult>;
  // Notifikasi
  markNotificationRead: (id: string) => Promise<ActionResult>;
  markAllNotificationsRead: () => Promise<ActionResult>;
  runDeadlineCheck: () => Promise<number | null>;
  // Users (Admin)
  addUser: (data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<ActionResult<UserAccount>>;
  updateUser: (
    id: string,
    data: { name: string; role: UserRole }
  ) => Promise<ActionResult>;
  toggleBanUser: (id: string) => Promise<ActionResult>;
  resetUserPassword: (id: string, newPassword: string) => Promise<ActionResult>;
  // Pengaturan
  updatePengaturan: (next: PengaturanSistem) => Promise<ActionResult>;
  // Helpers
  getUserName: (userId: string) => string;
  getInstansiName: (id: string) => string;
  getPerusahaanName: (id: string) => string;
  canEditPekerjaan: (p: Pekerjaan) => boolean;
}

const AppStoreContext = React.createContext<AppStoreValue | null>(null);

export function AppStoreProvider({
  initialDb,
  initialUser,
  children,
}: {
  initialDb: DemoDatabase;
  initialUser: UserAccount;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [db, setDb] = React.useState<DemoDatabase>(initialDb);
  const [currentUser, setCurrentUser] =
    React.useState<UserAccount>(initialUser);

  React.useEffect(() => {
    setDb(initialDb);
  }, [initialDb]);

  React.useEffect(() => {
    setCurrentUser(initialUser);
  }, [initialUser]);

  const unreadNotifCount = React.useMemo(
    () => db.notifikasi.filter((n) => !n.isRead).length,
    [db.notifikasi]
  );

  const logout = React.useCallback(async () => {
    if (isOfflineBrowser()) {
      toast.info("Koneksi internet terputus. Tidak dapat keluar saat offline.");
      return;
    }
    try {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    }
  }, [router]);

  const generateNextNomor = React.useCallback(async (): Promise<string | null> => {
    if (isOfflineBrowser()) {
      toast.info("Koneksi internet terputus. Isi nomer secara manual atau coba saat online.");
      return null;
    }
    try {
      return await generateNextNomorAction();
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
      return null;
    }
  }, []);

  const addPekerjaan = React.useCallback(
    async (input: PekerjaanInput): Promise<ActionResult<{ id: string }>> => {
      const res = await safeAction(() => createPekerjaanAction(input));
      if (!res.ok || !res.id) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      router.refresh();
      return { ok: true, data: { id: res.id } };
    },
    [router]
  );

  const updatePekerjaan = React.useCallback(
    async (
      id: string,
      input: PekerjaanInput
    ): Promise<ActionResult<{ id: string }>> => {
      const res = await safeAction(() => updatePekerjaanAction(id, input));
      if (!res.ok || !res.id) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      router.refresh();
      return { ok: true, data: { id: res.id } };
    },
    [router]
  );

  const quickUpdateProgres = React.useCallback(
    async (
      id: string,
      bobotBaru: number,
      statusBaru: PekerjaanStatus,
      catatan: string
    ): Promise<ActionResult> => {
      const res = await safeAction(() =>
        quickUpdateProgresAction({
          id,
          bobotBaru,
          statusBaru,
          catatan,
        })
      );
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const deletePekerjaan = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => deletePekerjaanAction(id));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      setDb((prev) => ({
        ...prev,
        pekerjaan: prev.pekerjaan.filter((p) => p.id !== id),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const addInstansi = React.useCallback(
    async (nama: string, kode: string): Promise<ActionResult<Instansi>> => {
      const res = await safeAction(() => createInstansiAction(nama, kode));
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      const created = res.data;
      setDb((prev) => ({ ...prev, instansi: [...prev.instansi, created] }));
      router.refresh();
      return { ok: true, data: created };
    },
    [router]
  );

  const deleteInstansi = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => deleteInstansiAction(id));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      setDb((prev) => ({
        ...prev,
        instansi: prev.instansi.filter((i) => i.id !== id),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const addPerusahaan = React.useCallback(
    async (
      nama: string,
      kontak: string,
      alamat: string
    ): Promise<ActionResult<Perusahaan>> => {
      const res = await safeAction(() =>
        createPerusahaanAction(nama, kontak, alamat)
      );
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      const created = res.data;
      setDb((prev) => ({
        ...prev,
        perusahaan: [...prev.perusahaan, created],
      }));
      router.refresh();
      return { ok: true, data: created };
    },
    [router]
  );

  const deletePerusahaan = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => deletePerusahaanAction(id));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      setDb((prev) => ({
        ...prev,
        perusahaan: prev.perusahaan.filter((p) => p.id !== id),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const markNotificationRead = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => markNotificationReadAction(id));
      if (!res.ok) {
        if (res.error) toast.error(res.error);
        return { ok: false, error: res.error, offline: res.offline };
      }
      setDb((prev) => ({
        ...prev,
        notifikasi: prev.notifikasi.map((n) =>
          n.id === id ? { ...n, isRead: true } : n
        ),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const markAllNotificationsRead = React.useCallback(async (): Promise<ActionResult> => {
    const res = await safeAction(() => markAllNotificationsReadAction());
    if (!res.ok) {
      if (res.error) toast.error(res.error);
      return { ok: false, error: res.error, offline: res.offline };
    }
    setDb((prev) => ({
      ...prev,
      notifikasi: prev.notifikasi.map((n) => ({ ...n, isRead: true })),
    }));
    router.refresh();
    return { ok: true };
  }, [router]);

  const runDeadlineCheck = React.useCallback(async (): Promise<number | null> => {
    const res = await safeAction(() => runDeadlineCheckAction());
    if (!res.ok || res.added === undefined) {
      if (res.error) toast.error(res.error);
      return null;
    }
    router.refresh();
    return res.added;
  }, [router]);

  const addUser = React.useCallback(
    async (data: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
    }): Promise<ActionResult<UserAccount>> => {
      const res = await safeAction(() => createUserAccountAction(data));
      if (!res.ok || !res.user) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      const created = res.user;
      setDb((prev) => ({ ...prev, users: [created, ...prev.users] }));
      router.refresh();
      return { ok: true, data: created };
    },
    [router]
  );

  const updateUser = React.useCallback(
    async (
      id: string,
      data: { name: string; role: UserRole }
    ): Promise<ActionResult> => {
      const res = await safeAction(() => updateUserAccountAction(id, data));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === id ? { ...u, name: data.name, role: data.role } : u
        ),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const toggleBanUser = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => toggleBanUserAccountAction(id));
      if (!res.ok || res.banned === undefined) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      const banned = res.banned;
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === id ? { ...u, banned } : u)),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const resetUserPassword = React.useCallback(
    async (id: string, newPassword: string): Promise<ActionResult> => {
      const res = await safeAction(() =>
        resetUserPasswordAction(id, newPassword)
      );
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      return { ok: true };
    },
    []
  );

  const updatePengaturan = React.useCallback(
    async (next: PengaturanSistem): Promise<ActionResult> => {
      const res = await safeAction(() => updatePengaturanAction(next));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      setDb((prev) => ({ ...prev, pengaturan: next }));
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const getUserName = React.useCallback(
    (userId: string) =>
      db.users.find((u) => u.id === userId)?.name ?? "Pengguna",
    [db.users]
  );

  const getInstansiName = React.useCallback(
    (id: string) => db.instansi.find((i) => i.id === id)?.nama ?? "-",
    [db.instansi]
  );

  const getPerusahaanName = React.useCallback(
    (id: string) => db.perusahaan.find((p) => p.id === id)?.nama ?? "-",
    [db.perusahaan]
  );

  const canEditPekerjaan = React.useCallback(
    (p: Pekerjaan) => {
      if (currentUser.role === "admin") return true;
      return p.createdBy === currentUser.id;
    },
    [currentUser]
  );

  const value: AppStoreValue = {
    db,
    currentUser,
    unreadNotifCount,
    logout,
    addPekerjaan,
    updatePekerjaan,
    quickUpdateProgres,
    deletePekerjaan,
    generateNextNomor,
    addInstansi,
    deleteInstansi,
    addPerusahaan,
    deletePerusahaan,
    markNotificationRead,
    markAllNotificationsRead,
    runDeadlineCheck,
    addUser,
    updateUser,
    toggleBanUser,
    resetUserPassword,
    updatePengaturan,
    getUserName,
    getInstansiName,
    getPerusahaanName,
    canEditPekerjaan,
  };

  return (
    <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = React.useContext(AppStoreContext);
  if (!ctx) {
    throw new Error("useAppStore must be used inside <AppStoreProvider />");
  }
  return ctx;
}
