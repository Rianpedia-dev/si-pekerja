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
  adminUpdatePengajuanAction,
  approvePengajuanAction,
  cancelPengajuanAction,
  createPengajuanHapusAction,
  createPengajuanUbahAction,
  mintaRevisiPengajuanAction,
  rejectPengajuanAction,
  resubmitRevisiPengajuanAction,
} from "@/actions/pengajuan.actions";
import {
  createInstansiAction,
  createPerusahaanAction,
  deleteInstansiAction,
  deletePerusahaanAction,
  updateInstansiAction,
  updatePerusahaanAction,
} from "@/actions/master.actions";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  markPengajuanNotificationReadAction,
  runDeadlineCheckAction,
} from "@/actions/notifikasi.actions";
import { updatePengaturanAction } from "@/actions/pengaturan.actions";
import {
  createUserAccountAction,
  deleteUserAccountAction,
  resetUserPasswordAction,
  toggleBanUserAccountAction,
  updateUserAccountAction,
} from "@/actions/users.actions";
import type {
  DemoDatabase,
  Instansi,
  PekerjaanInput,
  PekerjaanKategori,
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
  pendingPengajuanCount: number;
  pengajuanAttention: boolean;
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
  ajukanPerubahan: (
    pekerjaanId: string,
    input: PekerjaanInput,
    alasanPengajuan: string
  ) => Promise<ActionResult<{ id: string }>>;
  ajukanHapus: (
    pekerjaanId: string,
    alasanPengajuan: string
  ) => Promise<ActionResult<{ id: string }>>;
  batalkanPengajuan: (id: string) => Promise<ActionResult>;
  setujuiPengajuan: (id: string, catatanAdmin: string) => Promise<ActionResult>;
  tolakPengajuan: (
    id: string,
    catatanAdmin: string,
    catatanRevisiField?: Record<string, string>
  ) => Promise<ActionResult>;
  mintaRevisiPengajuan: (
    id: string,
    catatanAdmin: string,
    catatanRevisiField?: Record<string, string>
  ) => Promise<ActionResult>;
  adminUpdatePengajuan: (
    id: string,
    input: PekerjaanInput,
    catatanAdmin?: string
  ) => Promise<ActionResult<{ id: string }>>;
  resubmitRevisiPengajuan: (
    id: string,
    input: PekerjaanInput,
    alasanPengajuan: string
  ) => Promise<ActionResult<{ id: string }>>;
  generateNextNomor: (kategori?: PekerjaanKategori) => Promise<string | null>;
  // Master Data
  addInstansi: (nama: string, kode: string) => Promise<ActionResult<Instansi>>;
  updateInstansi: (
    id: string,
    nama: string,
    kode: string
  ) => Promise<ActionResult<Instansi>>;
  deleteInstansi: (id: string) => Promise<ActionResult>;
  addPerusahaan: (
    nama: string,
    kontak: string,
    alamat: string
  ) => Promise<ActionResult<Perusahaan>>;
  updatePerusahaan: (
    id: string,
    nama: string,
    kontak: string,
    alamat: string
  ) => Promise<ActionResult<Perusahaan>>;
  deletePerusahaan: (id: string) => Promise<ActionResult>;
  // Notifikasi
  markNotificationRead: (id: string) => Promise<ActionResult>;
  markPengajuanNotificationRead: (id: string) => Promise<ActionResult>;
  markAllNotificationsRead: () => Promise<ActionResult>;
  runDeadlineCheck: () => Promise<number | null>;
  // Users (Admin)
  addUser: (data: {
    name: string;
    username: string;
    email?: string;
    password: string;
    role: UserRole;
  }) => Promise<ActionResult<UserAccount>>;
  updateUser: (
    id: string,
    data: { name: string; username?: string; role: UserRole }
  ) => Promise<ActionResult>;
  toggleBanUser: (id: string) => Promise<ActionResult>;
  resetUserPassword: (
    id: string,
    newPassword: string,
    revokeSessions?: boolean
  ) => Promise<ActionResult>;
  deleteUser: (id: string) => Promise<ActionResult>;
  // Pengaturan
  updatePengaturan: (next: PengaturanSistem) => Promise<ActionResult>;
  // Helpers
  getUserName: (userId: string) => string;
  getInstansiName: (id: string) => string;
  getPerusahaanName: (id: string) => string;
  canEditPekerjaan: () => boolean;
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
  const [prevInitialDb, setPrevInitialDb] = React.useState<DemoDatabase>(initialDb);
  if (initialDb !== prevInitialDb) {
    setPrevInitialDb(initialDb);
    setDb(initialDb);
  }

  const [currentUser, setCurrentUser] =
    React.useState<UserAccount>(initialUser);
  const [prevInitialUser, setPrevInitialUser] =
    React.useState<UserAccount>(initialUser);
  if (initialUser !== prevInitialUser) {
    setPrevInitialUser(initialUser);
    setCurrentUser(initialUser);
  }

  const unreadNotifCount = React.useMemo(
    () =>
      db.notifikasi.filter((n) => !n.isRead).length +
      (db.notifikasiPengajuan ?? []).filter((n) => !n.isRead).length,
    [db.notifikasi, db.notifikasiPengajuan]
  );

  const pendingPengajuanCount = React.useMemo(() => {
    if (currentUser.role !== "admin") return 0;
    return (db.pengajuan ?? []).filter((item) => item.status === "MENUNGGU").length;
  }, [currentUser.role, db.pengajuan]);

  const pengajuanAttention = React.useMemo(() => {
    if (currentUser.role !== "operator") return false;
    return (db.pengajuan ?? []).some(
      (item) =>
        item.status === "PERLU_REVISI" ||
        item.status === "DISETUJUI" ||
        item.status === "DITOLAK"
    );
  }, [currentUser.role, db.pengajuan]);

  const logout = React.useCallback(async () => {
    if (isOfflineBrowser()) {
      toast.info("Koneksi internet terputus. Tidak dapat keluar saat offline.");
      return;
    }
    try {
      await authClient.signOut();
      window.location.replace("/login");
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    }
  }, []);

  const generateNextNomor = React.useCallback(
    async (kategori?: PekerjaanKategori): Promise<string | null> => {
      if (isOfflineBrowser()) {
        toast.info(
          "Koneksi internet terputus. Isi nomer secara manual atau coba saat online."
        );
        return null;
      }
      try {
        return await generateNextNomorAction(kategori);
      } catch (err) {
        toast.error(toFriendlyActionError(err).error);
        return null;
      }
    },
    []
  );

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

  const ajukanPerubahan = React.useCallback(
    async (
      pekerjaanId: string,
      input: PekerjaanInput,
      alasanPengajuan: string
    ): Promise<ActionResult<{ id: string }>> => {
      const res = await safeAction(() =>
        createPengajuanUbahAction({
          pekerjaanId,
          alasanPengajuan,
          dataUsulan: input,
        })
      );
      if (!res.ok || !res.id) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      router.refresh();
      return { ok: true, data: { id: res.id } };
    },
    [router]
  );

  const ajukanHapus = React.useCallback(
    async (
      pekerjaanId: string,
      alasanPengajuan: string
    ): Promise<ActionResult<{ id: string }>> => {
      const res = await safeAction(() =>
        createPengajuanHapusAction({ pekerjaanId, alasanPengajuan })
      );
      if (!res.ok || !res.id) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      router.refresh();
      return { ok: true, data: { id: res.id } };
    },
    [router]
  );

  const batalkanPengajuan = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => cancelPengajuanAction({ id }));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const setujuiPengajuan = React.useCallback(
    async (id: string, catatanAdmin: string): Promise<ActionResult> => {
      const res = await safeAction(() =>
        approvePengajuanAction({ id, catatanAdmin })
      );
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const tolakPengajuan = React.useCallback(
    async (
      id: string,
      catatanAdmin: string,
      catatanRevisiField?: Record<string, string>
    ): Promise<ActionResult> => {
      const res = await safeAction(() =>
        rejectPengajuanAction({ id, catatanAdmin, catatanRevisiField })
      );
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const mintaRevisiPengajuan = React.useCallback(
    async (
      id: string,
      catatanAdmin: string,
      catatanRevisiField?: Record<string, string>
    ): Promise<ActionResult> => {
      const res = await safeAction(() =>
        mintaRevisiPengajuanAction({ id, catatanAdmin, catatanRevisiField })
      );
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      router.refresh();
      return { ok: true };
    },
    [router]
  );

  const adminUpdatePengajuan = React.useCallback(
    async (
      id: string,
      input: PekerjaanInput,
      catatanAdmin?: string
    ): Promise<ActionResult<{ id: string }>> => {
      const res = await safeAction(() =>
        adminUpdatePengajuanAction({ id, dataUsulan: input, catatanAdmin })
      );
      if (!res.ok || !res.id) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      router.refresh();
      return { ok: true, data: { id: res.id } };
    },
    [router]
  );

  const resubmitRevisiPengajuan = React.useCallback(
    async (
      id: string,
      input: PekerjaanInput,
      alasanPengajuan: string
    ): Promise<ActionResult<{ id: string }>> => {
      const res = await safeAction(() =>
        resubmitRevisiPengajuanAction({
          id,
          alasanPengajuan,
          dataUsulan: input,
        })
      );
      if (!res.ok || !res.id) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      router.refresh();
      return { ok: true, data: { id: res.id } };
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

  const updateInstansi = React.useCallback(
    async (
      id: string,
      nama: string,
      kode: string
    ): Promise<ActionResult<Instansi>> => {
      const res = await safeAction(() => updateInstansiAction(id, nama, kode));
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      const updated = res.data;
      setDb((prev) => ({
        ...prev,
        instansi: prev.instansi.map((i) => (i.id === id ? updated : i)),
      }));
      router.refresh();
      return { ok: true, data: updated };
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

  const updatePerusahaan = React.useCallback(
    async (
      id: string,
      nama: string,
      kontak: string,
      alamat: string
    ): Promise<ActionResult<Perusahaan>> => {
      const res = await safeAction(() =>
        updatePerusahaanAction(id, nama, kontak, alamat)
      );
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error, offline: res.offline };
      }
      const updated = res.data;
      setDb((prev) => ({
        ...prev,
        perusahaan: prev.perusahaan.map((p) => (p.id === id ? updated : p)),
      }));
      router.refresh();
      return { ok: true, data: updated };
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

  const markPengajuanNotificationRead = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() =>
        markPengajuanNotificationReadAction(id)
      );
      if (!res.ok) {
        if (res.error) toast.error(res.error);
        return { ok: false, error: res.error, offline: res.offline };
      }
      setDb((prev) => ({
        ...prev,
        notifikasiPengajuan: (prev.notifikasiPengajuan ?? []).map((n) =>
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
      notifikasiPengajuan: (prev.notifikasiPengajuan ?? []).map((n) => ({
        ...n,
        isRead: true,
      })),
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
      username: string;
      email?: string;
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
      data: { name: string; username?: string; role: UserRole }
    ): Promise<ActionResult> => {
      const res = await safeAction(() => updateUserAccountAction(id, data));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      const updatedName = res.user?.name ?? data.name;
      const updatedRole = res.user?.role ?? data.role;
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === id
            ? {
                ...u,
                name: updatedName,
                username: res.user?.username ?? data.username ?? u.username,
                role: updatedRole,
              }
            : u
        ),
      }));
      if (id === currentUser.id) {
        setCurrentUser((prev) => ({
          ...prev,
          name: updatedName,
          username: res.user?.username ?? data.username ?? prev.username,
          role: updatedRole,
        }));
      }
      router.refresh();
      return { ok: true };
    },
    [currentUser.id, router]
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
    async (
      id: string,
      newPassword: string,
      revokeSessions = true
    ): Promise<ActionResult> => {
      const res = await safeAction(() =>
        resetUserPasswordAction(id, newPassword, revokeSessions)
      );
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      return { ok: true };
    },
    []
  );

  const deleteUser = React.useCallback(
    async (id: string): Promise<ActionResult> => {
      const res = await safeAction(() => deleteUserAccountAction(id));
      if (!res.ok) return { ok: false, error: res.error, offline: res.offline };
      setDb((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== id),
      }));
      router.refresh();
      return { ok: true };
    },
    [router]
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
    () => currentUser.role === "admin",
    [currentUser]
  );

  const value: AppStoreValue = {
    db,
    currentUser,
    unreadNotifCount,
    pendingPengajuanCount,
    pengajuanAttention,
    logout,
    addPekerjaan,
    updatePekerjaan,
    quickUpdateProgres,
    deletePekerjaan,
    ajukanPerubahan,
    ajukanHapus,
    batalkanPengajuan,
    setujuiPengajuan,
    tolakPengajuan,
    mintaRevisiPengajuan,
    adminUpdatePengajuan,
    resubmitRevisiPengajuan,
    generateNextNomor,
    addInstansi,
    updateInstansi,
    deleteInstansi,
    addPerusahaan,
    updatePerusahaan,
    deletePerusahaan,
    markNotificationRead,
    markPengajuanNotificationRead,
    markAllNotificationsRead,
    runDeadlineCheck,
    addUser,
    updateUser,
    toggleBanUser,
    resetUserPassword,
    deleteUser,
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
