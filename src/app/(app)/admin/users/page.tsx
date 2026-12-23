"use client";

import * as React from "react";
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Pencil,
  UserPlus,
} from "lucide-react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AccessDenied } from "@/components/shared/access-denied";
import { RoleBadge } from "@/components/shared/badges";
import { useAppStore } from "@/components/providers/app-store";
import { formatTanggalID, getInitials } from "@/lib/format";
import type { UserAccount, UserRole } from "@/types/domain";
import { toast } from "sonner";

export default function AdminUsersPage() {
  const {
    db,
    currentUser,
    addUser,
    updateUser,
    toggleBanUser,
    resetUserPassword,
  } = useAppStore();

  const [openCreate, setOpenCreate] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newRole, setNewRole] = React.useState<UserRole>("operator");
  const [newPassword, setNewPassword] = React.useState("");

  const [editUser, setEditUser] = React.useState<UserAccount | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editRole, setEditRole] = React.useState<UserRole>("operator");

  const [resetTarget, setResetTarget] = React.useState<UserAccount | null>(
    null
  );
  const [resetPass, setResetPass] = React.useState("");

  const createRoleItems = React.useMemo(
    () => [
      { value: "operator", label: "Operator (User Input)" },
      { value: "observer", label: "Observer (Monitoring Saja)" },
      { value: "admin", label: "Admin (Monitoring & Export)" },
    ],
    []
  );
  const editRoleItems = React.useMemo(
    () => [
      { value: "operator", label: "Operator (User Input)" },
      { value: "observer", label: "Observer (Monitoring Saja)" },
      { value: "admin", label: "Admin" },
    ],
    []
  );

  if (currentUser?.role !== "admin") {
    return <AccessDenied />;
  }

  const handleCreate = async () => {
    if (newName.trim().length < 2 || !newEmail.includes("@")) {
      toast.error("Masukkan nama dan email yang valid.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password awal minimal 8 karakter.");
      return;
    }
    const res = await addUser({
      name: newName,
      email: newEmail,
      password: newPassword,
      role: newRole,
    });
    if (!res.ok) {
      toast.error(res.error ?? "Gagal menambah user.");
      return;
    }
    toast.success(`Akun "${newName}" (${newRole}) berhasil dibuat.`);
    setNewName("");
    setNewEmail("");
    setNewRole("operator");
    setNewPassword("");
    setOpenCreate(false);
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    if (editName.trim().length < 2) {
      toast.error("Nama tidak boleh kosong.");
      return;
    }
    const res = await updateUser(editUser.id, {
      name: editName,
      role: editRole,
    });
    if (!res.ok) {
      toast.error(res.error ?? "Gagal memperbarui pengguna.");
      return;
    }
    toast.success("Data pengguna berhasil diperbarui.");
    setEditUser(null);
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    if (resetPass.length < 8) {
      toast.error("Password baru minimal 8 karakter.");
      return;
    }
    const res = await resetUserPassword(resetTarget.id, resetPass);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal mereset password.");
      return;
    }
    toast.success(`Password "${resetTarget.name}" berhasil diubah.`);
    setResetPass("");
    setResetTarget(null);
  };

  const totalAdmin = db.users.filter((u) => u.role === "admin").length;
  const totalOperator = db.users.filter((u) => u.role === "operator").length;
  const totalObserver = db.users.filter((u) => u.role === "observer").length;
  const totalActive = db.users.filter((u) => !u.banned).length;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-sm font-semibold">
              Daftar Pengguna
            </CardTitle>
            <CardDescription className="text-xs">
              {db.users.length} akun • {totalActive} aktif • {totalAdmin} admin •{" "}
              {totalOperator} operator • {totalObserver} observer
            </CardDescription>
          </div>
          <Button
            className="h-9 md:h-8 px-3 text-xs w-full sm:w-auto"
            onClick={() => setOpenCreate(true)}
          >
            <UserPlus className="size-3.5 mr-1.5" />
            Tambah Pengguna
          </Button>
        </CardHeader>

        {/* Tampilan Mobile (< md): Card List */}
        <div className="divide-y divide-border border-t border-border md:hidden">
          {db.users.map((u) => {
            const count = db.pekerjaan.filter(
              (p) => !p.deletedAt && p.createdBy === u.id
            ).length;
            const isSelf = u.id === currentUser.id;
            return (
              <div key={u.id} className="flex items-start justify-between gap-3 p-3.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Avatar className="size-9 shrink-0 mt-0.5">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {getInitials(u.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-semibold">
                      {u.name}{" "}
                      {isSelf && (
                        <span className="text-[11px] font-normal text-muted-foreground">
                          (Anda)
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <RoleBadge role={u.role} />
                      {u.banned ? (
                        <Badge
                          variant="outline"
                          className="border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 text-[10px]"
                        >
                          Nonaktif
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px]"
                        >
                          Aktif
                        </Badge>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        • {u.role === "observer" ? "Hanya baca" : `${count} data`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    title="Edit User"
                    onClick={() => {
                      setEditUser(u);
                      setEditName(u.name);
                      setEditRole(u.role);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    title="Reset Password"
                    onClick={() => {
                      setResetTarget(u);
                      setResetPass("");
                    }}
                  >
                    <KeyRound className="size-4" />
                  </Button>
                  {!isSelf && (
                    <Button
                      variant="ghost"
                      size="icon"
                      title={u.banned ? "Aktifkan Akun" : "Nonaktifkan Akun"}
                      className={
                        u.banned
                          ? "size-9 text-emerald-600 hover:text-emerald-700"
                          : "size-9 text-rose-600 hover:text-rose-700"
                      }
                      onClick={async () => {
                        const res = await toggleBanUser(u.id);
                        if (!res.ok) {
                          toast.error(res.error ?? "Gagal mengubah status.");
                          return;
                        }
                        toast.success(
                          u.banned
                            ? `Akun ${u.name} diaktifkan kembali.`
                            : `Akun ${u.name} dinonaktifkan.`
                        );
                      }}
                    >
                      {u.banned ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <Ban className="size-4" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Tampilan iPad & Desktop (md+): Tabel */}
        <div className="hidden md:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead>Pengguna</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status Akun</TableHead>
                <TableHead className="text-center">Data Diinput</TableHead>
                <TableHead className="hidden lg:table-cell">Dibuat Pada</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {db.users.map((u) => {
                const count = db.pekerjaan.filter(
                  (p) => !p.deletedAt && p.createdBy === u.id
                ).length;
                const isSelf = u.id === currentUser.id;
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8">
                          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                            {getInitials(u.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-xs font-semibold">
                            {u.name}{" "}
                            {isSelf && (
                              <span className="text-[10px] font-normal text-muted-foreground">
                                (Anda)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={u.role} />
                    </TableCell>
                    <TableCell>
                      {u.banned ? (
                        <Badge
                          variant="outline"
                          className="border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                        >
                          Nonaktif
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          Aktif
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center text-xs font-semibold">
                      {u.role === "observer" ? "-" : count}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                      {formatTanggalID(u.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Edit User"
                          onClick={() => {
                            setEditUser(u);
                            setEditName(u.name);
                            setEditRole(u.role);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Reset Password"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPass("");
                          }}
                        >
                          <KeyRound className="size-3.5" />
                        </Button>
                        {!isSelf && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title={u.banned ? "Aktifkan Akun" : "Nonaktifkan Akun"}
                            className={
                              u.banned
                                ? "text-emerald-600 hover:text-emerald-700"
                                : "text-rose-600 hover:text-rose-700"
                            }
                            onClick={async () => {
                              const res = await toggleBanUser(u.id);
                              if (!res.ok) {
                                toast.error(res.error ?? "Gagal mengubah status.");
                                return;
                              }
                              toast.success(
                                u.banned
                                  ? `Akun ${u.name} diaktifkan kembali.`
                                  : `Akun ${u.name} dinonaktifkan.`
                              );
                            }}
                          >
                            {u.banned ? (
                              <CheckCircle2 className="size-3.5" />
                            ) : (
                              <Ban className="size-3.5" />
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Dialog Tambah User */}
      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Akun Pengguna</DialogTitle>
            <DialogDescription>
              Pengguna baru akan dapat login sesuai role yang diberikan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input
                placeholder="cth: Siti Rahmawati"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="nama@arsipku.id"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                items={createRoleItems}
                value={newRole}
                onValueChange={(v) => setNewRole((v ?? "operator") as UserRole)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="operator">Operator (User Input)</SelectItem>
                  <SelectItem value="observer">Observer (Monitoring Saja)</SelectItem>
                  <SelectItem value="admin">Admin (Monitoring &amp; Export)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Password Awal</Label>
              <Input
                type="password"
                placeholder="Minimal 8 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenCreate(false)}>
              Batal
            </Button>
            <Button onClick={() => void handleCreate()}>Buat Akun</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Edit User */}
      <Dialog
        open={Boolean(editUser)}
        onOpenChange={(open) => !open && setEditUser(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Pengguna</DialogTitle>
            <DialogDescription>{editUser?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                items={editRoleItems}
                value={editRole}
                onValueChange={(v) => setEditRole((v ?? "operator") as UserRole)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="operator">Operator (User Input)</SelectItem>
                  <SelectItem value="observer">Observer (Monitoring Saja)</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>
              Batal
            </Button>
            <Button onClick={() => void handleSaveEdit()}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Reset Password */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => !open && setResetTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Kata Sandi</DialogTitle>
            <DialogDescription>
              Atur kata sandi baru untuk <strong>{resetTarget?.name}</strong> (
              {resetTarget?.email}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Kata Sandi Baru</Label>
            <Input
              type="password"
              placeholder="Minimal 8 karakter"
              value={resetPass}
              onChange={(e) => setResetPass(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Batal
            </Button>
            <Button onClick={() => void handleResetPassword()}>
              Simpan Kata Sandi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
