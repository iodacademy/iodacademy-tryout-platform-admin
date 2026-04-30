"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import {
  collection, query, orderBy, limit,
  onSnapshot, getDocs
} from "firebase/firestore";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
};

/**
 * Tabel riwayat penukaran Diamond untuk mengakses paket tryout.
 * Sumber data: users/{uid}/activeTryouts + users/{uid}/tryoutSessions
 */
export default function UserRedemptionLog({ userId }) {
  const [redemptions, setRedemptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tryoutMap, setTryoutMap] = useState({});

  // Load nama tryout
  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDocs(collection(db, "tryouts"));
        const map = {};
        snap.docs.forEach(d => {
          map[d.id] = d.data().name || d.data().categoryName || d.id;
        });
        setTryoutMap(map);
      } catch (e) { /* ignore */ }
    };
    load();
  }, []);

  useEffect(() => {
    if (!userId) return;
    setIsLoading(true);

    // Ambil dari quotaTransactions, filter hanya type=debit & refType=activation
    const q = query(
      collection(db, "users", userId, "quotaTransactions"),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsub = onSnapshot(q, (snap) => {
      const activations = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(tx => tx.refType === "activation" && tx.type === "debit");
      setRedemptions(activations);
      setIsLoading(false);
    }, () => setIsLoading(false));

    return () => unsub();
  }, [userId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10 text-slate-400 gap-2">
        <span className="material-symbols-outlined animate-spin text-2xl text-primary">progress_activity</span>
        <p className="text-sm">Memuat riwayat penukaran...</p>
      </div>
    );
  }

  if (redemptions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-slate-400">
        <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">bolt</span>
        <p className="text-sm">Belum ada penukaran Diamond.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-6">
      <table className="w-full text-sm text-left border-t border-slate-100">
        <thead>
          <tr className="bg-slate-50/60">
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tryout</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Keterangan</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px] text-center">Diamond Dipakai</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px] text-center">Sisa Setelah</th>
            <th className="px-6 py-3 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {redemptions.map((tx) => {
            const tryoutName = tryoutMap[tx.refId] || tx.refId || "-";
            return (
              <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-6 py-3">
                  <p className="font-bold text-slate-800 text-xs truncate max-w-[180px]">{tryoutName}</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">{tx.refId}</p>
                </td>
                <td className="px-6 py-3">
                  <p className="text-slate-600 text-xs truncate max-w-[160px]">{tx.note || "-"}</p>
                </td>
                <td className="px-6 py-3 text-center">
                  <span className="inline-flex items-center gap-1 font-black text-sm text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-100">
                    -{tx.amount} 💎
                  </span>
                </td>
                <td className="px-6 py-3 text-center">
                  <span className="text-xs font-bold text-slate-700">{tx.balanceAfter ?? "?"} 💎</span>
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
