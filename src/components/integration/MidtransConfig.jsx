"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";

export default function MidtransConfig() {
  const [isSandbox, setIsSandbox] = useState(true);
  const [showServerKey, setShowServerKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [config, setConfig] = useState({
    sandbox: { clientKey: "SB-Mid-client-XXXXXXXXXXXX", serverKey: "SB-Mid-server-XXXXXXXXXXXX" },
    production: { clientKey: "Mid-client-XXXXXXXXXXXX", serverKey: "Mid-server-XXXXXXXXXXXX" },
  });

  const env = isSandbox ? "sandbox" : "production";
  const webhookUrl = "https://tryoutin.ioda.academy/api/midtrans/webhook";

  const handleCopy = () => {
    navigator.clipboard.writeText(webhookUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleSave = () => {
    alert(`✅ Konfigurasi Midtrans (${isSandbox ? "Sandbox" : "Production"}) berhasil disimpan (simulasi).\nIntegrasi Firebase akan ditambahkan di Fase 2.`);
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* Environment Toggle */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-on-surface">Lingkungan (Environment)</h2>
        <p className="text-sm text-slate-500">Pilih mode aktif untuk transaksi pembayaran. Pastikan kamu menggunakan Sandbox saat testing.</p>
        
        <div className="flex items-center gap-4 p-4 rounded-xl bg-white/40 border-2 border-white/60">
          <button
            onClick={() => setIsSandbox(true)}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
              isSandbox ? "bg-orange-500 text-white shadow-md" : "bg-white/60 text-slate-400 hover:bg-white"
            }`}
          >
            🧪 Sandbox (Testing)
          </button>
          <button
            onClick={() => setIsSandbox(false)}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
              !isSandbox ? "bg-green-600 text-white shadow-md" : "bg-white/60 text-slate-400 hover:bg-white"
            }`}
          >
            🚀 Production (Live)
          </button>
        </div>

        {!isSandbox && (
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            <span className="material-symbols-outlined text-[20px] flex-shrink-0 mt-0.5">warning</span>
            <span><strong>Perhatian!</strong> Mode Production aktif. Transaksi yang terjadi akan memproses uang nyata dari pengguna.</span>
          </div>
        )}
      </div>

      {/* Keys Configuration */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-on-surface">
          API Keys — {isSandbox ? "🧪 Sandbox" : "🚀 Production"}
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Client Key</label>
            <input
              type="text"
              value={config[env].clientKey}
              onChange={(e) => setConfig((prev) => ({ ...prev, [env]: { ...prev[env], clientKey: e.target.value } }))}
              className="w-full rounded-lg px-4 py-2.5 text-on-surface border-2 border-slate-300 bg-white/60 focus:bg-white focus:border-primary transition-all outline-none text-sm font-mono"
            />
            <p className="text-xs text-slate-400 mt-1">Digunakan di sisi Frontend (browser) untuk inisialisasi Midtrans Snap.</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Server Key</label>
            <div className="relative">
              <input
                type={showServerKey ? "text" : "password"}
                value={config[env].serverKey}
                onChange={(e) => setConfig((prev) => ({ ...prev, [env]: { ...prev[env], serverKey: e.target.value } }))}
                className="w-full rounded-lg px-4 py-2.5 pr-12 text-on-surface border-2 border-slate-300 bg-white/60 focus:bg-white focus:border-primary transition-all outline-none text-sm font-mono"
              />
              <button
                onClick={() => setShowServerKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <span className="material-symbols-outlined text-[20px]">{showServerKey ? "visibility_off" : "visibility"}</span>
              </button>
            </div>
            <p className="text-xs text-red-500 mt-1 font-semibold">⚠️ Jangan pernah membagikan Server Key ini kepada siapapun.</p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="primary" onClick={handleSave} className="shadow-lg shadow-primary/20">
            <span className="material-symbols-outlined mr-2 text-[18px]">save</span>
            Simpan Konfigurasi
          </Button>
        </div>
      </div>

      {/* Webhook URL */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-on-surface">URL Webhook</h2>
        <p className="text-sm text-slate-500">
          Salin URL ini dan pasang di <strong>Dashboard Midtrans → Settings → Configuration → Payment Notification URL</strong>.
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
