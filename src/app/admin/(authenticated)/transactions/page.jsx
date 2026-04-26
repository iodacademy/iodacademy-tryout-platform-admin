"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import TransactionTable from "@/components/transactions/TransactionTable";
import PageHeader from "@/components/ui/PageHeader";

export default function TransactionHistoryPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  return (
    <div className="space-y-6 h-[calc(100vh-100px)] flex flex-col">
      <PageHeader 
        title="Riwayat Transaksi" 
        subtitle="Seluruh riwayat pembayaran Paket Tryout dan Tiket Event."
      />

      <div className="flex-1 overflow-hidden">
        <TransactionTable initialStatus={initialStatus} />
      </div>
    </div>
  );
}
