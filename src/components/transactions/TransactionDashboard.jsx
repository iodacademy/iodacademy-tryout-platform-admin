"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { collection, onSnapshot } from "firebase/firestore";

const formatRupiah = (number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(number);

export default function TransactionDashboard() {
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "transactions"), (snapshot) => {
      const trxList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setTransactions(trxList);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const totalSuccess = transactions.filter((t) => t.status === "settlement").length;
  const totalPending = transactions.filter((t) => t.status === "pending").length;
  const totalFailed = transactions.filter((t) => t.status === "expire" || t.status === "cancel" || t.status === "deny").length;
  const totalRevenue = transactions
    .filter((t) => t.status === "settlement")
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const widgets = [
    {
      title: "Total Pendapatan (All Time)",
      value: isLoading ? "..." : formatRupiah(totalRevenue),
      icon: "account_balance_wallet",
      color: "text-green-600",
      bg: "bg-green-100",
      link: "/admin/transactions/history?status=settlement",
    },
    {
      title: "Transaksi Sukses",
      value: isLoading ? "..." : totalSuccess.toString(),
      icon: "check_circle",
      color: "text-primary",
      bg: "bg-blue-100",
      link: "/admin/transactions/history?status=settlement",
    },
    {
      title: "Transaksi Tertunda (Pending)",
      value: isLoading ? "..." : totalPending.toString(),
      icon: "pending_actions",
      color: "text-warning",
      bg: "bg-orange-100",
      link: "/admin/transactions/history?status=pending",
    },
    {
      title: "Transaksi Gagal / Expired",
      value: isLoading ? "..." : totalFailed.toString(),
      icon: "cancel",
      color: "text-danger",
      bg: "bg-red-100",
      link: "/admin/transactions/history?status=expire",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {widgets.map((w, idx) => (
          <Link href={w.link} key={idx}>
            <div className="glass-panel rounded-xl p-6 hover:shadow-lg transition-shadow cursor-pointer h-full flex flex-col justify-between">
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${w.bg} ${w.color}`}>
                  <span className="material-symbols-outlined text-2xl">{w.icon}</span>
                </div>
                <span className="material-symbols-outlined text-slate-300">arrow_forward_ios</span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-500 mb-1">{w.title}</h3>
                <p className="text-2xl font-bold text-on-surface">{w.value}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="glass-panel rounded-xl p-6 min-h-[300px] flex flex-col items-center justify-center border-2 border-dashed border-white/60">
        <span className="material-symbols-outlined text-6xl text-slate-300 mb-4">monitoring</span>
        <h3 className="text-lg font-bold text-slate-500">Grafik Pendapatan</h3>
        <p className="text-sm text-slate-400">Integrasi chart analitik akan ditambahkan di Fase 3.</p>
      </div>
    </div>
  );
}
