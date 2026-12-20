import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type { UserRole } from '../../types/auth';
import type { DummyUser } from '../../types/data';
import { getInitials, ROLE_LABEL } from '../../data';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  NativeSelect,
  SearchInput,
  SelectInput,
  tableClasses,
  TextInput,
  Toggle,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { Pagination } from './Pagination';

const PAGE_SIZE = 5;

const AVATAR_TONES = [
  'bg-blue-100 text-[#1D4ED8]',
  'bg-emerald-100 text-emerald-700',
  'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-700',
  'bg-rose-100 text-rose-700',
];

function getAvatarTone(id: number): string {
  return AVATAR_TONES[Math.abs(id) % AVATAR_TONES.length];
}

interface UsersTabProps {
  users: DummyUser[];
  onAddUser: (user: DummyUser) => void;
  onUpdateUser: (user: DummyUser) => void;
  onDeleteUser: (userId: number) => void;
}

export function UsersTab({ users, onAddUser, onUpdateUser, onDeleteUser }: UsersTabProps) {
  const { showToast } = useToast();

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  // Popup 1a: Detail & Edit User
  const [editingUser, setEditingUser] = useState<DummyUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Popup 1b: Tambah Pengguna Baru
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>('cleaner');
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [addError, setAddError] = useState('');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.is_active) return false;
      if (statusFilter === 'inactive' && u.is_active) return false;
      if (q) {
        const matchName = u.full_name.toLowerCase().includes(q);
        const matchUser = u.username.toLowerCase().includes(q) || `@${u.username.toLowerCase()}`.includes(q);
        if (!matchName && !matchUser) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleRefresh = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
    showToast('Daftar pengguna berhasil disegarkan.', 'info');
  };

  const openEditModal = (user: DummyUser) => {
    setEditingUser(user);
    setEditFullName(user.full_name);
    setEditUsername(user.username);
    setEditIsActive(user.is_active);
    setConfirmDelete(false);
  };

  const handleSaveEdit = () => {
    if (!editingUser) return;
    const trimmedName = editFullName.trim();
    const trimmedUsername = editUsername.trim().replace(/^@/, '').toLowerCase();
    if (!trimmedName || !trimmedUsername) {
      showToast('Nama lengkap dan username wajib diisi.', 'error');
      return;
    }
    const duplicate = users.some(
      (u) => u.id !== editingUser.id && u.username.toLowerCase() === trimmedUsername,
    );
    if (duplicate) {
      showToast(`Username @${trimmedUsername} sudah digunakan.`, 'error');
      return;
    }
    onUpdateUser({
      ...editingUser,
      full_name: trimmedName,
      username: trimmedUsername,
      is_active: editIsActive,
    });
    showToast(`Perubahan akun ${trimmedName} berhasil disimpan.`);
    setEditingUser(null);
  };

  const handleDelete = () => {
    if (!editingUser) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    const name = editingUser.full_name;
    onDeleteUser(editingUser.id);
    setEditingUser(null);
    setConfirmDelete(false);
    showToast(`Akun ${name} telah dihapus permanen.`, 'info');
  };

  const openAddModal = () => {
    setNewRole('cleaner');
    setNewFullName('');
    setNewUsername('');
    setAddError('');
    setIsAddOpen(true);
  };

  const handleAddUser = () => {
    const trimmedName = newFullName.trim();
    const trimmedUsername = newUsername.trim().replace(/^@/, '').toLowerCase();
    if (!trimmedName || !trimmedUsername) {
      setAddError('Nama lengkap dan username wajib diisi.');
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === trimmedUsername)) {
      setAddError(`Username @${trimmedUsername} sudah terdaftar.`);
      return;
    }
    const generatedPin = String(Math.floor(100000 + Math.random() * 900000));
    const maxId = users.reduce((max, u) => Math.max(max, u.id), 100);
    const created: DummyUser = {
      id: maxId + 1,
      username: trimmedUsername,
      full_name: trimmedName,
      role: newRole,
      phone: '0813-0000-0000',
      shift: 'Pagi',
      pin_active: true,
      is_active: true,
      assigned_area_ids: [],
      joined_at: new Date().toISOString().slice(0, 10),
    };
    onAddUser(created);
    setIsAddOpen(false);
    setPage(1);
    showToast(
      `User ${trimmedName} (@${trimmedUsername}) terdaftar. PIN 6-digit: ${generatedPin}`,
      'success',
    );
  };

  return (
    <>
      <Card>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama lengkap atau username (@user)..."
              className="w-full sm:w-72"
            />
            <SelectInput
              aria-label="Filter peran"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'all' | UserRole);
                setPage(1);
              }}
              className="w-full sm:w-40"
            >
              <option value="all">Semua Peran</option>
              <option value="cleaner">Cleaner</option>
              <option value="supervisor">Supervisor</option>
              <option value="admin">Admin</option>
            </SelectInput>
            <SelectInput
              aria-label="Filter status akun"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
              className="w-full sm:w-40"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
            </SelectInput>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              title="Segarkan data pengguna"
              aria-label="Segarkan data pengguna"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            </button>
            <Button variant="primary" icon={Plus} onClick={openAddModal}>
              Tambah User
            </Button>
          </div>
        </div>

        {/* Table */}
        {paginatedUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Tidak ada petugas ditemukan"
            description="Coba ubah kata kunci pencarian atau filter peran dan status akun."
          />
        ) : (
          <div className={tableClasses.wrapper}>
            <table className={tableClasses.table}>
              <thead>
                <tr>
                  <th className={tableClasses.th}>PETUGAS &amp; USERNAME</th>
                  <th className={tableClasses.th}>PERAN</th>
                  <th className={tableClasses.th}>STATUS PIN</th>
                  <th className={tableClasses.th}>STATUS AKUN</th>
                  <th className={`${tableClasses.th} text-right`}>VIEW</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.map((user) => {
                  const isPrivileged = user.role === 'admin' || user.role === 'supervisor';
                  return (
                    <tr key={user.id} className={tableClasses.row}>
                      <td className={tableClasses.td}>
                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${getAvatarTone(
                              user.id,
                            )}`}
                          >
                            {getInitials(user.full_name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#0F172A]">
                              {user.full_name}
                            </p>
                            <p className="truncate text-[11.5px] text-[#64748B]">@{user.username}</p>
                          </div>
                        </div>
                      </td>
                      <td className={tableClasses.td}>
                        <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                          {ROLE_LABEL[user.role] ?? user.role}
                        </Badge>
                      </td>
                      <td className={tableClasses.td}>
                        {isPrivileged ? (
                          <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                            <Shield className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                            PIN Admin (6-Digit)
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                            <Lock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                            PIN 6-Digit Aktif
                          </Badge>
                        )}
                      </td>
                      <td className={tableClasses.td}>
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#334155]">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              user.is_active ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          />
                          {user.is_active ? 'Aktif' : 'Tidak Aktif'}
                        </span>
                      </td>
                      <td className={`${tableClasses.td} text-right`}>
                        <button
                          type="button"
                          onClick={() => openEditModal(user)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-100"
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredUsers.length}
          pageSize={PAGE_SIZE}
          itemLabel="data petugas"
          onPageChange={setPage}
        />
      </Card>

      {/* Popup 1a — Detail & Edit User */}
      <Modal
        isOpen={editingUser !== null}
        onClose={() => {
          setEditingUser(null);
          setConfirmDelete(false);
        }}
        title="Detail & Edit User"
        description="Perbarui informasi profil akun atau status keaktifan petugas."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingUser(null)}>
              Batal
            </Button>
            <Button variant="primary" onClick={handleSaveEdit}>
              Simpan Perubahan
            </Button>
          </>
        }
      >
        {editingUser && (
          <div className="space-y-4">
            {/* Identity summary pill bar */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[11.5px] font-bold ${getAvatarTone(
                    editingUser.id,
                  )}`}
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-[#0F172A]">
                    {editingUser.full_name}
                  </p>
                  <p className="text-[11.5px] text-[#64748B]">@{editingUser.username}</p>
                </div>
              </div>
              <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                {ROLE_LABEL[editingUser.role] ?? editingUser.role}
              </Badge>
            </div>

            <Field label="Nama Lengkap *">
              <TextInput
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                placeholder="Masukkan nama lengkap petugas"
              />
            </Field>

            <Field label="Username *">
              <TextInput
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                placeholder="Contoh: rizky.p"
              />
            </Field>

            <div className="rounded-xl border border-[#E6EBF2] bg-white p-3.5">
              <Toggle
                checked={editIsActive}
                onChange={setEditIsActive}
                label="Status Akun Aktif"
                description="Nonaktifkan jika petugas sedang cuti atau dinonaktifkan"
              />
            </div>

            {/* Danger zone */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[12.5px] font-bold text-red-800">Hapus User Permanen</p>
                  <p className="text-[11.5px] text-red-700/85">
                    Data akun dan riwayat aktivitas akan dihapus
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDelete}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors ${
                  confirmDelete
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'border border-red-300 bg-white text-red-600 hover:bg-red-50'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {confirmDelete ? 'Konfirmasi Hapus' : 'Hapus User'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Popup 1b — Tambah Pengguna Baru */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Tambah Pengguna Baru"
        description="Daftarkan akun Cleaner atau Admin (PIN 6-digit otomatis dibuat oleh sistem)"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" icon={Check} onClick={handleAddUser}>
              Simpan &amp; Daftarkan User
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Peran Pengguna *">
            <NativeSelect
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
            >
              <option value="cleaner">Cleaner</option>
              <option value="admin">Admin</option>
              <option value="supervisor">Supervisor</option>
            </NativeSelect>
          </Field>

          <Field label="Nama Lengkap *">
            <TextInput
              value={newFullName}
              onChange={(e) => {
                setNewFullName(e.target.value);
                setAddError('');
              }}
              placeholder="Contoh: Rizky Pratama"
            />
          </Field>

          <Field label="Username *" error={addError || undefined}>
            <TextInput
              value={newUsername}
              onChange={(e) => {
                setNewUsername(e.target.value);
                setAddError('');
              }}
              placeholder="Contoh: rizky.pratama"
            />
          </Field>

          <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-3.5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8]">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[12.5px] font-bold text-[#1E3A8A]">
                    PIN 6-Digit Dibuat Otomatis
                  </p>
                  <span className="rounded-md bg-[#1D4ED8] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                    AUTO-GENERATED
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#3B5998]">
                  Sistem akan menghasilkan PIN login 6-digit acak secara otomatis setelah akun
                  disimpan dan menampilkannya untuk diserahkan kepada petugas.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
