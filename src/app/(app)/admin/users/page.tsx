"use client";

import * as React from "react";
import {
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Trash2,
  UserPlus,
} from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AccessDenied } from "@/components/shared/access-denied";
import { RoleBadge } from "@/components/shared/badges";
import { useAppStore } from "@/components/providers/app-store";
import { formatTanggalID } from "@/lib/format";
import type { UserAccount, UserRole } from "@/types/domain";
import { toast } from "sonner";

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 30;

export default function AdminUsersPage() {
  const {
    db,
    currentUser,
    addUser,
    updateUser,
    toggleBanUser,
    resetUserPassword,
    deleteUser,
  } = useAppStore();

  // Create dialog state
  const [openCreate, setOpenCreate] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newUsername, setNewUsername] = React.useState("");
  const [newRole, setNewRole] = React.useState<UserRole>("operator");
  const [newPassword, setNewPassword] = React.useState("");
  const [newConfirmPassword, setNewConfirmPassword] = React.useState("");
  const [showNewPass, setShowNewPass] = React.useState(false);
  const [showNewConfirmPass, setShowNewConfirmPass] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);

  // Edit dialog state
  const [editUser, setEditUser] = React.useState<UserAccount | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editUsername, setEditUsername] = React.useState("");
  const [editRole, setEditRole] = React.useState<UserRole>("operator");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [savingEdit, setSavingEdit] = React.useState(false);

  // Reset password dialog state
  const [resetTarget, setResetTarget] = React.useState<UserAccount | null>(
    null
  );
  const [resetPass, setResetPass] = React.useState("");
  const [resetConfirm, setResetConfirm] = React.useState("");
  const [showResetPass, setShowResetPass] = React.useState(false);
  const [revokeSessions, setRevokeSessions] = React.useState(true);
  const [resetError, setResetError] = React.useState<string | null>(null);
  const [resetting, setResetting] = React.useState(false);

  // Ban/Unban & Delete confirmation states
  const [banTarget, setBanTarget] = React.useState<UserAccount | null>(null);
  const [togglingBan, setTogglingBan] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<UserAccount | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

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

  const handleOpenCreate = (open: boolean) => {
    setOpenCreate(open);
    if (!open) {
      setCreateError(null);
      setNewConfirmPassword("");
      setShowNewPass(false);
      setShowNewConfirmPass(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    const cleanName = newName.trim();
    const cleanUsername = newUsername.trim();
    if (cleanName.length < 2) {
      setCreateError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (
      cleanUsername.length < USERNAME_MIN_LENGTH ||
      cleanUsername.length > USERNAME_MAX_LENGTH
    ) {
      setCreateError("Username harus 3–30 karakter.");
      return;
    }
    if (newPassword.length < 8) {
      setCreateError("Password awal minimal 8 karakter.");
      return;
    }
    if (newPassword !== newConfirmPassword) {
      setCreateError("Konfirmasi password tidak cocok.");
      return;
    }
    setCreateError(null);
    setCreating(true);
    const res = await addUser({
      name: cleanName,
      username: cleanUsername,
      password: newPassword,
      role: newRole,
    });
    setCreating(false);
    if (!res.ok) {
      setCreateError(res.error ?? "Gagal menambah pengguna.");
      return;
    }
    toast.success(`Akun "${cleanUsername}" (${newRole}) berhasil dibuat.`);
    setNewName("");
    setNewUsername("");
    setNewRole("operator");
    setNewPassword("");
    setNewConfirmPassword("");
    setShowNewPass(false);
    setShowNewConfirmPass(false);
    setCreateError(null);
    setOpenCreate(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser || savingEdit) return;
    const cleanName = editName.trim();
    const cleanUsername = editUsername.trim();
    const isEditingSelf = editUser.id === currentUser.id;
    if (cleanName.length < 2) {
      setEditError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (
      cleanUsername.length < USERNAME_MIN_LENGTH ||
      cleanUsername.length > USERNAME_MAX_LENGTH
    ) {
      setEditError("Username harus 3–30 karakter.");
      return;
    }
    if (isEditingSelf && editRole !== "admin") {
      setEditError("Role akun Anda sendiri tidak dapat diubah dari Admin.");
      return;
    }
    setEditError(null);
    setSavingEdit(true);
    const res = await updateUser(editUser.id, {
      name: cleanName,
      username: cleanUsername,
      role: editRole,
    });
    setSavingEdit(false);
    if (!res.ok) {
      setEditError(res.error ?? "Gagal memperbarui pengguna.");
      return;
    }
    toast.success(`Data "${cleanName}" berhasil diperbarui.`);
    setEditUser(null);
    setEditError(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetting) return;
    if (resetPass.length < 8) {
      setResetError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (resetPass !== resetConfirm) {
      setResetError("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setResetError(null);
    setResetting(true);
    const res = await resetUserPassword(
      resetTarget.id,
      resetPass,
      resetTarget.id !== currentUser.id && revokeSessions
    );
    setResetting(false);
    if (!res.ok) {
      setResetError(res.error ?? "Gagal mereset kata sandi.");
      return;
    }
    toast.success(`Kata sandi "${resetTarget.name}" berhasil diubah.`);
    setResetPass("");
    setResetConfirm("");
    setShowResetPass(false);
    setResetError(null);
    setResetTarget(null);
  };

  const handleConfirmToggleBan = async () => {
    if (!banTarget || togglingBan) return;
    setTogglingBan(true);
    const res = await toggleBanUser(banTarget.id);
    setTogglingBan(false);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal mengubah status akun.");
      return;
    }
    toast.success(
      banTarget.banned
        ? `Akun ${banTarget.name} diaktifkan kembali.`
        : `Akun ${banTarget.name} dinonaktifkan.`
    );
    setBanTarget(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    const res = await deleteUser(deleteTarget.id);
    setDeleting(false);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal menghapus akun pengguna.");
      return;
    }
    toast.success(`Akun "${deleteTarget.name}" berhasil dihapus.`);
    setDeleteTarget(null);
  };

  const totalAdmin = db.users.filter((u) => u.role === "admin").length;
  const totalOperator = db.users.filter((u) => u.role === "operator").length;
  const totalObserver = db.users.filter((u) => u.role === "observer").length;
  const totalActive = db.users.filter((u) => !u.banned).length;
  const editingSelf = editUser?.id === currentUser.id;
  const resettingSelf = resetTarget?.id === currentUser.id;

  return (
    <div className="min-w-0 space-y-4">
      <Card className="min-w-0 overflow-hidden">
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
            onClick={() => {
              setCreateError(null);
              setShowNewPass(false);
              setOpenCreate(true);
            }}
          >
            <UserPlus className="size-3.5 mr-1.5" />
            Tambah Pengguna
          </Button>
        </CardHeader>

        {/* Tabel Pengguna (semua ukuran layar, responsif dengan scroll horizontal) */}
        <div className="overflow-x-auto border-t border-border">
          <Table
            aria-label="Daftar pengguna"
            className="min-w-[700px] [&_thead]:bg-muted/60 [&_tr]:border-slate-300 dark:[&_tr]:border-neutral-600 [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_th]:border-slate-300 [&_td]:border-slate-300 dark:[&_th]:border-neutral-600 dark:[&_td]:border-neutral-600"
          >
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="w-12 text-center">No</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status Akun</TableHead>
                <TableHead className="text-center">Data Diinput</TableHead>
                <TableHead>Dibuat Pada</TableHead>
                <TableHead className="w-16 text-center">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {db.users.map((u, idx) => {
                const count = db.pekerjaan.filter(
                  (p) => !p.deletedAt && p.createdBy === u.id
                ).length;
                const isSelf = u.id === currentUser.id;
                return (
                  <TableRow key={u.id}>
                    <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-semibold text-foreground">
                        {u.name}{" "}
                        {isSelf && (
                          <span className="text-[10px] font-normal text-muted-foreground">
                            (Anda)
                          </span>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {u.username || u.email}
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
                    <TableCell className="text-center text-xs font-semibold tabular-nums">
                      {u.role === "observer" ? "-" : count}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatTanggalID(u.createdAt)}
                    </TableCell>
                    <TableCell className="text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Aksi untuk ${u.name}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          }
                        />
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => {
                              setEditError(null);
                              setEditUser(u);
                              setEditName(u.name);
                              setEditUsername(u.username);
                              setEditRole(u.role);
                            }}
                          >
                            <Pencil className="size-3.5" />
                            <span>Edit Pengguna</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setResetError(null);
                              setResetTarget(u);
                              setResetPass("");
                              setResetConfirm("");
                              setShowResetPass(false);
                              setRevokeSessions(true);
                            }}
                          >
                            <KeyRound className="size-3.5" />
                            <span>Reset Kata Sandi</span>
                          </DropdownMenuItem>
                          {!isSelf && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant={u.banned ? "default" : "destructive"}
                                onClick={() => setBanTarget(u)}
                              >
                                {u.banned ? (
                                  <>
                                    <CheckCircle2 className="size-3.5" />
                                    <span>Aktifkan Akun</span>
                                  </>
                                ) : (
                                  <>
                                    <Ban className="size-3.5" />
                                    <span>Nonaktifkan Akun</span>
                                  </>
                                )}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(u)}
                              >
                                <Trash2 className="size-3.5" />
                                <span>Hapus Akun</span>
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Dialog Tambah User */}
      <Dialog open={openCreate} onOpenChange={handleOpenCreate}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Akun Pengguna</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-name">Nama Lengkap</Label>
              <Input
                id="create-name"
                placeholder="cth: Siti Rahmawati"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={creating}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-username">Username</Label>
              <Input
                id="create-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="cth: siti.rahma"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                disabled={creating}
              />
              <p className="text-[11px] text-muted-foreground">
                Minimal 3 karakter (maksimal 30 karakter).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                items={createRoleItems}
                value={newRole}
                onValueChange={(v) => setNewRole((v ?? "operator") as UserRole)}
                disabled={creating}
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
              <Label htmlFor="create-password">Password Awal</Label>
              <div className="relative">
                <Input
                  id="create-password"
                  type={showNewPass ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className="pr-9"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={creating}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Tampilkan kata sandi"
                >
                  {showNewPass ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-password-confirm">Konfirmasi Password</Label>
              <div className="relative">
                <Input
                  id="create-password-confirm"
                  type={showNewConfirmPass ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Ulangi password awal"
                  className="pr-9"
                  value={newConfirmPassword}
                  onChange={(e) => setNewConfirmPassword(e.target.value)}
                  disabled={creating}
                />
                <button
                  type="button"
                  onClick={() => setShowNewConfirmPass((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Tampilkan konfirmasi password"
                >
                  {showNewConfirmPass ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            {createError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {createError}
              </p>
            )}
            <DialogFooter className="flex-row! pt-2 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button
                type="button"
                variant="outline"
                disabled={creating}
                onClick={() => handleOpenCreate(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={creating}>
                {creating && (
                  <SquareLoader
                    size="xs"
                    className="mr-2"
                    squareClassName="bg-primary-foreground"
                  />
                )}
                Buat Akun
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Edit User */}
      <Dialog
        open={Boolean(editUser)}
        onOpenChange={(open) => {
          if (!open && !savingEdit) {
            setEditUser(null);
            setEditError(null);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Pengguna</DialogTitle>
            <DialogDescription className="font-mono">
              @{editUser?.username || editUser?.email}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">Nama Lengkap</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={savingEdit}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-username">Username</Label>
              <Input
                id="edit-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="cth: siti.rahma"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                disabled={savingEdit}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                items={editRoleItems}
                value={editRole}
                onValueChange={(v) => setEditRole((v ?? "operator") as UserRole)}
                disabled={savingEdit || editingSelf}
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
              {editingSelf && (
                <p className="text-[11px] text-muted-foreground">
                  Role akun Anda sendiri tidak dapat diturunkan untuk mencegah terkunci keluar.
                </p>
              )}
            </div>
            {editError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {editError}
              </p>
            )}
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={savingEdit}
                onClick={() => {
                  setEditUser(null);
                  setEditError(null);
                }}
              >
                Batal
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && (
                  <SquareLoader
                    size="xs"
                    className="mr-2"
                    squareClassName="bg-primary-foreground"
                  />
                )}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Reset Password */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open && !resetting) {
            setResetTarget(null);
            setResetError(null);
            setShowResetPass(false);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Kata Sandi</DialogTitle>
            <DialogDescription>
              Atur kata sandi baru untuk <strong>{resetTarget?.name}</strong> (
              <span className="font-mono">
                @{resetTarget?.username || resetTarget?.email}
              </span>
              ).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => void handleResetPassword(e)}
            className="space-y-3 py-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="reset-password">Kata Sandi Baru</Label>
              <div className="relative">
                <Input
                  id="reset-password"
                  type={showResetPass ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className="pr-9"
                  value={resetPass}
                  onChange={(e) => setResetPass(e.target.value)}
                  disabled={resetting}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPass((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Tampilkan kata sandi"
                >
                  {showResetPass ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reset-password-confirm">
                Konfirmasi Kata Sandi Baru
              </Label>
              <Input
                id="reset-password-confirm"
                type={showResetPass ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi baru"
                value={resetConfirm}
                onChange={(e) => setResetConfirm(e.target.value)}
                disabled={resetting}
              />
            </div>
            {!resettingSelf && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={revokeSessions}
                  onChange={(e) => setRevokeSessions(e.target.checked)}
                  disabled={resetting}
                  className="size-4 rounded border-border accent-primary"
                />
                <span>Keluarkan pengguna dari semua perangkat aktif</span>
              </label>
            )}
            {resetError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {resetError}
              </p>
            )}
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={resetting}
                onClick={() => {
                  setResetTarget(null);
                  setResetError(null);
                  setShowResetPass(false);
                }}
              >
                Batal
              </Button>
              <Button type="submit" disabled={resetting}>
                {resetting && (
                  <SquareLoader
                    size="xs"
                    className="mr-2"
                    squareClassName="bg-primary-foreground"
                  />
                )}
                Simpan Kata Sandi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Nonaktifkan / Aktifkan Akun */}
      <AlertDialog
        open={Boolean(banTarget)}
        onOpenChange={(open) => {
          if (!open && !togglingBan) setBanTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {banTarget?.banned ? "Aktifkan kembali akun?" : "Nonaktifkan akun?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {banTarget?.banned ? (
                <>
                  Akun <strong>{banTarget.name}</strong> (
                  <span className="font-mono">@{banTarget.username}</span>) akan
                  dapat masuk kembali ke sistem.
                </>
              ) : (
                <>
                  Akun <strong>{banTarget?.name}</strong> (
                  <span className="font-mono">@{banTarget?.username}</span>) akan
                  langsung dikeluarkan dari semua perangkat aktif dan tidak dapat
                  login hingga diaktifkan kembali.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={togglingBan}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={togglingBan}
              className={
                banTarget?.banned
                  ? undefined
                  : "bg-destructive text-white hover:bg-destructive/90"
              }
              onClick={() => void handleConfirmToggleBan()}
            >
              {banTarget?.banned ? "Aktifkan" : "Nonaktifkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Konfirmasi Hapus Akun */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus akun secara permanen?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun <strong>{deleteTarget?.name}</strong> (
              <span className="font-mono">@{deleteTarget?.username}</span>) akan
              dihapus permanen jika tidak memiliki riwayat data pekerjaan. Jika
              sudah memiliki riwayat, gunakan <strong>Nonaktifkan Akun</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void handleConfirmDelete()}
            >
              Hapus Permanen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
