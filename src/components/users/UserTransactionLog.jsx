"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, limit, onSnapshot } from "firebase/firestore";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
};

/**
 * Tabel riwayat semua transaksi Diamond user (beli, koreksi admin, expiry, dll.)
 * Sumber data: users/{uid}/quotaTransactions
 */
export default function UserTransactionLog({ userId }) {
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    setIsLoading(true);

    const q = query(
      collection(db, "users", userId, "quotaTransactions"),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsub = onSnapshot(q, (snap) => {
      setTransactions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setIsLoading(false);
    }, () => setIsLoading(false));

    return () => unsub();
  }, [userId]);

  const getTypeConfig = (tx) => {
    if (tx.refType === "purchase")   return { label: "Beli Diamond",    icon: "shopping_cart",   bg: "bg-blue-50",    text: "text-blue-700",   border: "border-blue-100"   };
    if (tx.refType === "activation") return { label: "Tukar Tryout",    icon: "bolt",            bg: "bg-amber-50",   text: "text-amber-700",  border: "border-amber-100"  };
    if (tx.refType === "expiration") return { label: "Diamond Expired", icon: "timer_off",       bg: "bg-slate-50",   text: "text-slate-500",  border: "border-slate-200"  };
    if (tx.refType === "correction") return { label: "Koreksi Admin",   icon: "manage_accounts", bg: "bg-purple-50",  text: "text-purple-700", border: "border-purple-100" };
    return                                  { label: "Transaksi",       icon: "receipt",         bg: "bg-slate-50",   text: "text-slate-600",  border: "border-slate-200"  };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10 text-slate-400 gap-2">
        <span className="material-symbols-outlined animate-spin text-2xl text-primary">progress_activity</span>
        <p className="text-sm">Memuat transaksi...</p>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-slate-400">
        <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">receipt_long</span>
        <p className="text-sm">Belum ada riwayat transaksi.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-6">
      <table className="w-full text-sm text-left border-t border-slate-100">
        <thead>
          <tr className="bg-slate-50/60">
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Jenis</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Keterangan</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px] text-right">Jumlah</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px] text-right">Saldo</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {transactions.map((tx) => {
            const cfg = getTypeConfig(tx);
            const isCredit = tx.type === "credit";
            return (
              <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-6 py-3">
                  <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                    <span className="material-symbols-outlined text-[13px]">{cfg.icon}</span>
                    {cfg.label}
                  </span>
                </td>
                <td className="px-6 py-3">
                  <p className="text-slate-700 font-medium text-xs truncate max-w-[180px]">
                    {tx.note || tx.refId || "-"}
                  </p>
                </td>
                <td className="px-6 py-3 text-right">
                  <span className={`font-black text-sm ${isCredit ? "text-emerald-600" : "text-red-500"}`}>
                    {isCredit ? "+" : "-"}{tx.amount} 💎
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  <span className="text-[11px] text-slate-400 font-medium">
                    {tx.balanceBefore ?? "?"} → <span className="font-bold text-slate-700">{tx.balanceAfter ?? "?"}</span>
                  </span>
                </td>
                <td className="px-6 py-3 text-slate-500 text-xs whitespace-nowrap">
                  {formatDate(tx.createdAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
