"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { doc, onSnapshot, updateDoc, increment, serverTimestamp, collection, writeBatch, deleteDoc, query, where, getDocs, addDoc } from "firebase/firestore";
import { showToast, showError, showConfirm } from "@/lib/swal";
import UserDetailCard from "@/components/users/UserDetailCard";
import QuotaCorrectionModal from "@/components/users/QuotaCorrectionModal";
import UserActivityLog from "@/components/users/UserActivityLog";
import UserTransactionLog from "@/components/users/UserTransactionLog";
import UserRedemptionLog from "@/components/users/UserRedemptionLog";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";

export default function UserDetailPage({ params }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState(false);
  const [activeTryouts, setActiveTryouts] = useState([]);
  const [tryoutMap, setTryoutMap] = useState({});
  const [isResetting, setIsResetting] = useState(null);

  useEffect(() => {
    if (!params.userId) return;
    
    // 1. Listen to User Document
    const unsubUser = onSnapshot(doc(db, "users", params.userId), (snap) => {
      if (snap.exists()) {
        setUser({ id: snap.id, ...snap.data() });
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    // 2. Listen to Active Tryouts
    const unsubActive = onSnapshot(collection(db, "users", params.userId, "activeTryouts"), (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setActiveTryouts(list);
    });

    // 3. Get Tryout Names for Mapping
    const unsubTryouts = onSnapshot(collection(db, "tryouts"), (snap) => {
      const mapping = {};
      snap.docs.forEach(d => {
        mapping[d.id] = d.data().categoryName || d.data().name || d.id;
      });
      setTryoutMap(mapping);
    });

    return () => {
      unsubUser();
      unsubActive();
      unsubTryouts();
    };
  }, [params.userId]);

  const handleToggleSuspend = async () => {
    if (!user) return;
    const targetId = user.id || user.uid;
    if (!targetId) {
      showError({ title: "Gagal", text: "ID Pengguna tidak ditemukan. Silakan refresh halaman." });
      return;
    }

    const isCurrentlyActive = user.isActive !== false;
    const action = isCurrentlyActive ? "suspend" : "aktifkan";
    const result = await showConfirm({
      title: `${isCurrentlyActive ? "Suspend" : "Aktifkan"} akun ini?`,
      text: `Pengguna ${user.name || user.email} akan di-${action}kan.`,
      confirmText: `Ya, ${action.charAt(0).toUpperCase() + action.slice(1)}`,
      icon: "warning",
      confirmColor: isCurrentlyActive ? "#ef4444" : "#16a34a",
    });
    if (!result.isConfirmed) return;
    try {
      await updateDoc(doc(db, "users", targetId), {
        isActive: !isCurrentlyActive,
        updatedAt: serverTimestamp(),
      });
      showToast({ title: `Akun berhasil di-${action}kan`, icon: "success" });
    } catch (err) {
      showError({ title: "Gagal", text: err.message || `Gagal ${action}kan akun` });
    }
  };

  const handleQuotaCorrection = async ({ amount, reason }) => {
    const targetId = user.id || user.uid;
    if (!targetId) {
      showError({ title: "Gagal", text: "ID Pengguna tidak ditemukan. Silakan refresh halaman." });
      return;
    }

    try {
      // Update saldo diamond user
      // Jika penambahan diamond (amount > 0), otomatis aktifkan status langganan
      const updatePayload = {
        tryoutQuota: increment(amount),
        totalQuotaEarned: amount > 0 ? increment(amount) : increment(0),
        updatedAt: serverTimestamp(),
      };

      if (amount > 0) {
        // Aktifkan status langganan otomatis saat admin menambah diamond
        updatePayload.isActive = true;
      }

      await updateDoc(doc(db, "users", targetId), updatePayload);

      // Catat di quotaTransactions agar masuk ke riwayat
      const currentQuota = user.tryoutQuota ?? 0;
      await addDoc(collection(db, "users", targetId, "quotaTransactions"), {
        type: amount > 0 ? "credit" : "debit",
        amount: Math.abs(amount),
        balanceBefore: currentQuota,
        balanceAfter: currentQuota + amount,
        refType: "correction",
        refId: "admin_manual",
        note: reason || "Koreksi manual oleh admin",
        createdAt: serverTimestamp(),
      });

      showToast({ title: `Diamond berhasil dikoreksi (${amount > 0 ? "+" : ""}${amount} 💎)${amount > 0 ? ' — Status langganan diaktifkan' : ''}`, icon: "success" });
    } catch (err) {
      throw err; // Let modal handle the error display
    }
  };

  const handleResetTryout = async (activeTryout) => {
    const refundAmount = activeTryout.assignedPakets?.length || activeTryout.quotaUsed || 1;
    const result = await showConfirm({
      title: "Reset Aktivasi Tryout?",
      text: `Akses siswa ke "${activeTryout.id}" akan dihapus dan ${refundAmount} Diamond akan dikembalikan ke saldo siswa.`,
      confirmText: "Ya, Reset & Kembalikan Diamond",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });
    
    if (!result.isConfirmed) return;
    
    const targetId = user.id || user.uid; // Fallback untuk transisi state
    if (!targetId) {
      showError({ title: "Gagal", text: "ID Pengguna tidak ditemukan. Silakan refresh halaman." });
      return;
    }

    setIsResetting(activeTryout.id);
    try {
      // Ambil seluruh sesi terkait tryout ini untuk dihapus (agar benar-benar bersih seperti baru)
      const sessionsQuery = query(
        collection(db, "users", targetId, "tryoutSessions"),
        where("tryoutId", "==", activeTryout.id)
      );
      const sessionsSnap = await getDocs(sessionsQuery);

      const batch = writeBatch(db);
      
      // 1. Hapus semua riwayat pengerjaan
      sessionsSnap.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });

      // 2. Hapus dokumen aktivasi utama
      batch.delete(doc(db, "users", targetId, "activeTryouts", activeTryout.id));
      
      // 3. Kembalikan kuota
      batch.update(doc(db, "users", targetId), {
        tryoutQuota: increment(refundAmount),
        updatedAt: serverTimestamp(),
      });
      
      await batch.commit();
      showToast({ title: "Tryout berhasil di-reset & Diamond dikembalikan", icon: "success" });
    } catch (err) {
      showError({ title: "Gagal", text: err.message || "Terjadi kesalahan saat reset tryout" });
    } finally {
      setIsResetting(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!user) return;
    const targetId = user.id || user.uid;
    if (!targetId) {
      showError({ title: "Gagal", text: "ID Pengguna tidak ditemukan. Silakan refresh halaman." });
      return;
    }

    const result = await showConfirm({
      title: "Hapus Pengguna Permanen?",
      text: `Seluruh data profil ${user.name || user.email} akan dihapus. Tindakan ini tidak dapat dibatalkan.`,
      confirmText: "Ya, Hapus Permanen",
      icon: "warning",
      confirmColor: "#ef4444",
    });

    if (!result.isConfirmed) return;

    try {
      setIsLoading(true);
      await deleteDoc(doc(db, "users", targetId));
      showToast({ title: "Pengguna berhasil dihapus", icon: "success" });
      router.push("/admin/users");
    } catch (err) {
      showError({ title: "Gagal", text: err.message || "Gagal menghapus pengguna" });
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <span className="material-symbols-outlined animate-spin text-5xl mb-4 text-primary">progress_activity</span>
        <p>Memuat data pengguna...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <span className="material-symbols-outlined text-5xl mb-4 text-slate-300">person_off</span>
        <p>Pengguna tidak ditemukan.</p>
        <Link href="/admin/users" className="mt-4 text-primary text-sm font-semibold hover:underline">
          ← Kembali ke Daftar Pengguna
        </Link>
      </div>
    );
  }

  const isActive = user.isActive !== false;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Link href="/admin/users" className="inline-flex items-center gap-2 text-slate-500 hover:text-primary text-sm font-semibold mb-2 transition-colors">
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Kembali ke Daftar Pengguna
          </Link>
          <h1 className="text-3xl font-bold text-on-surface font-display">Detail Pengguna</h1>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => setIsQuotaModalOpen(true)}>
            <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            Koreksi Diamond
          </Button>
          <Button
            variant="danger"
            onClick={handleDeleteUser}
            className="border-red-500 text-red-600 bg-white/50"
          >
            <span className="material-symbols-outlined text-[18px]">delete</span>
            Hapus Akun
          </Button>
          <Button
            variant={isActive ? "danger" : "ghost"}
            onClick={handleToggleSuspend}
            className={!isActive ? "border-emerald-500 text-emerald-600 bg-white/50" : ""}
          >
            <span className="material-symbols-outlined text-[18px]">{isActive ? "block" : "check_circle"}</span>
            {isActive ? "Suspend Akun" : "Aktifkan Akun"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Identity */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <UserDetailCard user={user} />
        </div>

        {/* Right: Stats & Activity */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Diamond Tersisa"
              value={user.tryoutQuota ?? 0}
              subtitle="TO tersisa"
              icon="confirmation_number"
              colorClass="bg-blue-100 text-primary"
              updatedAt={user.updatedAt}
            />
            <StatCard
              title="Total Diamond Diperoleh"
              value={user.totalQuotaEarned ?? 0}
              subtitle="TO all time"
              icon="workspace_premium"
              colorClass="bg-amber-100 text-amber-600"
              updatedAt={user.updatedAt}
            />
            <StatCard
              title="Status Akun"
              value={isActive ? "Aktif" : "Suspended"}
              icon={isActive ? "verified_user" : "gpp_bad"}
              colorClass={isActive ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"}
              updatedAt={user.updatedAt}
            />
          </div>

          {/* Active Tryouts Management */}
          <div className="glass-panel rounded-xl p-6 overflow-hidden">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-on-surface">Tryout Aktif (Aktivasi)</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-primary text-xs font-bold">
                {activeTryouts.length} Aktif
              </span>
            </div>
            
            {activeTryouts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-slate-400">
                <span className="material-symbols-outlined text-4xl mb-2 opacity-30">history_edu</span>
                <p className="text-sm">Belum ada tryout yang diaktifkan.</p>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-6">
                <table className="w-full text-left text-sm border-t border-slate-100">
                  <thead>
                    <tr className="bg-slate-50/50">
                      <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">ID Tryout</th>
                      <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Aktif</th>
                      <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeTryouts.map((at) => (
                      <tr key={at.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-on-surface truncate max-w-[250px]">
                            {tryoutMap[at.id] || at.id}
                          </p>
                          <p className="text-[10px] text-slate-400">ID: {at.id}</p>
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium">
                          {at.activatedAt?.toDate().toLocaleDateString("id-ID") || "-"}
                        </td>
                        <td className="px-6 py-4">
                          <button
                            disabled={isResetting === at.id}
                            onClick={() => handleResetTryout(at)}
                            className="text-red-500 hover:text-red-700 font-bold text-xs flex items-center gap-1 transition-colors disabled:opacity-50"
                          >
                            <span className={`material-symbols-outlined text-[16px] ${isResetting === at.id ? 'animate-spin' : ''}`}>
                              {isResetting === at.id ? 'progress_activity' : 'restart_alt'}
                            </span>
                            Reset
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Riwayat Transaksi Diamond */}
          <div className="glass-panel rounded-xl p-6 overflow-hidden">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-xl font-bold text-on-surface">Riwayat Transaksi Diamond</h3>
                <p className="text-xs text-slate-500 mt-0.5">Semua pergerakan saldo Diamond (beli, koreksi, expired)</p>
              </div>
              <span className="material-symbols-outlined text-amber-400 text-[28px]">receipt_long</span>
            </div>
            <UserTransactionLog userId={params.userId} />
          </div>

          {/* Riwayat Penukaran Diamond */}
          <div className="glass-panel rounded-xl p-6 overflow-hidden">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-xl font-bold text-on-surface">Riwayat Penukaran Diamond</h3>
                <p className="text-xs text-slate-500 mt-0.5">Diamond yang digunakan untuk membuka paket tryout</p>
              </div>
              <span className="material-symbols-outlined text-blue-400 text-[28px]">bolt</span>
            </div>
            <UserRedemptionLog userId={params.userId} />
          </div>

          {/* Riwayat Aktivitas */}
          <div className="glass-panel rounded-xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-on-surface">Riwayat Aktivitas</h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">50 aktivitas terbaru</span>
            </div>
            <UserActivityLog userId={params.userId} />
          </div>
        </div>
      </div>

      <QuotaCorrectionModal
        isOpen={isQuotaModalOpen}
        onClose={() => setIsQuotaModalOpen(false)}
        user={user}
        onSave={handleQuotaCorrection}
      />
    </div>
  );
}
