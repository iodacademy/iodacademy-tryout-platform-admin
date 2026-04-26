"use client";

import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import EventForm from "@/components/events/EventForm";
import FloatingActions from "@/components/ui/FloatingActions";
import Button from "@/components/ui/Button";

export default function EditEventPage({ params }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get('tab') || 'info';
  
  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const eventRef = doc(db, "events", params.eventId);
    const unsubscribe = onSnapshot(eventRef, (docSnap) => {
      if (docSnap.exists()) {
        setEvent({ id: docSnap.id, ...docSnap.data() });
      } else {
        setEvent(null);
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Error fetching event:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [params.eventId]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-slate-500">
        <span className="material-symbols-outlined animate-spin text-4xl mb-4 text-primary">progress_activity</span>
        <p>Memuat data event...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="p-8 text-center text-slate-500 flex flex-col items-center justify-center h-full">
        <span className="material-symbols-outlined text-6xl mb-4 opacity-50">event_busy</span>
        <h2 className="text-xl font-bold mb-2">Event Tidak Ditemukan</h2>
        <p className="mb-6">Event yang Anda cari tidak ada atau sudah dihapus.</p>
        <Button variant="primary" onClick={() => router.push('/admin/event')}>
          Kembali ke Daftar Event
        </Button>
      </div>
    );
  }

  const tabs = [
    { id: 'info', label: 'Info & Pengaturan', icon: 'info' },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-100px)]">
      <div className="flex flex-col gap-1 mb-4 flex-shrink-0 px-1">
        <Link href="/admin/event" className="inline-flex items-center gap-1.5 text-slate-400 hover:text-primary text-[12px] font-bold mb-1 transition-colors group">
          <span className="material-symbols-outlined text-[16px] group-hover:-translate-x-1 transition-transform">arrow_back</span>
          Kembali ke Daftar Event
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-black text-on-surface font-sans tracking-tight">{event.name}</h1>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100/80 border border-slate-200/50 text-[10px] font-bold text-slate-500 shadow-sm ml-2">
            <span className="material-symbols-outlined text-[12px] text-slate-400">fingerprint</span>
            ID: <span className="font-mono text-slate-600">{event.id}</span>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl overflow-hidden flex flex-col flex-1 relative">
        {/* Tab Navigation */}
        <div className="flex overflow-x-auto border-b border-white/40 bg-white/20 px-2 sm:px-6 flex-shrink-0 hide-scrollbar">
          {tabs.map(tab => (
            <Link 
              key={tab.id}
              href={`/admin/event/${event.id}?tab=${tab.id}`}
              className={`flex items-center gap-2 px-4 sm:px-6 py-4 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'border-primary text-primary bg-white/30' 
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-white/10'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">{tab.icon}</span>
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 bg-white/10 relative min-h-[500px] overflow-hidden">
          {activeTab === 'info' && (
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 sm:p-8 pb-32">
              <EventForm initialData={event} isEdit={true} />
            </div>
          )}
        </div>
      </div>

      {/* Floating Actions - Save & Delete */}
      <FloatingActions 
        showDelete={false}
        onSave={() => {
          const customEvent = new CustomEvent('trigger-save', { detail: { tab: activeTab } });
          window.dispatchEvent(customEvent);
        }} 
      />
    </div>
  );
}
