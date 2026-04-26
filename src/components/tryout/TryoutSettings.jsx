"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import Button from "@/components/ui/Button";
import { showToast, showError } from "@/lib/swal";

export default function TryoutSettings({ tryout }) {
  
  // Map Tailwind names to Hex for inline styles
  const getSafeColor = (colorName) => {
    if (!colorName) return null;
    const colorMap = {
      'emerald': '#10b981',
      'indigo': '#6366f1',
      'rose': '#f43f5e',
      'amber': '#f59e0b',
      'sky': '#0ea5e9',
      'violet': '#8b5cf6',
      'fuchsia': '#d946ef',
      'pink': '#ec4899',
      'orange': '#f97316',
      'slate': '#64748b',
      'blue': '#3b82f6',
      'green': '#22c55e',
      'red': '#ef4444',
    };
    return colorMap[colorName.toLowerCase()] || colorName;
  };

  // Logic to determine if text should be dark or light based on background brightness
  const getContrastColor = (bgColor) => {
    if (!bgColor) return 'text-white';
    
    let color = getSafeColor(bgColor);
    
    // If it's a tailwind class, we'll return a default (mostly white) 
    // unless it's a known light color class
    if (color.startsWith('bg-')) {
      const lightColors = ['yellow', 'amber', 'lime', 'white', 'orange-100', 'orange-200', 'orange-300'];
      return lightColors.some(c => color.includes(c)) ? 'text-slate-900' : 'text-white';
    }

    // Convert hex to RGB to check luminance
    let r, g, b;
    if (color.startsWith('#')) {
      const hex = color.replace('#', '');
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    } else {
      // Fallback for simple names not in hex or not recognized
      // This is a simplified check for common bright names
      const brightNames = ['yellow', 'white', 'cyan', 'lime', 'aqua', 'gold'];
      return brightNames.includes(color.toLowerCase()) ? 'text-slate-900' : 'text-white';
    }

    // Formula for luminance (0.299*R + 0.587*G + 0.114*B)
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.65 ? 'text-slate-900' : 'text-white';
  };

  const [settings, setSettings] = useState({
    status: tryout.status || "offline",
    maxAttempts: tryout.maxAttempts || 1,
    packages: tryout.assignedPackageIds || []
  });

  const [dbPackages, setDbPackages] = useState([]);
  const [isPkgLoading, setIsPkgLoading] = useState(true);

  // Fetch real packages from Firestore
  useEffect(() => {
    const q = query(collection(db, "packages"), orderBy("name", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const pkgList = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name,
        color: doc.data().color || "bg-primary", // Fallback color
        ...doc.data()
      }));
      setDbPackages(pkgList);
      setIsPkgLoading(false);
    }, (error) => {
      console.error("Error fetching packages:", error);
      setIsPkgLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleSave = async (e) => {
      if (e.detail.tab === 'advanced') { // This tab is 'Setting'
        try {
          const tryoutRef = doc(db, "tryouts", tryout.id);
          await updateDoc(tryoutRef, {
            status: settings.status,
            assignedPackageIds: settings.packages,
            updatedAt: serverTimestamp()
          });
          showToast({ title: "Pengaturan berhasil disimpan", icon: "success" });
        } catch (error) {
          showError({ title: "Gagal Menyimpan", text: error.message });
        }
      }
    };
    window.addEventListener('trigger-save', handleSave);
    return () => window.removeEventListener('trigger-save', handleSave);
  }, [settings, tryout.id]);

  const handleTogglePackage = (pkgId) => {
    setSettings(prev => {
      const current = [...prev.packages];
      if (current.includes(pkgId)) {
        return { ...prev, packages: current.filter(id => id !== pkgId) };
      } else {
        return { ...prev, packages: [...current, pkgId] };
      }
    });
  };

  return (
    <div className="space-y-8 max-w-3xl">
      {/* Status Setting */}
      <div className="p-5 border border-white/60 bg-white/40 rounded-xl">
        <h3 className="font-semibold text-on-surface mb-4">Status & Visibilitas</h3>
        <div className="flex gap-4">
          <label className={`flex-1 flex flex-col items-center p-4 rounded-lg border-2 cursor-pointer transition-all ${settings.status === 'online' ? 'border-brand-green bg-brand-green/10 text-brand-green' : 'border-white/60 bg-white/50 text-slate-500 hover:bg-white/80'}`}>
            <input 
              type="radio" 
              name="status" 
              value="online" 
              className="sr-only"
              checked={settings.status === 'online'}
              onChange={(e) => setSettings({...settings, status: e.target.value})}
            />
            <span className="material-symbols-outlined text-3xl mb-2">public</span>
            <span className="font-semibold">Online (Active)</span>
            <span className="text-xs text-center mt-1 opacity-80">Peserta dapat melihat dan mengerjakan</span>
          </label>
          <label className={`flex-1 flex flex-col items-center p-4 rounded-lg border-2 cursor-pointer transition-all ${settings.status === 'offline' ? 'border-brand-amber bg-brand-amber/10 text-brand-amber' : 'border-white/60 bg-white/50 text-slate-500 hover:bg-white/80'}`}>
            <input 
              type="radio" 
              name="status" 
              value="offline" 
              className="sr-only"
              checked={settings.status === 'offline'}
              onChange={(e) => setSettings({...settings, status: e.target.value})}
            />
            <span className="material-symbols-outlined text-3xl mb-2">visibility_off</span>
            <span className="font-semibold">Offline (Draft)</span>
            <span className="text-xs text-center mt-1 opacity-80">Tersembunyi dari sistem peserta</span>
          </label>
        </div>
      </div>

      {/* Access Settings */}
      {!tryout.isUsedInEvent && (
        <div className="p-5 border border-white/60 bg-white/40 rounded-xl">
          <h3 className="font-semibold text-on-surface mb-1">Akses Paket</h3>
          <p className="text-sm text-slate-500 mb-4">Tryout ini dapat dikerjakan oleh pengguna yang memiliki paket berikut:</p>
          
          <div className="flex flex-wrap gap-3">
            {isPkgLoading ? (
              <div className="flex items-center gap-2 text-slate-400 text-xs py-2">
                <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                Memuat daftar paket...
              </div>
            ) : dbPackages.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Belum ada paket yang terdaftar di database.</p>
            ) : (
              <>
                {/* Tombol Pilih Semua */}
                <button 
                  type="button"
                  onClick={() => {
                    if (settings.packages.length === dbPackages.length) {
                      setSettings({ ...settings, packages: [] });
                    } else {
                      setSettings({ ...settings, packages: dbPackages.map(p => p.id) });
                    }
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full border cursor-pointer transition-all duration-300 ${
                    settings.packages.length === dbPackages.length && dbPackages.length > 0
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg border-transparent scale-105' 
                      : 'border-slate-300 bg-white/60 text-slate-600 hover:bg-white hover:border-indigo-400'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {settings.packages.length === dbPackages.length && dbPackages.length > 0 ? 'done_all' : 'select_all'}
                  </span>
                  <span className="font-bold text-sm">Semua Paket</span>
                </button>

                {/* Divider kecil jika ada paket lain */}
                {dbPackages.length > 0 && <div className="w-px h-8 bg-slate-200 mx-1"></div>}

                {dbPackages.map(pkg => (
                  <label 
                    key={pkg.id} 
                    style={{ 
                      backgroundColor: settings.packages.includes(pkg.id) 
                        ? (pkg.color && !pkg.color.startsWith('bg-') ? getSafeColor(pkg.color) : '') 
                        : '' 
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full border cursor-pointer transition-all duration-300 ${
                      settings.packages.includes(pkg.id) 
                        ? `${(pkg.color && pkg.color.startsWith('bg-')) ? pkg.color : (!pkg.color || pkg.color.trim() === '' ? 'bg-primary' : '')} ${getContrastColor(pkg.color)} shadow-lg border-transparent scale-105` 
                        : 'border-slate-300 bg-white/60 text-slate-600 hover:bg-white hover:border-primary/50'
                    }`}
                  >
                    <input 
                      type="checkbox" 
                      className="sr-only"
                      checked={settings.packages.includes(pkg.id)}
                      onChange={() => handleTogglePackage(pkg.id)}
                    />
                    <span className="material-symbols-outlined text-[18px]">
                      {settings.packages.includes(pkg.id) ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span className="font-semibold text-sm">{pkg.name}</span>
                  </label>
                ))}
              </>
            )}
          </div>
          {settings.packages.length === 0 && (
            <p className="text-sm text-amber-600 mt-3 font-medium flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">warning</span>
              Jika tidak ada paket yang dipilih, tryout ini berstatus Gratis untuk semua pendaftar.
            </p>
          )}
        </div>
      )}


      
      {/* Floating Save Button handled by parent */}
    </div>
  );
}
