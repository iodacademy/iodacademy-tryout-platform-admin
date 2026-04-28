"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";

export default function TopBar({ userData, isMinimized, setIsMobileOpen }) {
  const pathname = usePathname();
  const [tryoutInfo, setTryoutInfo] = useState(null);
  const [paketInfo, setPaketInfo] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);

  // Detect if we are in tryout edit page
  const segments = pathname.split('/');
  // Format: /admin/tryout/[tryoutId]
  const currentTryoutId = (segments[2] === 'tryout' && segments[3] && segments[3] !== 'new') ? segments[3] : null;

  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab') || 'info';
  const paketId = searchParams.get('paketId');
  const jenisTestId = searchParams.get('jenisTestId');
  const subtestId = searchParams.get('subtestId');

  useEffect(() => {
    if (!currentTryoutId) {
      setTryoutInfo(null);
      return;
    }

    const unsub = onSnapshot(doc(db, "tryouts", currentTryoutId), (docSnap) => {
      if (docSnap.exists()) {
        setTryoutInfo({ id: docSnap.id, ...docSnap.data() });
      } else {
        setTryoutInfo(null);
      }
    });

    return () => unsub();
  }, [currentTryoutId]);

  // Fetch Paket Info
  useEffect(() => {
    if (!currentTryoutId || !paketId) {
      setPaketInfo(null);
      return;
    }

    const unsub = onSnapshot(doc(db, "tryouts", currentTryoutId, "pakets", paketId), (docSnap) => {
      if (docSnap.exists()) {
        setPaketInfo({ id: docSnap.id, ...docSnap.data() });
      } else {
        setPaketInfo(null);
      }
    });

    return () => unsub();
  }, [currentTryoutId, paketId]);

  // Find Subtest & Jenis Test Info
  let activeJenisTest = null;
  let activeSubtest = null;
  
  if (tryoutInfo && jenisTestId) {
    activeJenisTest = tryoutInfo.jenisTests?.find(t => t.id === jenisTestId);
    if (activeJenisTest && subtestId) {
      activeSubtest = activeJenisTest.subtests?.find(s => s.id === subtestId);
    }
  }

  // Get dynamic color based on Jenis Test name/initial
  const getJtColor = (jt) => {
    const name = (jt?.code || jt?.name || "").toUpperCase();
    if (name.includes("TKP")) return "bg-red-500";
    if (name.includes("TIU") || name.includes("INTELIGENSIA")) return "bg-blue-600";
    if (name.includes("TWK") || name.includes("WAWASAN")) return "bg-emerald-600";
    return "bg-primary";
  };

  const jtColor = getJtColor(activeJenisTest);

  const tabs = [
    { id: 'info', label: 'Info', icon: 'info' },
    { id: 'settings', label: 'Konfigurasi', icon: 'timer' },
    { id: 'questions', label: 'Soal', icon: 'quiz' },
    { id: 'advanced', label: 'Setting', icon: 'settings' },
  ];

  const notifications = [
    { id: 1, text: "Transaksi baru masuk (INV-001)", time: "5 menit lalu", icon: "payments", color: "text-emerald-500" },
    { id: 2, text: "User baru terdaftar: Rama", time: "12 menit lalu", icon: "person_add", color: "text-blue-500" },
    { id: 3, text: "Tryout CPNS SKD telah dipublikasi", time: "1 jam lalu", icon: "publish", color: "text-amber-500" },
  ];

  const initials = userData?.name
    ? userData.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : "AD";

  return (
    <header className={`fixed top-0 right-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200/50 shadow-sm font-sans antialiased transition-all duration-300 w-full ${isMinimized ? 'lg:w-[calc(100%-5rem)]' : 'lg:w-[calc(100%-16rem)]'}`}>
      <div className="flex justify-between items-center h-16 px-4 lg:px-6">
        <div className="flex-1 flex items-center gap-4 lg:gap-6 overflow-hidden">
          {/* Hamburger button for mobile */}
          <button 
            className="lg:hidden p-2 -ml-2 text-slate-500 hover:text-primary transition-colors flex items-center justify-center"
            onClick={() => setIsMobileOpen?.(prev => !prev)}
          >
            <span className="material-symbols-outlined">menu</span>
          </button>
          {tryoutInfo ? (
            <>
              {/* Info Tryout (Kiri) */}
              <div className="flex items-center gap-3 shrink-0">
                <Link 
                  href="/admin/tryout"
                  className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-primary/10 hover:text-primary transition-all group"
                >
                  <span className="material-symbols-outlined text-[18px] group-hover:-translate-x-0.5 transition-transform">arrow_back</span>
                </Link>
                <div className="flex flex-col">
                  <h1 className="text-[11px] font-black text-slate-800 uppercase italic truncate max-w-[150px] leading-none">
                    {tryoutInfo.name}
                  </h1>
                  <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase tracking-tighter truncate max-w-[150px]">ID: {tryoutInfo.id}</p>
                </div>
              </div>

              <div className="h-8 w-px bg-slate-200 shrink-0"></div>

              {/* NAVIGASI TAB (Tengah) */}
              <nav className="flex items-center">
                {tabs.map(tab => {
                  const isActive = activeTab === tab.id;
                  return (
                    <div key={tab.id} className="flex items-center">
                      <Link 
                        href={`/admin/tryout/${currentTryoutId}?tab=${tab.id}`}
                        className={`flex items-center gap-1.5 px-4 py-5 text-[11px] font-bold transition-all whitespace-nowrap border-b-2 ${
                          isActive 
                            ? 'border-primary text-primary bg-primary/5' 
                            : 'border-transparent text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
                        {tab.label}
                      </Link>

                      {/* BREADCRUMB PAKET (Jika di tab Soal & ada paket) */}
                      {tab.id === 'questions' && isActive && paketId && (
                        <div className="flex items-center gap-2 ml-1 animate-in fade-in slide-in-from-left-2">
                          <span className="text-slate-300 font-light select-none">›</span>
                          <Link
                            href={`/admin/tryout/${currentTryoutId}?tab=questions`}
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/5 border border-primary/20 hover:bg-primary/10 transition-colors group"
                            title="Kembali ke Daftar Paket"
                          >
                            <span className="material-symbols-outlined text-[14px] text-primary group-hover:-translate-x-0.5 transition-transform">layers</span>
                            <span className="text-[10px] font-black text-slate-700 uppercase tracking-tighter">
                              {paketInfo?.name || "Memuat..."}
                            </span>
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </>
          ) : (
            <div className="relative w-full max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
              <input 
                type="text" 
                placeholder="Cari data, transaksi, atau user..." 
                className="w-full bg-slate-100/50 border border-slate-200/50 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:bg-white focus:border-primary/30 transition-all placeholder-slate-400"
              />
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          
          <div className="ml-4 pl-4 border-l border-slate-200 flex items-center gap-3">
            <div className="text-right hidden lg:block">
              <p className="text-sm font-extrabold text-slate-800 leading-none">{userData?.name || "Loading..."}</p>
              <p className="text-[11px] font-bold text-primary mt-1 uppercase tracking-wider">{userData?.role?.replace("_", " ") || "Admin"}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-blue-700 flex items-center justify-center text-white font-bold text-base shadow-premium border border-white/20 overflow-hidden shrink-0 transition-transform hover:scale-105 duration-300 cursor-pointer">
              {userData?.photoURL ? (
                <img src={userData.photoURL} alt={userData.name} className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
