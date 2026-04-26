import TransactionDashboard from "@/components/transactions/TransactionDashboard";
import Link from "next/link";
import PageHeader from "@/components/ui/PageHeader";

export default function TransactionDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="Dashboard Transaksi" 
        subtitle="Ringkasan statistik pembayaran dan pendapatan platform."
      >
        <Link
          href="/admin/transactions"
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all self-start sm:self-center"
        >
          <span className="material-symbols-outlined text-[20px]">receipt_long</span>
          Lihat Riwayat Lengkap
        </Link>
      </PageHeader>

      <TransactionDashboard />
    </div>
  );
}
