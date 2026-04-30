"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import TransactionTable from "@/components/transactions/TransactionTable";
import PageHeader from "@/components/ui/PageHeader";

export default function TransactionHistoryPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  // State toolbar diangkat ke sini agar bisa dipasang di PageHeader
  const [search, setSearch]             = useState("");
  const [filterStatus, setFilterStatus] = useState(initialStatus);
  const [filterType, setFilterType]     = useState("all");
  // Counter dari TransactionTable (di-lift up via callback)
  const [counterText, setCounterText]   = useState("");
  const [isSearching, setIsSearching]   = useState(false);

  return (
    <div className="space-y-4 h-[calc(100vh-100px)] flex flex-col">

      {/* ── Header + Toolbar sejajar ── */}
      <PageHeader
        title="Riwayat Transaksi"
        subtitle="Seluruh riwayat pembayaran Paket Tryout dan Tiket Event."
      >
        {/* Search */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">search</span>
          {isSearching && (
            <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-primary text-[15px] animate-spin">progress_activity</span>
          )}
          <input
            type="text"
            placeholder="Cari Order ID, email, item..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-56 lg:w-72 glass-input rounded-lg py-2 pl-9 pr-9 text-sm text-on-surface outline-none border border-slate-200"
          />
        </div>

        {/* Filter Status */}
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="glass-input rounded-lg py-2 px-3 text-sm text-slate-600 outline-none border border-slate-200 bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="settlement">Sukses</option>
          <option value="pending">Pending</option>
          <option value="deny">Ditolak</option>
          <option value="cancel">Dibatalkan</option>
          <option value="expire">Expired</option>
        </select>

        {/* Filter Jenis */}
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="glass-input rounded-lg py-2 px-3 text-sm text-slate-600 outline-none border border-slate-200 bg-white"
        >
          <option value="all">Semua Jenis</option>
          <option value="package">Paket Tryout</option>
          <option value="event_ticket">Tiket Event</option>
        </select>

        {/* Counter */}
        {counterText && (
          <span className="text-xs text-slate-500 bg-white/80 px-3 py-2 rounded-lg border border-slate-200 whitespace-nowrap hidden lg:block">
            {counterText}
          </span>
        )}
      </PageHeader>

      {/* ── Tabel (full height) ── */}
      <div className="flex-1 overflow-hidden">
        <TransactionTable
          search={search}
          filterStatus={filterStatus}
          filterType={filterType}
          onCounterChange={setCounterText}
          onSearchingChange={setIsSearching}
        />
      </div>
    </div>
  );
}
