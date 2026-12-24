"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, deleteDoc, doc } from "firebase/firestore";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { showToast, showError, showConfirm } from "@/lib/swal";
import Swal from "sweetalert2";

export default function UserTable() {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const handleDeleteUser = async (uid, name) => {
    const result = await Swal.fire({
      title: 'Hapus Pengguna?',
      text: `Seluruh data profil ${name || 'ini'} akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Hapus Permanen',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
    });

    if (result.isConfirmed) {
      try {
        setIsLoading(true);
        await deleteDoc(doc(db, "users", uid));
        Swal.fire('Terhapus', 'Pengguna telah dihapus dari sistem.', 'success');
      } catch (err) {
        console.error(err);
        Swal.fire('Gagal', err.message || 'Gagal menghapus pengguna', 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSyncUsers = async () => {
    const result = await showConfirm({
      title: "Sinkronisasi User?",
      text: "Sistem akan mendeteksi user di Firebase Auth yang belum terdaftar di Firestore. Staff/Admin akan dilewati otomatis.",
      confirmText: "Ya, Sinkronkan",
      icon: "info",
    });

    if (!result.isConfirmed) return;

    try {
      setIsLoading(true);
      const response = await fetch('/api/admin/users/sync', { method: 'POST' });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Gagal sinkronisasi");

      Swal.fire({
        title: "Berhasil!",
        text: data.message,
        icon: "success"
      });
    } catch (err) {
      console.error(err);
      Swal.fire("Gagal", err.message || "Gagal sinkronisasi user", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddUser = async () => {
    const { value: formValues } = await Swal.fire({
      title: 'Tambah Pengguna Baru',
      html: `
        <div class="text-left space-y-4 max-h-[70vh] overflow-y-auto px-1">
          <div>
            <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Lengkap</label>
            <input id="swal-name" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm" placeholder="Nama Peserta">
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Email (Untuk Login)</label>
            <input id="swal-email" type="email" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm" placeholder="email@contoh.com">
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Kota</label>
              <input id="swal-city" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm" placeholder="Contoh: Jakarta">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Provinsi</label>
              <input id="swal-province" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm" placeholder="Contoh: DKI Jakarta">
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Instansi/Unit</label>
              <input id="swal-unit" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm" placeholder="Koperasi / Desa">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Diamond Awal</label>
              <input id="swal-quota" type="number" value="1" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm">
            </div>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Simpan Pengguna',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#1d4ed8',
      preConfirm: () => {
        const name = document.getElementById('swal-name').value;
        const email = document.getElementById('swal-email').value;
        const city = document.getElementById('swal-city').value;
        const province = document.getElementById('swal-province').value;
        const quota = parseInt(document.getElementById('swal-quota').value);
        const institution = document.getElementById('swal-unit').value;

        if (!name || !email) {
          Swal.showValidationMessage('Nama dan Email wajib diisi');
          return false;
        }
        return { name, email, city, province, tryoutQuota: quota, institution };
      }
    });

    if (formValues) {
      try {
        setIsLoading(true);
        const response = await fetch('/api/admin/users/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formValues),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || result.details || 'Gagal membuat user');
        }

        const escapeHtml = (value) =>
          String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

        const safeEmail = escapeHtml(formValues.email.toLowerCase());
        const resetLink = result.passwordResetLink;
        const safeResetLink = resetLink ? escapeHtml(resetLink) : '';

        Swal.fire({
          title: 'Berhasil!',
          html: `
            <p>Pengguna baru telah ditambahkan ke Auth & Firestore.</p>
            <div class="mt-3 p-3 bg-slate-100 rounded-lg text-sm text-left space-y-2">
              <p><strong>Email:</strong> ${safeEmail}</p>
              ${
                resetLink
                  ? `
                    <div>
                      <p class="font-semibold mb-1">Link Atur Password:</p>
                      <div class="flex items-center gap-2">
                        <input
                          id="reset-link-input"
                          type="text"
                          readonly
                          value="${safeResetLink}"
                          class="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                        />
                        <button
                          id="copy-reset-link-btn"
                          type="button"
                          class="shrink-0 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded"
                        >
                          Salin
                        </button>
                      </div>
                      <p class="text-xs text-slate-500 mt-1">Salin dan kirimkan link ini ke pengguna untuk mengatur password.</p>
                    </div>
                  `
                  : `<p class="text-xs text-slate-600">Akun Auth sudah terdaftar sebelumnya; pengguna dapat login dengan password yang sudah ada atau menggunakan Lupa Password.</p>`
              }
            </div>
          `,
          icon: 'success',
          didOpen: () => {
            if (!resetLink) return;
            const copyBtn = document.getElementById('copy-reset-link-btn');
            const inputEl = document.getElementById('reset-link-input');
            if (copyBtn && inputEl) {
              copyBtn.addEventListener('click', async () => {
                try {
                  await navigator.clipboard.writeText(resetLink);
                  copyBtn.textContent = 'Tersalin!';
                } catch {
                  inputEl.select();
                }
              });
            }
          },
        });
      } catch (err) {
        console.error(err);
        Swal.fire('Gagal', err.message || 'Gagal membuat pengguna baru', 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userList = snapshot.docs.map((d) => ({ 
        ...d.data(), 
        docId: d.id 
      }));
      setUsers(userList);
      setIsLoading(false);
    }, (err) => {
      console.error("Error fetching users:", err);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const filtered = users.filter((user) => {
    const searchLower = search.toLowerCase();
    const matchSearch =
      user.name?.toLowerCase().includes(searchLower) ||
      user.email?.toLowerCase().includes(searchLower);
    const matchStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && user.isActive !== false) ||
      (filterStatus === "suspended" && user.isActive === false);
    return matchSearch && matchStatus;
  });

  return (
    <div className="glass-panel rounded-xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-white/40 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/20">
        <div>
          <h2 className="font-h2 text-xl text-on-surface">Daftar Pengguna</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isLoading ? "Memuat..." : `${filtered.length} dari ${users.length} pengguna`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <Button 
            onClick={handleSyncUsers}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:bg-indigo-700 transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">sync</span>
            Sinkronisasi Auth
          </Button>
          <Button 
            onClick={handleAddUser}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:bg-primary-dark transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">person_add</span>
            Tambah Pengguna
          </Button>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="glass-input rounded-lg py-2 px-3 text-sm text-slate-600 outline-none border-2 border-slate-300"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="suspended">Suspended</option>
          </select>
          <div className="relative flex-1 sm:w-64">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
            <input
              type="text"
              placeholder="Cari nama atau email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full glass-input rounded-lg py-2 pl-9 pr-4 text-sm text-on-surface placeholder-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left responsive-table">
          <thead className="bg-surface-container/30">
            <tr>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Pengguna</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Institusi</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Diamond Tersisa</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/20">
            {isLoading ? (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                  <span className="material-symbols-outlined animate-spin text-4xl block mb-2 text-primary">progress_activity</span>
                  Memuat pengguna...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                  <span className="material-symbols-outlined text-5xl block mb-2 text-slate-300">group_off</span>
                  {users.length === 0 ? "Belum ada pengguna terdaftar." : "Tidak ada pengguna yang sesuai filter."}
                </td>
              </tr>
            ) : (
              filtered.map((user) => (
                <tr key={user.docId} className="hover:bg-white/40 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-fixed text-primary flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
                        {user.photoURL ? (
                          <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" />
                        ) : (
                          <span>{user.name?.charAt(0) || "?"}</span>
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-on-surface">{user.name || "-"}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">{user.institution || "-"}</td>
                  <td className="px-6 py-4">
                    <span className="font-semibold text-on-surface">{user.tryoutQuota ?? 0}</span>
                    <span className="text-xs text-slate-500 ml-1">TO</span>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={user.isActive !== false ? "success" : "danger"}>
                      {user.isActive !== false ? "Aktif" : "Suspended"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/users/${user.docId}`}>
                        <Button variant="ghost" className="w-8 h-8 p-0 flex items-center justify-center bg-white text-primary border-primary rounded-lg" title="Detail Pengguna">
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </Button>
                      </Link>
                      <Button 
                        variant="ghost" 
                        onClick={() => handleDeleteUser(user.docId, user.name)}
                        className="w-8 h-8 p-0 flex items-center justify-center bg-white text-red-500 border-red-200 hover:bg-red-50 rounded-lg" 
                        title="Hapus Pengguna"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
