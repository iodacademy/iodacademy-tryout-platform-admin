"use client";

import { useState } from "react";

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
      <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl flex items-start gap-3 text-sm text-orange-700">
        <span className="material-symbols-outlined text-[20px] flex-shrink-0 mt-0.5">construction</span>
        <div>
          <strong>Developer Tools</strong> — Semua tools di halaman ini bersifat simulasi UI di Fase 1 dan akan terhubung ke Firebase Firestore pada Fase 2. Gunakan dengan hati-hati di lingkungan Production.
        </div>
      </div>

      {/* Database Testing */}
      <section>
        <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-slate-400">storage</span>
          Database Testing
        </h2>
        <div className="space-y-3">
          <ToolCard
            icon="admin_panel_settings"
            title="Initialize First Master Admin"
            description="Mendaftarkan akun Super Admin pertama ke Firebase Auth & Firestore. Harus dijalankan pertama kali."
            actionLabel="Seed Master Admin"
            actionVariant="primary"
            isLoading={loadingTool === "seed-admin"}
            onAction={seedAdmin}
          />
          <ToolCard
            icon="group_add"
            title="Seed Test Users"
            description="Mendaftarkan beberapa email peserta ke Firestore agar bisa melewati validasi login aplikasi User."
            actionLabel="Seed Users"
            actionVariant="primary"
            isLoading={loadingTool === "seed-users"}
            onAction={seedUsers}
          />
          <ToolCard
            icon="database"
            title="Seed Data Dummy"
            description="Mengisi Firestore dengan data awal (tryout, event, user dummy) untuk keperluan development dan testing."
            actionLabel="Jalankan Seed"
            actionVariant="primary"
            isLoading={loadingTool === "seed"}
            onAction={() => runTool("seed", "Seed Data Dummy")}
          />
          <ToolCard
            icon="cleaning_services"
            title="Hapus Data Testing"
            description="Menghapus semua data dummy dari Firestore. TIDAK akan menghapus data user asli."
            actionLabel="Hapus Data Test"
            actionVariant="danger"
            isLoading={loadingTool === "clean"}
            onAction={() => {
              if (confirm("Yakin ingin menghapus semua data testing? Aksi ini tidak bisa dibatalkan.")) {
                runTool("clean", "Hapus Data Testing");
              }
            }}
          />
        </div>
      </section>

      {/* Payment Testing */}
      <section>
        <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-slate-400">payment</span>
          Payment Testing
        </h2>
        <div className="space-y-3">
          <ToolCard
            icon="webhook"
            title="Simulasi Webhook Sukses (Settlement)"
            description="Mengirimkan simulasi notifikasi webhook Midtrans dengan status 'settlement' ke endpoint lokal."
            actionLabel="Kirim Simulasi"
            actionVariant="warning"
            isLoading={loadingTool === "webhook-success"}
            onAction={() => runTool("webhook-success", "Simulasi Webhook Sukses")}
          />
          <ToolCard
            icon="block"
            title="Simulasi Webhook Gagal (Deny)"
            description="Mengirimkan simulasi notifikasi webhook Midtrans dengan status 'deny' ke endpoint lokal."
            actionLabel="Kirim Simulasi"
            actionVariant="danger"
            isLoading={loadingTool === "webhook-fail"}
            onAction={() => runTool("webhook-fail", "Simulasi Webhook Gagal")}
          />
        </div>
      </section>

      {/* Placeholder Section */}
      <section>
        <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-slate-400">more_horiz</span>
          Tools Lainnya
        </h2>
        <div className="glass-panel rounded-xl p-8 flex flex-col items-center justify-center text-center border-2 border-dashed border-white/60">
          <span className="material-symbols-outlined text-5xl text-slate-300 mb-3">add_circle</span>
          <h3 className="font-bold text-slate-400">Tools Tambahan</h3>
          <p className="text-sm text-slate-400">Area ini akan digunakan untuk tools maintenance dan utilities tambahan di masa mendatang.</p>
        </div>
      </section>
    </div>
  );
}
