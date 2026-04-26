"use client";

import { useState, useEffect } from "react";
import Button from "@/components/ui/Button";

const formatRupiah = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n);

export default function PackageEditPanel({ pkg, onClose, onSave, onDelete }) {
  const [form, setForm] = useState({ ...pkg });

  useEffect(() => {
    setForm({ ...pkg });
  }, [pkg]);

  // Auto-focus input terakhir jika baris bertambah
  useEffect(() => {
    if (form.features?.length > pkg.features?.length || form.features?.length > 1) {
      const inputs = document.querySelectorAll(".feature-input");
      if (inputs.length > 0) {
        const lastInput = inputs[inputs.length - 1];
        lastInput.focus();
      }
    }
  }, [form.features?.length]);

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const inputClass =
    "w-full rounded-lg px-4 py-2.5 text-on-surface border-2 border-slate-300 bg-white/60 focus:bg-white focus:border-primary transition-all outline-none text-sm";

  return (
    <div className="glass-panel rounded-2xl h-full flex flex-col overflow-hidden">
      {/* Panel Header */}
      <div className="p-6 border-b border-white/40 flex justify-between items-center bg-white/20 flex-shrink-0">
        <div>
          <h2 className="text-xl font-bold text-on-surface">Edit Paket {pkg.name}</h2>
          <p className="text-sm text-slate-500 mt-0.5">Kelola informasi paket dan fitur yang didapat siswa.</p>
        </div>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:bg-white hover:text-danger transition-all">
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      {/* Panel Body — Scrollable */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-5">

        {/* Nama & Badge */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Paket</label>
            <input type="text" value={form.name} onChange={(e) => handleChange("name", e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Label Badge</label>
            <input type="text" value={form.badgeLabel} onChange={(e) => handleChange("badgeLabel", e.target.value)} className={inputClass} placeholder="Contoh: Populer" />
          </div>
        </div>

        {/* Kuota & Durasi */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Kuota Tryout (Jumlah Paket)</label>
            <input type="number" value={form.quotaAmount || 0} onChange={(e) => handleChange("quotaAmount", parseInt(e.target.value))} className={inputClass} min={1} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Masa Berlaku (Teks)</label>
            <input type="text" value={form.activePeriod || ""} onChange={(e) => handleChange("activePeriod", e.target.value)} className={inputClass} placeholder="Contoh: 6 Bulan, 1 Tahun" />
          </div>
        </div>

        {/* Harga */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Harga Jual (Rp)</label>
            <input type="number" value={form.price} onChange={(e) => handleChange("price", parseInt(e.target.value))} className={inputClass} min={0} />
            <p className="text-xs text-primary mt-1 font-semibold">{formatRupiah(form.price || 0)}</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Harga Coret (Rp)</label>
            <input type="number" value={form.originalPrice} onChange={(e) => handleChange("originalPrice", parseInt(e.target.value))} className={inputClass} min={0} />
            <p className="text-xs text-slate-400 mt-1 line-through">{formatRupiah(form.originalPrice || 0)}</p>
          </div>
        </div>

        {/* Midtrans Item ID */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Midtrans Item ID</label>
          <input
            type="text"
            value={form.midtransItemId}
            onChange={(e) => handleChange("midtransItemId", e.target.value.toUpperCase())}
            className={`${inputClass} font-mono uppercase`}
            placeholder="PKG-SILVER-01"
          />
          <p className="text-xs text-slate-400 mt-1">ID ini akan dikirim ke Midtrans sebagai identifikasi item transaksi.</p>
        </div>

        {/* Theme Selector */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Tema Warna & Icon</label>
          <div className="flex flex-wrap gap-3">
            {[
              { id: "slate", color: "bg-slate-500", icon: "💿" },
              { id: "yellow", color: "bg-yellow-400", icon: "⭐" },
              { id: "blue", color: "bg-blue-500", icon: "💎" },
              { id: "purple", color: "bg-purple-500", icon: "🔮" },
              { id: "emerald", color: "bg-emerald-500", icon: "🌿" },
              { id: "rose", color: "bg-rose-500", icon: "🌹" },
              { id: "orange", color: "bg-orange-500", icon: "🔥" },
            ].map((theme) => (
              <button
                key={theme.id}
                onClick={() => handleChange("color", theme.id)}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  form.color === theme.id 
                  ? "ring-4 ring-offset-2 ring-primary scale-110" 
                  : "hover:scale-105 opacity-70 hover:opacity-100"
                } ${theme.color} text-white shadow-lg`}
                title={theme.id}
              >
                <span className="text-[18px]">{theme.icon}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Deskripsi */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Deskripsi Singkat</label>
          <textarea
            value={form.description}
            onChange={(e) => handleChange("description", e.target.value)}
            className={`${inputClass} min-h-[80px]`}
            placeholder="Deskripsi paket untuk halaman pembelian..."
          />
        </div>

        {/* Fitur / Isi Paket */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="block text-sm font-semibold text-slate-700">Daftar Fitur / Isi Paket</label>
            <button 
              onClick={() => {
                const newFeatures = [...(form.features || []), ""];
                handleChange("features", newFeatures);
              }}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              Tambah Baris
            </button>
          </div>
          <div className="space-y-2">
            {(form.features || []).map((feature, idx) => (
              <div key={idx} className="flex gap-2 group">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[14px] font-bold text-slate-400">
                  {idx + 1}
                </div>
                <input 
                  type="text" 
                  value={feature}
                  onChange={(e) => {
                    const newFeatures = [...form.features];
                    newFeatures[idx] = e.target.value;
                    handleChange("features", newFeatures);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const newFeatures = [...(form.features || []), ""];
                      handleChange("features", newFeatures);
                    }
                  }}
                  className={`${inputClass} flex-1 feature-input`}
                  placeholder="Contoh: Akses Video Pembahasan"
                />
                <button 
                  onClick={() => {
                    const newFeatures = form.features.filter((_, i) => i !== idx);
                    handleChange("features", newFeatures);
                  }}
                  className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-danger hover:border-danger transition-all opacity-0 group-hover:opacity-100"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Toggle */}
        <div className="grid grid-cols-2 gap-4 pt-2">
          <label className="flex items-center gap-3 p-4 rounded-xl border-2 border-slate-200 bg-white/40 cursor-pointer hover:border-primary transition-all">
            <div className={`w-10 h-6 rounded-full transition-all relative ${form.isFeatured ? "bg-primary" : "bg-slate-300"}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${form.isFeatured ? "left-5" : "left-1"}`} />
            </div>
            <input type="checkbox" className="hidden" checked={form.isFeatured} onChange={(e) => handleChange("isFeatured", e.target.checked)} />
            <span className="text-sm font-semibold text-slate-700">🔥 Paket Unggulan</span>
          </label>
          <label className="flex items-center gap-3 p-4 rounded-xl border-2 border-slate-200 bg-white/40 cursor-pointer hover:border-green-400 transition-all">
            <div className={`w-10 h-6 rounded-full transition-all relative ${form.isActive ? "bg-green-500" : "bg-slate-300"}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${form.isActive ? "left-5" : "left-1"}`} />
            </div>
            <input type="checkbox" className="hidden" checked={form.isActive} onChange={(e) => handleChange("isActive", e.target.checked)} />
            <span className="text-sm font-semibold text-slate-700">✅ Paket Aktif</span>
          </label>
        </div>
      </div>

      {/* Panel Footer */}
      <div className="p-6 border-t border-white/40 flex justify-between items-center flex-shrink-0 bg-white/10">
        <div>
          {pkg.id && (
            <Button variant="danger" onClick={() => onDelete(form)} className="shadow-lg shadow-danger/20 flex items-center gap-1 text-sm py-2">
              <span className="material-symbols-outlined text-[18px]">delete</span>
              Hapus Paket
            </Button>
          )}
        </div>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={() => onSave(form)} className="shadow-lg shadow-primary/20">
            <span className="material-symbols-outlined mr-2 text-[18px]">save</span>
            Simpan Perubahan
          </Button>
        </div>
      </div>
    </div>
  );
}
