"use client";

import { useState, useEffect } from "react";
import Button from "@/components/ui/Button";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import Swal from "sweetalert2";

export default function PaymentGatewayConfig() {
  const [activeGateway, setActiveGateway] = useState("midtrans");
  const [midtransMode, setMidtransMode] = useState("sandbox");
  const [mayarMode, setMayarMode] = useState("sandbox");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState({});
  const [lastSaved, setLastSaved] = useState("");

  const midtransWebhookUrl = "https://tryoutin.iodacademy.id/api/midtrans/webhook";
  const mayarWebhookInfo = "Webhook Mayar diproses melalui Google Apps Script (GAS) Anda.";

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        // Try new unified config first
        const paymentSnap = await getDoc(doc(db, "settings", "payment"));
        if (paymentSnap.exists()) {
          const data = paymentSnap.data();
          setActiveGateway(data.activeGateway || "midtrans");
          setMidtransMode(data.midtrans?.mode || "sandbox");
          setMayarMode(data.mayar?.mode || "sandbox");
          const ts = data.updatedAt?.toDate();
          if (ts) setLastSaved(ts.toLocaleString("id-ID"));
        } else {
          // Fallback: read legacy midtrans config
          const midtransSnap = await getDoc(doc(db, "settings", "midtrans"));
          if (midtransSnap.exists()) {
            setMidtransMode(midtransSnap.data().mode || "sandbox");
            const ts = midtransSnap.data().updatedAt?.toDate();
            if (ts) setLastSaved(ts.toLocaleString("id-ID"));
          }
        }
      } catch (err) {
        console.error("Gagal memuat konfigurasi:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, []);

  const handleSave = async (overrides = {}) => {
    setSaving(true);
    const newConfig = {
      activeGateway,
      midtrans: { mode: midtransMode },
      mayar: { mode: mayarMode },
      ...overrides,
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, "settings", "payment"), newConfig);
      // Also update legacy midtrans doc for backward compatibility
      await setDoc(doc(db, "settings", "midtrans"), {
        mode: newConfig.midtrans?.mode || midtransMode,
        updatedAt: serverTimestamp(),
      });

      setLastSaved(new Date().toLocaleString("id-ID"));
      if (overrides.activeGateway) setActiveGateway(overrides.activeGateway);
      if (overrides.midtrans?.mode) setMidtransMode(overrides.midtrans.mode);
      if (overrides.mayar?.mode) setMayarMode(overrides.mayar.mode);

      Swal.fire({
        title: "Berhasil Disimpan",
        text: "Konfigurasi pembayaran telah diperbarui.",
        icon: "success",
        confirmButtonColor: "#3085d6"
      });
    } catch (err) {
      console.error("Firestore Error:", err);
      Swal.fire({
        title: "Gagal Menyimpan",
        text: `Error: ${err.message}`,
        icon: "error",
        confirmButtonColor: "#d33"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = (key, text) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(prev => ({ ...prev, [key]: true }));
      setTimeout(() => setCopied(prev => ({ ...prev, [key]: false })), 2000);
    });
  };

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-10 text-slate-400">
        <span className="material-symbols-outlined animate-spin text-[24px]">progress_activity</span>
        Memuat konfigurasi pembayaran...
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">

      {/* ===== GATEWAY SELECTOR ===== */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-on-surface">Payment Gateway Aktif</h2>
            <p className="text-sm text-slate-500 mt-0.5">Pilih gateway yang digunakan untuk menerima pembayaran.</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
            activeGateway === "midtrans"
              ? "bg-blue-100 text-blue-700"
              : "bg-purple-100 text-purple-700"
          }`}>
            <span className={`w-2 h-2 rounded-full ${activeGateway === "midtrans" ? "bg-blue-500" : "bg-purple-500"} animate-pulse`} />
            {activeGateway === "midtrans" ? "Midtrans" : "Mayar"} Aktif
          </span>
        </div>

        <div className="flex items-center gap-4 p-4 rounded-xl bg-white/40 border-2 border-white/60">
          <button
            onClick={() => !saving && handleSave({ activeGateway: "midtrans" })}
            disabled={saving || activeGateway === "midtrans"}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
              activeGateway === "midtrans"
                ? "bg-blue-600 text-white shadow-md cursor-default"
                : "bg-white/60 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
            }`}
          >
            {saving && activeGateway !== "midtrans" ? (
              <span className="flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span> Menyimpan...
              </span>
            ) : "💳 Midtrans"}
          </button>
          <button
            onClick={() => !saving && handleSave({ activeGateway: "mayar" })}
            disabled={saving || activeGateway === "mayar"}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
              activeGateway === "mayar"
                ? "bg-purple-600 text-white shadow-md cursor-default"
                : "bg-white/60 text-slate-400 hover:bg-purple-50 hover:text-purple-600"
            }`}
          >
            {saving && activeGateway !== "mayar" ? (
              <span className="flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span> Menyimpan...
              </span>
            ) : "🟣 Mayar"}
          </button>
        </div>
      </div>

      {/* ===== MIDTRANS CONFIG ===== */}
      <div className={`glass-panel rounded-2xl p-6 space-y-4 transition-all ${activeGateway !== "midtrans" ? "opacity-50" : ""}`}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl">💳</span>
          <h2 className="text-lg font-bold text-on-surface">Midtrans</h2>
          {activeGateway === "midtrans" && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">AKTIF</span>
          )}
        </div>

        {/* Mode Toggle */}
        <div>
          <p className="text-sm text-slate-500 mb-3">Mode transaksi:</p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => !saving && handleSave({ midtrans: { mode: "sandbox" } })}
              disabled={saving || midtransMode === "sandbox"}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
                midtransMode === "sandbox"
                  ? "bg-orange-500 text-white shadow-md cursor-default"
                  : "bg-white/60 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
              }`}
            >
              🧪 Sandbox
            </button>
            <button
              onClick={() => !saving && handleSave({ midtrans: { mode: "production" } })}
              disabled={saving || midtransMode === "production"}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
                midtransMode === "production"
                  ? "bg-green-600 text-white shadow-md cursor-default"
                  : "bg-white/60 text-slate-400 hover:bg-green-50 hover:text-green-700"
              }`}
            >
              🚀 Production
            </button>
          </div>
        </div>

        {midtransMode === "production" && (
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            <span className="material-symbols-outlined text-[20px] flex-shrink-0 mt-0.5">warning</span>
            <span><strong>Perhatian!</strong> Mode Production aktif. Transaksi akan memproses <strong>uang nyata</strong>.</span>
          </div>
        )}

        {/* Webhook URL */}
        <div>
          <p className="text-sm text-slate-500 mb-2">
            Webhook URL — Pasang di <strong>Dashboard Midtrans → Settings → Payment Notification URL</strong>
          </p>
          <div className="flex items-center gap-2 bg-slate-900 rounded-xl px-4 py-3">
            <span className="text-green-400 font-mono text-sm flex-1 select-all">{midtransWebhookUrl}</span>
            <button
              onClick={() => handleCopy("midtrans", midtransWebhookUrl)}
              className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                copied.midtrans ? "bg-green-600 text-white" : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{copied.midtrans ? "check" : "content_copy"}</span>
              {copied.midtrans ? "Disalin!" : "Salin"}
            </button>
          </div>
        </div>
      </div>

      {/* ===== MAYAR CONFIG ===== */}
      <div className={`glass-panel rounded-2xl p-6 space-y-4 transition-all ${activeGateway !== "mayar" ? "opacity-50" : ""}`}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl">🟣</span>
          <h2 className="text-lg font-bold text-on-surface">Mayar</h2>
          {activeGateway === "mayar" && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">AKTIF</span>
          )}
        </div>

        {/* Mode Toggle */}
        <div>
          <p className="text-sm text-slate-500 mb-3">Mode transaksi:</p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => !saving && handleSave({ mayar: { mode: "sandbox" } })}
              disabled={saving || mayarMode === "sandbox"}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
                mayarMode === "sandbox"
                  ? "bg-orange-500 text-white shadow-md cursor-default"
                  : "bg-white/60 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
              }`}
            >
              🧪 Sandbox
            </button>
            <button
              onClick={() => !saving && handleSave({ mayar: { mode: "production" } })}
              disabled={saving || mayarMode === "production"}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-60 ${
                mayarMode === "production"
                  ? "bg-green-600 text-white shadow-md cursor-default"
                  : "bg-white/60 text-slate-400 hover:bg-green-50 hover:text-green-700"
              }`}
            >
              🚀 Production
            </button>
          </div>
        </div>

        {mayarMode === "production" && (
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            <span className="material-symbols-outlined text-[20px] flex-shrink-0 mt-0.5">warning</span>
            <span><strong>Perhatian!</strong> Mode Production aktif. Transaksi akan memproses <strong>uang nyata</strong>.</span>
          </div>
        )}

        {/* Webhook Info */}
        <div className="flex items-start gap-3 p-3 bg-purple-50 border border-purple-200 rounded-xl text-sm text-purple-700">
          <span className="material-symbols-outlined text-[20px] flex-shrink-0 mt-0.5">info</span>
          <span>{mayarWebhookInfo} Webhook diteruskan ke <code className="bg-purple-100 px-1 rounded text-xs">/api/payment/webhook/mayar</code></span>
        </div>
      </div>

      {/* ===== LAST SAVED ===== */}
      {lastSaved && (
        <p className="text-xs text-slate-400 text-right">
          Terakhir diubah: {lastSaved}
        </p>
      )}
    </div>
  );
}
