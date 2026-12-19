"use client";

import * as React from "react";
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
import {
  buildNotifikasiFromPekerjaan,
  createInitialDemoDatabase,
} from "@/lib/mock-data";

const STORAGE_DB_KEY = "sipekerja_demo_db_v1";
const STORAGE_AUTH_KEY = "sipekerja_demo_user_id_v1";

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

interface AppStoreValue {
  db: DemoDatabase;
  hydrated: boolean;
  currentUser: UserAccount | null;
  unreadNotifCount: number;
  // Auth
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
  quickSwitchRole: (role: UserRole) => void;
  // Pekerjaan
  addPekerjaan: (input: PekerjaanInput) => Pekerjaan;
  updatePekerjaan: (id: string, input: PekerjaanInput) => Pekerjaan | null;
  quickUpdateProgres: (
    id: string,
    bobotBaru: number,
    statusBaru: PekerjaanStatus,
    catatan: string
  ) => void;
  deletePekerjaan: (id: string) => void;
  generateNextNomor: () => string;
  // Master Data
  addInstansi: (nama: string, kode: string) => Instansi;
  updateInstansi: (id: string, nama: string, kode: string) => void;
  deleteInstansi: (id: string) => { ok: boolean; error?: string };
  addPerusahaan: (nama: string, kontak: string, alamat: string) => Perusahaan;
  updatePerusahaan: (id: string, nama: string, kontak: string, alamat: string) => void;
  deletePerusahaan: (id: string) => { ok: boolean; error?: string };
  // Notifikasi
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  runDeadlineCheck: () => number;
  // Users (Admin)
  addUser: (data: { name: string; email: string; role: UserRole }) => {
    ok: boolean;
    error?: string;
  };
  updateUser: (id: string, data: { name: string; role: UserRole }) => void;
  toggleBanUser: (id: string) => void;
  // Pengaturan
  updatePengaturan: (next: PengaturanSistem) => void;
  // Reset demo
  resetDemoData: () => void;
  // Helpers
  getUserName: (userId: string) => string;
  getInstansiName: (id: string) => string;
  getPerusahaanName: (id: string) => string;
  canEditPekerjaan: (p: Pekerjaan) => boolean;
}

const AppStoreContext = React.createContext<AppStoreValue | null>(null);

const EMPTY_DB: DemoDatabase = {
  users: [],
  instansi: [],
  perusahaan: [],
  pekerjaan: [],
  riwayat: [],
  notifikasi: [],
  pengaturan: {
    thresholdPeringatan: 7,
    thresholdKritis: 3,
    highlightBarisKritis: true,
    kopNamaInstansi: "",
    kopSubjudul: "",
    kopAlamat: "",
    kopKota: "",
    kopNamaPejabat: "",
    kopJabatanPejabat: "",
    kopNipPejabat: "",
    prefixNomorOtomatis: "PKJ-2026-",
  },
};

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = React.useState<DemoDatabase>(EMPTY_DB);
  const [currentUserId, setCurrentUserId] = React.useState<string | null>(
    "usr-admin-1"
  );
  const [hydrated, setHydrated] = React.useState(false);

  // Hydrate dari localStorage hanya di client (menghindari new Date() saat prerender Next.js 16)
  React.useEffect(() => {
    try {
      const savedDb = window.localStorage.getItem(STORAGE_DB_KEY);
      if (savedDb) {
        const parsed = JSON.parse(savedDb) as DemoDatabase;
        if (parsed && Array.isArray(parsed.pekerjaan) && parsed.pengaturan) {
          setDb(parsed);
        } else {
          setDb(createInitialDemoDatabase());
        }
      } else {
        setDb(createInitialDemoDatabase());
      }
      const savedUser = window.localStorage.getItem(STORAGE_AUTH_KEY);
      if (savedUser === "__LOGGED_OUT__") {
        setCurrentUserId(null);
      } else if (savedUser) {
        setCurrentUserId(savedUser);
      }
    } catch {
      setDb(createInitialDemoDatabase());
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db));
    } catch {
      // Bisa penuh jika user mengunggah banyak gambar besar
    }
  }, [db, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_AUTH_KEY,
        currentUserId ?? "__LOGGED_OUT__"
      );
    } catch {
      // ignore
    }
  }, [currentUserId, hydrated]);

  const currentUser = React.useMemo(() => {
    if (!currentUserId) return null;
    return db.users.find((u) => u.id === currentUserId) ?? null;
  }, [db.users, currentUserId]);

  const unreadNotifCount = React.useMemo(
    () =>
      db.notifikasi.filter((n) => {
        if (n.isRead) return false;
        const p = db.pekerjaan.find((x) => x.id === n.pekerjaanId && !x.deletedAt);
        if (!p) return false;
        if (currentUser?.role === "operator") {
          return p.createdBy === currentUser.id;
        }
        return true;
      }).length,
    [db.notifikasi, db.pekerjaan, currentUser]
  );

  const login = React.useCallback(
    (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password.trim()) {
        return { ok: false, error: "Email dan kata sandi wajib diisi." };
      }
      const user = db.users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        return {
          ok: false,
          error:
            "Akun tidak ditemukan. Gunakan admin@sipekerja.go.id atau operator@sipekerja.go.id.",
        };
      }
      if (user.banned) {
        return {
          ok: false,
          error: "Akun Anda sedang dinonaktifkan oleh Administrator.",
        };
      }
      setCurrentUserId(user.id);
      return { ok: true };
    },
    [db.users]
  );

  const logout = React.useCallback(() => {
    setCurrentUserId(null);
  }, []);

  const quickSwitchRole = React.useCallback(
    (role: UserRole) => {
      const target = db.users.find((u) => u.role === role && !u.banned);
      if (target) {
        setCurrentUserId(target.id);
      }
    },
    [db.users]
  );

  const generateNextNomor = React.useCallback(() => {
    const prefix = db.pengaturan.prefixNomorOtomatis || "PKJ-2026-";
    let maxNum = 0;
    db.pekerjaan.forEach((p) => {
      if (p.nomer.startsWith(prefix)) {
        const num = parseInt(p.nomer.slice(prefix.length), 10);
        if (Number.isFinite(num) && num > maxNum) maxNum = num;
      }
    });
    return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
  }, [db.pekerjaan, db.pengaturan.prefixNomorOtomatis]);

  const addPekerjaan = React.useCallback(
    (input: PekerjaanInput): Pekerjaan => {
      const now = new Date().toISOString();
      const id = uid("pkj");
      const actorId = currentUser?.id ?? "usr-admin-1";
      const created: Pekerjaan = {
        id,
        nomer: input.nomer.trim(),
        namaPekerjaan: input.namaPekerjaan.trim(),
        instansiId: input.instansiId,
        perusahaanId: input.perusahaanId,
        rabNominal: Number(input.rabNominal) || 0,
        rabFileName: input.rabFileName ?? null,
        rabFileUrl: input.rabFileUrl ?? null,
        nilaiKontrak: Number(input.nilaiKontrak) || 0,
        masaMulai: input.masaMulai,
        masaSelesai: input.masaSelesai,
        bobotProgres: Math.min(100, Math.max(0, Number(input.bobotProgres) || 0)),
        status: input.status,
        keterangan: input.keterangan.trim(),
        gambar: input.gambar.map((g, i) => ({
          ...g,
          pekerjaanId: id,
          urutan: i + 1,
        })),
        createdBy: actorId,
        updatedBy: actorId,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };

      setDb((prev) => {
        const pekerjaan = [created, ...prev.pekerjaan];
        const riwayat = [
          {
            id: uid("riw"),
            pekerjaanId: id,
            bobotLama: 0,
            bobotBaru: created.bobotProgres,
            statusLama: "DRAFT" as PekerjaanStatus,
            statusBaru: created.status,
            catatan:
              input.catatanPerubahan?.trim() || "Pencatatan pekerjaan awal.",
            changedBy: actorId,
            createdAt: now,
          },
          ...prev.riwayat,
        ];
        const notifikasi = buildNotifikasiFromPekerjaan(
          pekerjaan,
          prev.pengaturan,
          prev.notifikasi
        );
        return { ...prev, pekerjaan, riwayat, notifikasi };
      });

      return created;
    },
    [currentUser]
  );

  const updatePekerjaan = React.useCallback(
    (id: string, input: PekerjaanInput): Pekerjaan | null => {
      const actorId = currentUser?.id ?? "usr-admin-1";
      const now = new Date().toISOString();
      let updatedRecord: Pekerjaan | null = null;

      setDb((prev) => {
        const existing = prev.pekerjaan.find((p) => p.id === id);
        if (!existing) return prev;

        const nextBobot = Math.min(100, Math.max(0, Number(input.bobotProgres) || 0));
        const updated: Pekerjaan = {
          ...existing,
          nomer: input.nomer.trim(),
          namaPekerjaan: input.namaPekerjaan.trim(),
          instansiId: input.instansiId,
          perusahaanId: input.perusahaanId,
          rabNominal: Number(input.rabNominal) || 0,
          rabFileName: input.rabFileName ?? null,
          rabFileUrl: input.rabFileUrl ?? null,
          nilaiKontrak: Number(input.nilaiKontrak) || 0,
          masaMulai: input.masaMulai,
          masaSelesai: input.masaSelesai,
          bobotProgres: nextBobot,
          status: input.status,
          keterangan: input.keterangan.trim(),
          gambar: input.gambar.map((g, i) => ({
            ...g,
            pekerjaanId: id,
            urutan: i + 1,
          })),
          updatedBy: actorId,
          updatedAt: now,
        };
        updatedRecord = updated;

        const pekerjaan = prev.pekerjaan.map((p) => (p.id === id ? updated : p));
        const shouldLog =
          existing.bobotProgres !== updated.bobotProgres ||
          existing.status !== updated.status ||
          Boolean(input.catatanPerubahan?.trim());

        const riwayat = shouldLog
          ? [
              {
                id: uid("riw"),
                pekerjaanId: id,
                bobotLama: existing.bobotProgres,
                bobotBaru: updated.bobotProgres,
                statusLama: existing.status,
                statusBaru: updated.status,
                catatan:
                  input.catatanPerubahan?.trim() ||
                  "Pembaruan data pekerjaan.",
                changedBy: actorId,
                createdAt: now,
              },
              ...prev.riwayat,
            ]
          : prev.riwayat;

        const notifikasi = buildNotifikasiFromPekerjaan(
          pekerjaan,
          prev.pengaturan,
          prev.notifikasi
        );

        return { ...prev, pekerjaan, riwayat, notifikasi };
      });

      return updatedRecord;
    },
    [currentUser]
  );

  const quickUpdateProgres = React.useCallback(
    (
      id: string,
      bobotBaru: number,
      statusBaru: PekerjaanStatus,
      catatan: string
    ) => {
      const actorId = currentUser?.id ?? "usr-admin-1";
      const now = new Date().toISOString();
      setDb((prev) => {
        const existing = prev.pekerjaan.find((p) => p.id === id);
        if (!existing) return prev;
        const clamped = Math.min(100, Math.max(0, Number(bobotBaru) || 0));
        const updated: Pekerjaan = {
          ...existing,
          bobotProgres: clamped,
          status: statusBaru,
          updatedBy: actorId,
          updatedAt: now,
        };
        const pekerjaan = prev.pekerjaan.map((p) => (p.id === id ? updated : p));
        const riwayat = [
          {
            id: uid("riw"),
            pekerjaanId: id,
            bobotLama: existing.bobotProgres,
            bobotBaru: clamped,
            statusLama: existing.status,
            statusBaru,
            catatan: catatan.trim() || "Pembaruan cepat bobot progres.",
            changedBy: actorId,
            createdAt: now,
          },
          ...prev.riwayat,
        ];
        const notifikasi = buildNotifikasiFromPekerjaan(
          pekerjaan,
          prev.pengaturan,
          prev.notifikasi
        );
        return { ...prev, pekerjaan, riwayat, notifikasi };
      });
    },
    [currentUser]
  );

  const deletePekerjaan = React.useCallback((id: string) => {
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      pekerjaan: prev.pekerjaan.map((p) =>
        p.id === id ? { ...p, deletedAt: now } : p
      ),
    }));
  }, []);

  const addInstansi = React.useCallback((nama: string, kode: string) => {
    const created: Instansi = {
      id: uid("ins"),
      nama: nama.trim(),
      kode: kode.trim().toUpperCase(),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, instansi: [...prev.instansi, created] }));
    return created;
  }, []);

  const updateInstansi = React.useCallback(
    (id: string, nama: string, kode: string) => {
      setDb((prev) => ({
        ...prev,
        instansi: prev.instansi.map((i) =>
          i.id === id
            ? { ...i, nama: nama.trim(), kode: kode.trim().toUpperCase() }
            : i
        ),
      }));
    },
    []
  );

  const deleteInstansi = React.useCallback(
    (id: string) => {
      const used = db.pekerjaan.some((p) => !p.deletedAt && p.instansiId === id);
      if (used) {
        return {
          ok: false,
          error: "Instansi masih digunakan oleh data pekerjaan aktif.",
        };
      }
      setDb((prev) => ({
        ...prev,
        instansi: prev.instansi.filter((i) => i.id !== id),
      }));
      return { ok: true };
    },
    [db.pekerjaan]
  );

  const addPerusahaan = React.useCallback(
    (nama: string, kontak: string, alamat: string) => {
      const created: Perusahaan = {
        id: uid("per"),
        nama: nama.trim(),
        kontak: kontak.trim(),
        alamat: alamat.trim(),
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({ ...prev, perusahaan: [...prev.perusahaan, created] }));
      return created;
    },
    []
  );

  const updatePerusahaan = React.useCallback(
    (id: string, nama: string, kontak: string, alamat: string) => {
      setDb((prev) => ({
        ...prev,
        perusahaan: prev.perusahaan.map((p) =>
          p.id === id
            ? {
                ...p,
                nama: nama.trim(),
                kontak: kontak.trim(),
                alamat: alamat.trim(),
              }
            : p
        ),
      }));
    },
    []
  );

  const deletePerusahaan = React.useCallback(
    (id: string) => {
      const used = db.pekerjaan.some(
        (p) => !p.deletedAt && p.perusahaanId === id
      );
      if (used) {
        return {
          ok: false,
          error: "Perusahaan masih digunakan oleh data pekerjaan aktif.",
        };
      }
      setDb((prev) => ({
        ...prev,
        perusahaan: prev.perusahaan.filter((p) => p.id !== id),
      }));
      return { ok: true };
    },
    [db.pekerjaan]
  );

  const markNotificationRead = React.useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        notifikasi: prev.notifikasi.map((n) =>
          n.id === id
            ? { ...n, isRead: true, readAt: now, readBy: currentUser?.id ?? null }
            : n
        ),
      }));
    },
    [currentUser]
  );

  const markAllNotificationsRead = React.useCallback(() => {
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      notifikasi: prev.notifikasi.map((n) =>
        n.isRead
          ? n
          : { ...n, isRead: true, readAt: now, readBy: currentUser?.id ?? null }
      ),
    }));
  }, [currentUser]);

  const runDeadlineCheck = React.useCallback(() => {
    let added = 0;
    setDb((prev) => {
      const before = prev.notifikasi.length;
      const next = buildNotifikasiFromPekerjaan(
        prev.pekerjaan,
        prev.pengaturan,
        prev.notifikasi
      );
      added = next.length - before;
      return { ...prev, notifikasi: next };
    });
    return added;
  }, []);

  const addUser = React.useCallback(
    (data: { name: string; email: string; role: UserRole }) => {
      const normalized = data.email.trim().toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, error: "Email sudah terdaftar di sistem." };
      }
      const created: UserAccount = {
        id: uid("usr"),
        name: data.name.trim(),
        email: normalized,
        role: data.role,
        banned: false,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({ ...prev, users: [created, ...prev.users] }));
      return { ok: true };
    },
    [db.users]
  );

  const updateUser = React.useCallback(
    (id: string, data: { name: string; role: UserRole }) => {
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === id ? { ...u, name: data.name.trim(), role: data.role } : u
        ),
      }));
    },
    []
  );

  const toggleBanUser = React.useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === id ? { ...u, banned: !u.banned } : u
      ),
    }));
  }, []);

  const updatePengaturan = React.useCallback((next: PengaturanSistem) => {
    setDb((prev) => ({
      ...prev,
      pengaturan: next,
      notifikasi: buildNotifikasiFromPekerjaan(
        prev.pekerjaan,
        next,
        prev.notifikasi
      ),
    }));
  }, []);

  const resetDemoData = React.useCallback(() => {
    const fresh = createInitialDemoDatabase();
    setDb(fresh);
    setCurrentUserId("usr-admin-1");
    try {
      window.localStorage.removeItem(STORAGE_DB_KEY);
      window.localStorage.setItem(STORAGE_AUTH_KEY, "usr-admin-1");
    } catch {
      // ignore
    }
  }, []);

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
      if (!currentUser) return false;
      if (currentUser.role === "admin") return true;
      return p.createdBy === currentUser.id;
    },
    [currentUser]
  );

  const value: AppStoreValue = {
    db,
    hydrated,
    currentUser,
    unreadNotifCount,
    login,
    logout,
    quickSwitchRole,
    addPekerjaan,
    updatePekerjaan,
    quickUpdateProgres,
    deletePekerjaan,
    generateNextNomor,
    addInstansi,
    updateInstansi,
    deleteInstansi,
    addPerusahaan,
    updatePerusahaan,
    deletePerusahaan,
    markNotificationRead,
    markAllNotificationsRead,
    runDeadlineCheck,
    addUser,
    updateUser,
    toggleBanUser,
    updatePengaturan,
    resetDemoData,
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
