"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, getDocs } from "firebase/firestore";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

// ─── Level 1: Daftar semua Tryout ───────────────────────────────────────────
export default function HasilSiswaView() {
  const router = useRouter();
  const [tryouts, setTryouts] = useState([]);
  const [participantCounts, setParticipantCounts] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        // 1. Ambil semua tryout
        const tryoutsSnap = await getDocs(collection(db, "tryouts"));
        const list = tryoutsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setTryouts(list);

        // 2. Ambil semua user, lalu hitung peserta per tryout
        const usersSnap = await getDocs(collection(db, "users"));
        const counts = {};

        // Batch per 20 user
        const chunks = [];
        for (let i = 0; i < usersSnap.docs.length; i += 20)
          chunks.push(usersSnap.docs.slice(i, i + 20));

        for (const chunk of chunks) {
          await Promise.all(chunk.map(async (userDoc) => {
            const uid = userDoc.id;
            const activeSnap = await getDocs(collection(db, "users", uid, "activeTryouts"));
            activeSnap.docs.forEach(d => {
              counts[d.id] = (counts[d.id] || 0) + 1;
            });
          }));
        }

        setParticipantCounts(counts);
      } catch (err) {
        console.error("Gagal memuat tryout:", err);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const filtered = tryouts.filter(t =>
    (t.name || t.categoryName || "").toLowerCase().includes(search.toLowerCase())
  );

  // ── View: Daftar Tryout ──
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-on-surface font-display">Hasil Siswa</h1>
        <p className="text-slate-500 mt-1 text-sm">Pilih tryout untuk melihat hasil pengerjaan per paket soal.</p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
        <input
          type="text"
          placeholder="Cari nama tryout..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full glass-input rounded-xl py-2.5 pl-9 pr-4 text-sm text-on-surface outline-none"
        />
      </div>

      {/* Grid Tryout */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <span className="material-symbols-outlined animate-spin text-5xl mb-3 text-primary">progress_activity</span>
          <p className="text-sm font-medium">Memuat data tryout dan peserta...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <span className="material-symbols-outlined text-5xl mb-3 text-slate-300">quiz</span>
          <p className="text-sm">Tidak ada tryout ditemukan.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(tryout => {
            const count = participantCounts[tryout.id] || 0;
            return (
              <button
                key={tryout.id}
                onClick={() => router.push(`/admin/hasil-siswa/${tryout.id}`)}
                className="group text-left bg-white border-2 border-slate-200 rounded-2xl p-5 hover:border-primary hover:shadow-lg hover:shadow-primary/10 hover:-translate-y-1 transition-all duration-200"
              >
                {/* Icon + Badge */}
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/10 to-blue-100 flex items-center justify-center group-hover:from-primary group-hover:to-primary/80 transition-all">
                    <span className="material-symbols-outlined text-[26px] text-primary group-hover:text-white transition-colors">quiz</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${count > 0 ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-50 text-slate-400 border-slate-200"}`}>
                    {count} Peserta
                  </span>
                </div>

                {/* Name */}
                <p className="font-extrabold text-slate-800 text-sm group-hover:text-primary transition-colors leading-snug">
                  {tryout.name || tryout.categoryName || tryout.id}
                </p>
                {tryout.categoryName && tryout.name !== tryout.categoryName && (
                  <p className="text-[11px] text-slate-400 mt-0.5">{tryout.categoryName}</p>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                  <span className="text-[10px] text-slate-400">
                    Dibuat: {formatDate(tryout.createdAt)}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                    Lihat Hasil
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
