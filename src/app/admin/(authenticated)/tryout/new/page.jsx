"use client";

import Link from "next/link";
import TryoutForm from "@/components/tryout/TryoutForm";
import FloatingActions from "@/components/ui/FloatingActions";

export default function NewTryoutPage() {
  const handleSave = () => {
    const event = new CustomEvent('trigger-save', { detail: { tab: 'info' } });
    window.dispatchEvent(event);
  };

  return (
    <div className="flex flex-col gap-6 pb-20">
      <div className="flex flex-col gap-1 mb-2">
        <Link href="/admin/tryout" className="inline-flex items-center gap-2 text-slate-500 hover:text-primary text-sm font-semibold mb-2 transition-colors">
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          Kembali ke Daftar Tryout
        </Link>
        <h1 className="text-3xl font-bold text-on-surface font-display">Buat Tryout Baru</h1>
        <p className="text-on-surface-variant max-w-xl">
          Isi informasi dasar tryout. Anda dapat menambahkan soal dan mengatur bobot penilaian setelah tryout berhasil dibuat.
        </p>
      </div>

      <div className="glass-panel rounded-xl p-6 sm:p-8">
        <TryoutForm isEdit={false} />
      </div>

      <FloatingActions 
        onSave={handleSave}
        saveTitle="Buat Tryout Baru"
      />
    </div>
  );
}
