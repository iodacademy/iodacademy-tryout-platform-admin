"use client";

import { useState, useEffect } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { showToast } from "@/lib/swal";

const ToolCard = ({ icon, title, description, actionLabel, actionVariant = "primary", onAction, isLoading }) => {
  const variantClass = {
    primary: "bg-primary text-white hover:bg-primary/90 shadow-primary/20",
    warning: "bg-orange-500 text-white hover:bg-orange-600 shadow-orange-200",
    danger: "bg-danger text-white hover:bg-danger/90 shadow-danger/20",
    neutral: "bg-slate-600 text-white hover:bg-slate-700 shadow-slate-200",
  }[actionVariant];

  return (
    <div className="glass-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="w-12 h-12 rounded-xl bg-white/60 flex items-center justify-center flex-shrink-0 border border-white/60">
        <span className="material-symbols-outlined text-2xl text-slate-500">{icon}</span>
      </div>
      <div className="flex-1">
        <h3 className="font-bold text-on-surface">{title}</h3>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      <button
        onClick={onAction}
        disabled={isLoading}
        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm shadow-lg transition-all flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${variantClass}`}
      >
        {isLoading ? (
          <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
        ) : (
          <span className="material-symbols-outlined text-[18px]">play_arrow</span>
        )}
        {isLoading ? "Memproses..." : actionLabel}
      </button>
    </div>
  );
};

export default function ToolsPanel() {
  const [loadingTool, setLoadingTool] = useState(null);
  const [hideKompetisi, setHideKompetisi] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const docRef = doc(db, 'settings', 'app');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setHideKompetisi(snap.data().hideKompetisi || false);
        }
      } catch (err) {
        console.error("Failed to load settings:", err);
      } finally {
        setLoadingSettings(false);
      }
    };
    fetchSettings();
  }, []);

  const toggleKompetisi = async () => {
    try {
      const newValue = !hideKompetisi;
      setHideKompetisi(newValue); // Optimistic UI update
      await setDoc(doc(db, 'settings', 'app'), { hideKompetisi: newValue }, { merge: true });
      showToast({ title: "Pengaturan berhasil disimpan!", icon: "success" });
    } catch (err) {
      alert("Gagal menyimpan pengaturan: " + err.message);
      setHideKompetisi(!hideKompetisi); // Rollback
    }
  };

  const runTool = (id, label) => {
    setLoadingTool(id);
    setTimeout(() => {
      setLoadingTool(null);
      alert(`✅ Tool "${label}" selesai dijalankan (simulasi).\nIntegrasi Firebase akan ditambahkan di Fase 2.`);
    }, 2000);
  };

  const seedAdmin = async () => {
    setLoadingTool("seed-admin");
    try {
      const res = await fetch("/api/dev/seed-admin", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ Master Admin berhasil didaftarkan!\nUID: ${data.uid}\nSilakan login dengan kode: SUPERADMIN2026`);
      } else {
        alert(`❌ Gagal: ${data.error}`);
      }
    } catch (error) {
      alert(`❌ Error: ${error.message}`);
    } finally {
      setLoadingTool(null);
    }
  };

  const seedUsers = async () => {
    setLoadingTool("seed-users");
    try {
      const res = await fetch("/api/dev/seed-users", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ Data User berhasil di-seed!\nSekarang Anda bisa login menggunakan email yang terdaftar.`);
      } else {
        alert(`❌ Gagal: ${data.error}`);
      }
    } catch (error) {
      alert(`❌ Error: ${error.message}`);
    } finally {
      setLoadingTool(null);
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <section>
        <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-slate-400">settings_applications</span>
          Pengaturan Aplikasi User
        </h2>
        <div className="space-y-3">
          <div className="glass-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/60 flex items-center justify-center flex-shrink-0 border border-white/60">
              <span className="material-symbols-outlined text-2xl text-blue-500">visibility_off</span>
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-on-surface">Sembunyikan Menu Kompetisi</h3>
              <p className="text-sm text-slate-500">Jika diaktifkan, menu Kompetisi tidak akan muncul di Aplikasi User (Sidebar navigasi).</p>
            </div>
            <div className="flex items-center">
              {loadingSettings ? (
                <div className="w-10 h-6 bg-slate-200 rounded-full animate-pulse" />
              ) : (
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer" 
                    checked={hideKompetisi}
                    onChange={toggleKompetisi}
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              )}
            </div>
          </div>

          <div className="glass-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/60 flex items-center justify-center flex-shrink-0 border border-white/60">
              <span className="material-symbols-outlined text-2xl text-slate-500">web</span>
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-on-surface">Manajemen Landing Page</h3>
              <p className="text-sm text-slate-500">Buat halaman promosi baru atau kelola landing page yang sudah ada (Hapus, Edit, Arsip, dll).</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2 flex-shrink-0">
              <button
                onClick={() => window.open("/admin/generator", "_blank")}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:shadow"
              >
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                Buka Generator
              </button>
              <button
                onClick={() => window.open("/admin/landing-pages", "_blank")}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm shadow-lg transition-all bg-primary text-white hover:bg-primary/90 shadow-primary/20"
              >
                <span className="material-symbols-outlined text-[18px]">list_alt</span>
                Daftar Landing Page
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
