"use client";

import { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import {
  collection, onSnapshot, doc, updateDoc,
  setDoc, addDoc, increment, serverTimestamp,
  query, orderBy, limit, startAfter, getDocs
} from "firebase/firestore";
import { showToast, showError, showConfirm } from "@/lib/swal";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import WebhookLogModal from "@/components/transactions/WebhookLogModal";

// ─── Konfigurasi ──────────────────────────────────────────────────────────────
const PAGE_SIZE = 50;

const STATUS_CONFIG = {
  settlement: { label: "Sukses",    variant: "success", icon: "check_circle"   },
  pending:    { label: "Pending",   variant: "warning", icon: "pending_actions" },
  deny:       { label: "Ditolak",   variant: "danger",  icon: "cancel"         },
  cancel:     { label: "Dibatal",   variant: "danger",  icon: "cancel"         },
  expire:     { label: "Expired",   variant: "neutral", icon: "timer_off"      },
};

const ITEM_TYPE_CONFIG = {
  package:      { label: "Paket Tryout", icon: "inventory_2"     },
  event_ticket: { label: "Tiket Event",  icon: "event_available" },
};

const formatRupiah = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

// ─── Props yang diterima dari page.jsx (state dikelola di luar) ──────────────
export default function TransactionTable({
  search = "",
  filterStatus = "all",
  filterType = "all",
  onCounterChange,
  onSearchingChange,
}) {
  // Paginated data (real-time)
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading]       = useState(true);
  const [lastDoc, setLastDoc]           = useState(null);
  const [hasMore, setHasMore]           = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const unsubRef = useRef(null);

  // Search mode
  const [searchResults, setSearchResults] = useState(null); // null = mode normal
  const prevSearchRef = useRef("");

  // Modal
  const [selectedTrx, setSelectedTrx] = useState(null);
  const [isModalOpen, setIsModalOpen]   = useState(false);

  // ── Load halaman pertama (real-time, limit 50) ────────────────────────────
  const loadFirstPage = () => {
    if (unsubRef.current) unsubRef.current();
    setIsLoading(true);
    setTransactions([]);
    setLastDoc(null);
    setHasMore(false);

    const q = query(
      collection(db, "transactions"),
      orderBy("createdAt", "desc"),
      limit(PAGE_SIZE)
    );

    const unsub = onSnapshot(q, (snap) => {
      setTransactions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLastDoc(snap.docs[snap.docs.length - 1] ?? null);
      setHasMore(snap.docs.length === PAGE_SIZE);
      setIsLoading(false);
    }, (err) => {
      console.error("Error fetch transactions:", err);
      setIsLoading(false);
    });
    unsubRef.current = unsub;
  };

  useEffect(() => {
    loadFirstPage();
    return () => { if (unsubRef.current) unsubRef.current(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load 50 berikutnya (cursor-based) ────────────────────────────────────
  const handleLoadMore = async () => {
    if (!lastDoc || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const snap = await getDocs(
        query(collection(db, "transactions"), orderBy("createdAt", "desc"), startAfter(lastDoc), limit(PAGE_SIZE))
      );
      setTransactions(prev => [...prev, ...snap.docs.map(d => ({ id: d.id, ...d.data() }))]);
      setLastDoc(snap.docs[snap.docs.length - 1] ?? null);
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch (err) {
      console.error("Gagal load more:", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // ── Reaksi terhadap perubahan prop search ────────────────────────────────
  useEffect(() => {
    const prev = prevSearchRef.current;
    prevSearchRef.current = search;

    if (!search.trim()) {
      setSearchResults(null);
      onSearchingChange?.(false);
      return;
    }
    if (search === prev) return; // tidak berubah

    onSearchingChange?.(true);
    getDocs(query(collection(db, "transactions"), orderBy("createdAt", "desc")))
      .then(snap => setSearchResults(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch(err => console.error("Gagal search:", err))
      .finally(() => onSearchingChange?.(false));
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Filter data ──────────────────────────────────────────────────────────
  const isSearchMode = searchResults !== null && search.trim() !== "";
  const sourceData   = isSearchMode ? searchResults : transactions;

  const filtered = sourceData.filter((t) => {
    const s = search.toLowerCase();
    const matchSearch = !s
      || t.id?.toLowerCase().includes(s)
      || t.userEmail?.toLowerCase().includes(s)
      || t.userName?.toLowerCase().includes(s)
      || t.itemName?.toLowerCase().includes(s)
      || t.packageName?.toLowerCase().includes(s);
    const matchStatus = filterStatus === "all" || t.status === filterStatus;
    const matchType   = filterType   === "all" || t.type   === filterType;
    return matchSearch && matchStatus && matchType;
  });

  // ── Kirim counter ke parent ──────────────────────────────────────────────
  useEffect(() => {
    if (isSearchMode) {
      onCounterChange?.(`${filtered.length} dari ${searchResults.length} (semua)`);
    } else {
      onCounterChange?.(`${filtered.length} dari ${transactions.length} dimuat`);
    }
  }, [filtered.length, transactions.length, isSearchMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Actions ──────────────────────────────────────────────────────────────
  const handleViewLog = (e, trx) => {
    e.stopPropagation();
    setSelectedTrx(trx);
    setIsModalOpen(true);
  };

  const handleManualActivate = async (e, trx) => {
    e.stopPropagation();
    if (trx.status === "settlement") return;

    const result = await showConfirm({
      title: "Aktivasi Manual?",
      text: `Aktifkan akses "${trx.itemName}" untuk ${trx.userEmail} secara manual?\nAksi ini akan mengubah status jadi Sukses dan langsung menambahkan Diamond/akses ke akun siswa.`,
      confirmText: "Ya, Aktifkan Sekarang",
      cancelText: "Batal",
      icon: "warning",
    });
    if (!result.isConfirmed) return;

    try {
      await updateDoc(doc(db, "transactions", trx.id), {
        status: "settlement",
        settledAt: serverTimestamp(),
        webhookLog: [
          ...(trx.webhookLog || []),
          { event: "manual_activation", timestamp: new Date().toISOString(), note: "Diaktifkan secara manual oleh Admin" },
        ],
      });
      if (trx.type === "package") {
        const quotaAmount = trx.quotaAmount || 0;
        await updateDoc(doc(db, "users", trx.userId), {
          tryoutQuota: increment(quotaAmount),
          totalQuotaEarned: increment(quotaAmount),
        });
        await addDoc(collection(db, "users", trx.userId, "quotaTransactions"), {
          type: "manual_activation",
          amount: quotaAmount,
          transactionId: trx.id,
          itemName: trx.itemName || "Paket Kuota",
          note: "Aktivasi manual oleh Admin",
          createdAt: serverTimestamp(),
        });
      } else if (trx.type === "event_ticket") {
        await setDoc(doc(db, "users", trx.userId, "eventAccess", trx.itemId), {
          eventId: trx.itemId, transactionId: trx.id,
          activatedAt: serverTimestamp(), attemptCount: 0,
          maxAttempts: 1, bestScore: null, isExpired: false,
        });
      }
      showToast({ title: "Aktivasi berhasil! Diamond/akses telah diberikan ke siswa.", icon: "success" });
    } catch (err) {
      showError({ title: "Gagal Aktivasi", text: err.message });
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="glass-panel rounded-xl flex flex-col overflow-hidden h-full">

      {/* Info banner saat mode pencarian aktif */}
      {isSearchMode && (
        <div className="px-5 py-2 bg-amber-50/80 border-b border-amber-100 flex items-center justify-between gap-4 shrink-0">
          <p className="text-xs text-amber-700 font-medium flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[14px]">info</span>
            Mode pencarian aktif — menampilkan dari <strong>seluruh</strong> data Firestore
          </p>
        </div>
      )}

      {/* ── Tabel ── */}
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
                  {transactions.length === 0 ? "Belum ada data transaksi." : "Tidak ada transaksi yang sesuai filter."}
                </td>
              </tr>
            ) : (
              filtered.map((trx) => {
                const statusCfg = STATUS_CONFIG[trx.status] || { label: trx.status, variant: "slate", icon: "help" };
                const typeCfg   = ITEM_TYPE_CONFIG[trx.type] || { label: trx.type, icon: "receipt" };
                return (
                  <tr
                    key={trx.id}
                    className="hover:bg-white/40 transition-colors cursor-pointer"
                    onClick={(e) => handleViewLog(e, trx)}
                    title="Klik untuk lihat Webhook Log"
                  >
                    <td className="px-6 py-4 font-mono text-xs text-slate-600">{trx.id}</td>
                    <td className="px-6 py-4">
                      {trx.userName || trx.userEmail ? (
                        <>
                          <p className="font-semibold text-on-surface">{trx.userName || "—"}</p>
                          <p className="text-xs text-slate-500">{trx.userEmail || "—"}</p>
                          <p className="text-[10px] text-slate-300 font-mono mt-0.5">{trx.uid}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-xs text-amber-600 font-semibold">Data belum tersedia</p>
                          <p className="text-[10px] text-slate-400 font-mono">{trx.uid}</p>
                        </>
                      )}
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
                      <div className="flex justify-end gap-2" onClick={e => e.stopPropagation()}>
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

      {/* ── Footer: Muat 50 Berikutnya ── */}
      {!isSearchMode && !isLoading && hasMore && (
        <div className="px-6 py-3 border-t border-white/40 bg-white/10 flex items-center justify-between gap-4 shrink-0">
          <p className="text-xs text-slate-500">
            Menampilkan <strong>{transactions.length}</strong> transaksi terbaru. Masih ada data lebih lama.
          </p>
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 hover:border-primary hover:text-primary transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
          >
            {isLoadingMore ? (
              <><span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span> Memuat...</>
            ) : (
              <><span className="material-symbols-outlined text-[16px]">expand_more</span> Muat 50 Berikutnya</>
            )}
          </button>
        </div>
      )}

      <WebhookLogModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        transaction={selectedTrx}
      />
    </div>
  );
}
