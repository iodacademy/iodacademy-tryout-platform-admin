"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import {
  collection, onSnapshot, doc, updateDoc,
  setDoc, increment, serverTimestamp, query, orderBy
} from "firebase/firestore";
import { showToast, showError, showConfirm } from "@/lib/swal";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import WebhookLogModal from "@/components/transactions/WebhookLogModal";

// Sesuai PRD: pending, settlement, expire, cancel, deny
const STATUS_CONFIG = {
  settlement: { label: "Sukses",   variant: "success", icon: "check_circle" },
  pending:    { label: "Pending",  variant: "warning", icon: "pending_actions" },
  deny:       { label: "Ditolak", variant: "danger",  icon: "cancel" },
  cancel:     { label: "Dibatal", variant: "danger",  icon: "cancel" },
  expire:     { label: "Expired", variant: "neutral", icon: "timer_off" },
};

const ITEM_TYPE_CONFIG = {
  package:      { label: "Paket Tryout", icon: "inventory_2" },
  event_ticket: { label: "Tiket Event",  icon: "event_available" },
};

const formatRupiah = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export default function TransactionTable({ initialStatus = "all" }) {
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState(initialStatus);
  const [filterType, setFilterType] = useState("all");
  const [selectedTrx, setSelectedTrx] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "transactions"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const trxList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setTransactions(trxList);
      setIsLoading(false);
    }, (err) => {
      console.error("Error fetch transactions:", err);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const filtered = transactions.filter((t) => {
    const searchLower = search.toLowerCase();
    const matchSearch =
      t.id?.toLowerCase().includes(searchLower) ||
      t.userEmail?.toLowerCase().includes(searchLower) ||
      t.itemName?.toLowerCase().includes(searchLower);
    const matchStatus = filterStatus === "all" || t.status === filterStatus;
    const matchType = filterType === "all" || t.type === filterType;
    return matchSearch && matchStatus && matchType;
  });

  const handleViewLog = (e, trx) => {
    e.stopPropagation();
    setSelectedTrx(trx);
    setIsModalOpen(true);
  };

  const handleManualActivate = async (e, trx) => {
    e.stopPropagation();
    const result = await showConfirm({
      title: "Aktivasi Manual?",
      text: `Aktifkan akses "${trx.itemName}" untuk ${trx.userEmail} secara manual?\nAksi ini akan mengubah status jadi Sukses dan langsung menambahkan Diamond/akses ke akun siswa.`,
      confirmText: "Ya, Aktifkan Sekarang",
      cancelText: "Batal",
      icon: "warning",
    });

    if (!result.isConfirmed) return;

    try {
      // 1. Update status transaksi jadi settlement
      await updateDoc(doc(db, "transactions", trx.id), {
        status: "settlement",
        settledAt: serverTimestamp(),
        "webhookLog": [
          ...(trx.webhookLog || []),
          {
            event: "manual_activation",
            timestamp: new Date().toISOString(),
            note: "Diaktifkan secara manual oleh Admin",
          },
        ],
      });

      // 2. Berikan kuota / akses ke user
      if (trx.type === "package") {
        // Tambah tryoutQuota ke user
        await updateDoc(doc(db, "users", trx.userId), {
          tryoutQuota: increment(trx.quotaAmount || 0),
          totalQuotaEarned: increment(trx.quotaAmount || 0),
        });
      } else if (trx.type === "event_ticket") {
        // Buat dokumen eventAccess di sub-collection user
        await setDoc(doc(db, "users", trx.userId, "eventAccess", trx.itemId), {
          eventId: trx.itemId,
          transactionId: trx.id,
          activatedAt: serverTimestamp(),
          attemptCount: 0,
          maxAttempts: 1,
          bestScore: null,
          isExpired: false,
        });
      }

      showToast({ title: "Aktivasi berhasil! Diamond/akses telah diberikan ke siswa.", icon: "success" });
    } catch (err) {
      showError({ title: "Gagal Aktivasi", text: err.message });
    }
  };

  return (
    <div className="glass-panel rounded-xl flex flex-col overflow-hidden h-full">
      {/* Header & Filters */}
      <div className="p-6 border-b border-white/40 flex flex-col gap-4 bg-white/20">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h2 className="text-xl font-bold text-on-surface">Riwayat Transaksi</h2>
          <span className="text-sm text-slate-500 bg-white/60 px-3 py-1 rounded-full border border-white/60">
            {filtered.length} dari {transactions.length} transaksi
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
            <input
              type="text"
              placeholder="Cari Order ID, email, atau item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full glass-input rounded-lg py-2 pl-9 pr-4 text-sm text-on-surface outline-none"
            />
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="glass-input rounded-lg py-2 px-3 text-sm text-slate-600 outline-none border-2 border-slate-300"
          >
            <option value="all">Semua Status</option>
            <option value="settlement">Sukses</option>
            <option value="pending">Pending</option>
            <option value="deny">Ditolak</option>
            <option value="cancel">Dibatalkan</option>
            <option value="expire">Expired</option>
          </select>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="glass-input rounded-lg py-2 px-3 text-sm text-slate-600 outline-none border-2 border-slate-300"
          >
            <option value="all">Semua Jenis</option>
            <option value="package">Paket Tryout</option>
            <option value="event_ticket">Tiket Event</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-auto flex-1 custom-scrollbar">
        <table className="w-full text-sm text-left responsive-table">
          <thead className="bg-white/40 text-slate-600 font-semibold border-b border-white/60 sticky top-0">
            <tr>
              <th className="px-6 py-4">Order ID</th>
              <th className="px-6 py-4">Pembeli</th>
              <th className="px-6 py-4">Item</th>
              <th className="px-6 py-4">Nominal</th>
              <th className="px-6 py-4">Tanggal</th>
              <th className="px-6 py-4 text-center">Status</th>
              <th className="px-6 py-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {isLoading ? (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-slate-400">
                  <span className="material-symbols-outlined animate-spin text-4xl block mb-2 text-primary">progress_activity</span>
                  Memuat transaksi...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-slate-400">
                  <span className="material-symbols-outlined text-5xl block mb-2 text-slate-300">receipt_long</span>
                  {transactions.length === 0
                    ? "Belum ada data transaksi."
                    : "Tidak ada transaksi yang sesuai filter."}
                </td>
              </tr>
            ) : (
              filtered.map((trx) => {
                const statusCfg = STATUS_CONFIG[trx.status] || { label: trx.status, variant: "slate", icon: "help" };
                const typeCfg = ITEM_TYPE_CONFIG[trx.type] || { label: trx.type, icon: "receipt" };
                return (
                  <tr
                    key={trx.id}
                    className="hover:bg-white/40 transition-colors cursor-pointer"
                    onClick={(e) => handleViewLog(e, trx)}
                    title="Klik untuk lihat Webhook Log"
                  >
                    <td className="px-6 py-4 font-mono text-xs text-slate-600">{trx.id}</td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-on-surface">{trx.userEmail}</p>
                      <p className="text-xs text-slate-400">{trx.userId}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[16px] text-slate-400">{typeCfg.icon}</span>
                        <div>
                          <p className="font-medium text-on-surface text-sm">{trx.itemName}</p>
                          <p className="text-xs text-slate-400">{typeCfg.label}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-bold text-on-surface">{formatRupiah(trx.amount)}</td>
                    <td className="px-6 py-4 text-slate-500 text-xs whitespace-nowrap">{formatDate(trx.createdAt)}</td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={statusCfg.variant}>
                        <span className="material-symbols-outlined text-[14px] mr-1">{statusCfg.icon}</span>
                        {statusCfg.label}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          className="w-8 h-8 p-0 flex items-center justify-center bg-white text-slate-500 border-slate-300 rounded-lg"
                          title="Lihat Webhook Log"
                          onClick={(e) => handleViewLog(e, trx)}
                        >
                          <span className="material-symbols-outlined text-[18px]">receipt</span>
                        </Button>
                        {trx.status !== "settlement" && (
                          <Button
                            variant="ghost"
                            className="w-8 h-8 p-0 flex items-center justify-center bg-white text-green-600 border-green-400 rounded-lg"
                            title="Aktivasi Manual"
                            onClick={(e) => handleManualActivate(e, trx)}
                          >
                            <span className="material-symbols-outlined text-[18px]">bolt</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <WebhookLogModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        transaction={selectedTrx}
      />
    </div>
  );
}
