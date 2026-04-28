"use client";

import { useState, useEffect } from "react";
import Button from "@/components/ui/Button";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import Swal from "sweetalert2";

export default function MidtransConfig() {
  const [mode, setMode] = useState("sandbox");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastSaved, setLastSaved] = useState("");

  const webhookUrl = "https://tryoutin.iodacademy.id/api/midtrans/webhook";

  useEffect(() => {
    const fetchMode = async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "midtrans"));
        if (snap.exists()) {
          setMode(snap.data().mode || "sandbox");
          const ts = snap.data().updatedAt?.toDate();
          if (ts) setLastSaved(ts.toLocaleString("id-ID"));
        }
      } catch (err) {
        console.error("Gagal memuat konfigurasi Midtrans:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMode();
  }, []);

  const handleSave = async (selectedMode) => {
    setSaving(true);
    try {
      await setDoc(doc(db, "settings", "midtrans"), {
        mode: selectedMode,
        updatedAt: serverTimestamp(),
      });
      setMode(selectedMode);
      setLastSaved(new Date().toLocaleString("id-ID"));
      Swal.fire({
        title: "Berhasil",
        text: `Mode Midtrans diubah ke ${selectedMode === "production" ? "Production (Live)" : "Sandbox (Testing)"}`,
        icon: "success",
        confirmButtonColor: "#3085d6"
      });
    } catch (err) {
      console.error("Firestore Error:", err);
      Swal.fire({
        title: "Gagal Menyimpan",
        text: `Error: ${err.message}. Pastikan koneksi lancar dan Rules Firestore mengizinkan akses tulis.`,
        icon: "error",
        confirmButtonColor: "#d33"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(webhookUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-10 text-slate-400">
        <span className="material-symbols-outlined animate-spin text-[24px]">progress_activity</span>
        Memuat konfigurasi Midtrans...
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* Mode Toggle */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-on-surface">Lingkungan (Environment)</h2>
            <p className="text-sm text-slate-500 mt-0.5">Pilih mode aktif untuk transaksi pembayaran.</p>
          </div>
          {/* Status badge */}
          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
            mode === "production"
              ? "bg-green-100 text-green-700"
              : "bg-orange-100 text-orange-700"
          }`}>
            <span className={`w-2 h-2 rounded-full ${mode === "production" ? "bg-green-500" : "bg-orange-500"} animate-pulse`} />
            {mode === "production" ? "Production Aktif" : "Sandbox Aktif"}
          </span>
        </div>

        <div className="flex items-center gap-4 p-4 rounded-xl bg-white/40 border-2 border-white/60">
          <button
            onClick={() => !saving && handleSave("sandbox")}
            disabled={saving || mode === "sandbox"}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
              mode === "sandbox"
                ? "bg-orange-500 text-white shadow-md cursor-default"
                : "bg-white/60 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
            }`}
          >
            {saving && mode !== "sandbox" ? (
              <span className="flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span> Menyimpan...
              </span>
            ) : "🧪 Sandbox (Testing)"}
          </button>
          <button
            onClick={() => !saving && handleSave("production")}
            disabled={saving || mode === "production"}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
              mode === "production"
                ? "bg-green-600 text-white shadow-md cursor-default"
                : "bg-white/60 text-slate-400 hover:bg-green-50 hover:text-green-700"
            }`}
          >
            {saving && mode !== "production" ? (
              <span className="flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span> Menyimpan...
              </span>
            ) : "🚀 Production (Live)"}
          </button>
        </div>

        {mode === "production" && (
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            <span className="material-symbols-outlined text-[20px] flex-shrink-0 mt-0.5">warning</span>
            <span><strong>Perhatian!</strong> Mode Production aktif. Setiap transaksi akan memproses <strong>uang nyata</strong> dari pengguna.</span>
          </div>
        )}

        {lastSaved && (
          <p className="text-xs text-slate-400 text-right">
            Terakhir diubah: {lastSaved}
          </p>
        )}
      </div>



      {/* Webhook URL */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-on-surface">URL Webhook</h2>
        <p className="text-sm text-slate-500">
          Salin URL ini dan pasang di <strong>Dashboard Midtrans → Settings → Configuration → Payment Notification URL</strong>. Berlaku untuk Sandbox maupun Production.
        </p>
        <div className="flex items-center gap-2 bg-slate-900 rounded-xl px-4 py-3">
          <span className="text-green-400 font-mono text-sm flex-1 select-all">{webhookUrl}</span>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
              copied ? "bg-green-600 text-white" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">{copied ? "check" : "content_copy"}</span>
            {copied ? "Disalin!" : "Salin"}
          </button>
        </div>
      </div>
    </div>
  );
}
