"use client";

import EventForm from "@/components/events/EventForm";
import Link from "next/link";
import FloatingActions from "@/components/ui/FloatingActions";

export default function NewEventPage() {
  const handleSave = () => {
    const event = new CustomEvent('trigger-save', { detail: { tab: 'info' } });
    window.dispatchEvent(event);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <Link href="/admin/event" className="w-10 h-10 rounded-full bg-white/40 border border-white/60 flex items-center justify-center text-slate-500 hover:bg-white hover:text-primary transition-all">
          <span className="material-symbols-outlined">arrow_back</span>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-on-surface">Buat Event Baru</h1>
          <p className="text-on-surface-variant text-sm mt-1">
            Isi formulir di bawah untuk menjadwalkan event tryout baru.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-4 sm:p-8">
        <EventForm isEdit={false} />
      </div>

      <FloatingActions 
        onSave={handleSave}
        saveText="Buat Event Sekarang"
      />
    </div>
  );
}
