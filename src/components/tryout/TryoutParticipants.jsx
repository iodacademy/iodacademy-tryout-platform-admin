"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import Link from "next/link";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

const formatRupiah = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);

export default function TryoutParticipants({ tryoutId }) {
  const [participants, setParticipants] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!tryoutId) return;

    const fetchParticipants = async () => {
      setIsLoading(true);
      try {
        // 1. Ambil semua users
        const usersSnap = await getDocs(collection(db, "users"));

        const results = [];

        // 2. Untuk setiap user, cek apakah punya activeTryout ini
        // Batch dengan Promise.all, tapi limit concurrency agar tidak overload
        const chunkSize = 20;
        const userDocs = usersSnap.docs;

        for (let i = 0; i < userDocs.length; i += chunkSize) {
          const chunk = userDocs.slice(i, i + chunkSize);
          const chunkResults = await Promise.all(
            chunk.map(async (userDoc) => {
              const uid = userDoc.id;
              const userData = userDoc.data();

              const activeRef = doc(db, "users", uid, "activeTryouts", tryoutId);
              const activeSnap = await getDoc(activeRef);

              if (!activeSnap.exists()) return null;

              const activeData = activeSnap.data();

              // Hitung total diamond yang ditukar untuk tryout ini
              const diamondUsed = activeData.quotaUsed || activeData.assignedPakets?.length || 1;

              return {
                uid,
                name: userData.name || userData.email || uid,
                email: userData.email || "-",
                activatedAt: activeData.activatedAt,
                assignedPakets: activeData.assignedPakets || [],
                diamondUsed,
                bestScore: activeData.bestScore ?? null,
                attemptCount: activeData.attemptCount ?? 0,
                maxAttempts: activeData.maxAttempts ?? 1,
              };
            })
          );
          results.push(...chunkResults.filter(Boolean));
        }

        // Sort by activatedAt desc
        results.sort((a, b) => {
          const tA = a.activatedAt?.toDate ? a.activatedAt.toDate() : new Date(0);
          const tB = b.activatedAt?.toDate ? b.activatedAt.toDate() : new Date(0);
          return tB - tA;
        });

        setParticipants(results);
      } catch (err) {
        console.error("Gagal memuat peserta:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchParticipants();
  }, [tryoutId]);

  const filtered = participants.filter((p) => {
    const s = search.toLowerCase();
    return p.name?.toLowerCase().includes(s) || p.email?.toLowerCase().includes(s);
  });

  const totalDiamond = participants.reduce((sum, p) => sum + (p.diamondUsed || 0), 0);

  return (
    <div className="space-y-4">
      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mb-1">Total Peserta</p>
          <p className="text-2xl font-black text-blue-700">{participants.length}</p>
        </div>
        <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mb-1">Total Diamond Ditukar</p>
          <p className="text-2xl font-black text-amber-600">{totalDiamond} 💎</p>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-1">Sudah Mengerjakan</p>
          <p className="text-2xl font-black text-emerald-700">
            {participants.filter(p => p.attemptCount > 0).length}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
        <input
          type="text"
          placeholder="Cari nama atau email peserta..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full glass-input rounded-lg py-2 pl-9 pr-4 text-sm text-on-surface outline-none"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
          <span className="material-symbols-outlined animate-spin text-4xl mb-2 text-primary">progress_activity</span>
          <p className="text-sm">Memuat data peserta... (memeriksa seluruh user)</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
          <span className="material-symbols-outlined text-5xl mb-2 text-slate-300">group_off</span>
          <p className="text-sm">{participants.length === 0 ? "Belum ada peserta yang menukar Diamond untuk tryout ini." : "Tidak ditemukan peserta yang cocok."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Peserta</th>
                <th className="px-4 py-3 text-center">Diamond Ditukar</th>
                <th className="px-4 py-3 text-center">Paket Dimiliki</th>
                <th className="px-4 py-3 text-center">Percobaan</th>
                <th className="px-4 py-3 text-center">Skor Terbaik</th>
                <th className="px-4 py-3">Tgl Aktivasi</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.uid} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-on-surface">{p.name}</p>
                    <p className="text-[11px] text-slate-400">{p.email}</p>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-100 text-amber-700 font-black text-sm">
                      {p.diamondUsed} 💎
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-sm font-bold text-slate-700">{p.assignedPakets.length}</span>
                    <span className="text-[10px] text-slate-400 ml-1">Tryout</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-sm font-bold ${p.attemptCount > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                      {p.attemptCount}/{p.maxAttempts}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {p.bestScore !== null ? (
                      <span className="text-sm font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                        {p.bestScore}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-xs">Belum</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                    {formatDate(p.activatedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/users/${p.uid}`}
                      className="text-primary hover:text-primary-hover font-bold text-xs flex items-center gap-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                      Detail
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
