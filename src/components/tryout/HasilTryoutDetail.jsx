"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import {
  collection, getDocs, doc, getDoc, query, where, orderBy
} from "firebase/firestore";
import Link from "next/link";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

const MEDAL = ["🥇", "🥈", "🥉"];

// ─── Level 2: Detail Tryout (Paket List + Leaderboard) ──────────────────────
export default function HasilTryoutDetail({ tryoutId }) {
  const router = useRouter();
  const [tryout, setTryout] = useState(null);
  const [pakets, setPakets] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [paketStats, setPaketStats] = useState({});
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!tryoutId) return;
    setIsLoading(true);
    try {
      // 1. Ambil info tryout
      const tryoutSnap = await getDoc(doc(db, "tryouts", tryoutId));
      if (tryoutSnap.exists()) setTryout({ id: tryoutSnap.id, ...tryoutSnap.data() });

      // 2. Paket list
      const paketsSnap = await getDocs(collection(db, "tryouts", tryoutId, "pakets"));
      const paketList = paketsSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true }));
      setPakets(paketList);

      // 3. Ambil semua user yang punya activeTryout ini
      const usersSnap = await getDocs(collection(db, "users"));
      const result = [];

      const chunks = [];
      for (let i = 0; i < usersSnap.docs.length; i += 20)
        chunks.push(usersSnap.docs.slice(i, i + 20));

      for (const chunk of chunks) {
        await Promise.all(chunk.map(async (userDoc) => {
          const uid = userDoc.id;
          const userData = userDoc.data();

          const activeRef = doc(db, "users", uid, "activeTryouts", tryoutId);
          const activeSnap = await getDoc(activeRef);
          if (!activeSnap.exists()) return;

          const activeData = activeSnap.data();

          // Ambil semua sesi untuk tryout ini
          const sessionsSnap = await getDocs(
            query(
              collection(db, "users", uid, "tryoutSessions"),
              where("tryoutId", "==", tryoutId),
              orderBy("startedAt", "desc")
            )
          );
          const sessions = sessionsSnap.docs.map(d => ({ id: d.id, uid, ...d.data() }));

          result.push({
            uid,
            name: userData.name || userData.email || uid,
            email: userData.email || "-",
            bestScore: activeData.bestScore ?? null,
            attemptCount: activeData.attemptCount ?? 0,
            maxAttempts: activeData.maxAttempts ?? 1,
            assignedPakets: activeData.assignedPakets || [],
            activatedAt: activeData.activatedAt,
            sessions,
          });
        }));
      }

      result.sort((a, b) => (b.bestScore ?? -1) - (a.bestScore ?? -1));
      setParticipants(result);

      // 4. Hitung statistik per paket
      const stats = {};
      paketList.forEach(p => { stats[p.id] = { count: 0, totalScore: 0, scoredCount: 0 }; });

      result.forEach(p => {
        const seenPakets = new Set();
        p.sessions
          .filter(s => s.status === "finished" || s.status === "scored" || s.status === "timeout")
          .forEach(s => {
            if (!s.paketId) return;
            if (!stats[s.paketId]) stats[s.paketId] = { count: 0, totalScore: 0, scoredCount: 0 };
            if (!seenPakets.has(s.paketId)) { stats[s.paketId].count++; seenPakets.add(s.paketId); }
            if (s.totalScore !== undefined && s.totalScore !== null) {
              stats[s.paketId].totalScore += s.totalScore;
              stats[s.paketId].scoredCount++;
            }
          });
      });
      setPaketStats(stats);

    } catch (err) {
      console.error("Gagal load detail tryout:", err);
    } finally {
      setIsLoading(false);
    }
  }, [tryoutId]);

  useEffect(() => { loadData(); }, [loadData]);

  const sudahCoba = participants.filter(p => p.attemptCount > 0).length;
  const rataScore = (() => {
    const scored = participants.filter(p => p.bestScore !== null);
    if (!scored.length) return null;
    return Math.round(scored.reduce((s, p) => s + p.bestScore, 0) / scored.length);
  })();

  const tryoutName = tryout?.name || tryout?.categoryName || tryoutId;

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500 flex-wrap">
        <Link href="/admin/hasil-siswa" className="flex items-center gap-1 hover:text-primary font-semibold transition-colors">
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Hasil Siswa
        </Link>
        <span>/</span>
        <span className="font-bold text-slate-800 truncate max-w-[300px]">{tryoutName}</span>
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">{tryoutName}</h1>
          <p className="text-slate-500 text-sm mt-0.5">{participants.length} peserta terdaftar · {sudahCoba} sudah mencoba</p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">sync</span> Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <span className="material-symbols-outlined animate-spin text-5xl mb-3 text-primary">progress_activity</span>
          <p className="text-sm font-medium">Memuat data peserta dan sesi...</p>
          <p className="text-xs text-slate-400 mt-1">Proses ini mungkin memakan beberapa detik</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* ──── Kiri: Paket Soal ──── */}
          <div className="xl:col-span-2 flex flex-col gap-4">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Total Peserta", value: participants.length, bg: "bg-blue-50 border-blue-100", text: "text-blue-700" },
                { label: "Sudah Mencoba", value: sudahCoba, bg: "bg-emerald-50 border-emerald-100", text: "text-emerald-700" },
                { label: "Rata-rata Skor", value: rataScore ?? "-", bg: "bg-amber-50 border-amber-100", text: "text-amber-700" },
              ].map(s => (
                <div key={s.label} className={`border rounded-xl p-3 text-center ${s.bg}`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${s.text}`}>{s.label}</p>
                  <p className={`text-2xl font-black ${s.text}`}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Paket list */}
            <div className="glass-panel rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="font-bold text-slate-800">Daftar Paket Soal</h3>
                <p className="text-xs text-slate-500 mt-0.5">Klik paket untuk melihat hasil pengerjaan siswa</p>
              </div>
              {pakets.length === 0 ? (
                <div className="flex flex-col items-center py-12 text-slate-400">
                  <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">layers</span>
                  <p className="text-sm">Belum ada paket soal.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pakets.map(paket => {
                    const stat = paketStats[paket.id] || { count: 0, scoredCount: 0, totalScore: 0 };
                    const avg = stat.scoredCount > 0 ? Math.round(stat.totalScore / stat.scoredCount) : null;
                    const shortId = paket.id.substring(0, 6).toUpperCase();
                    return (
                      <button
                        key={paket.id}
                        onClick={() => router.push(`/admin/hasil-siswa/${tryoutId}/${paket.id}`)}
                        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50/70 transition-colors text-left group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center group-hover:bg-primary group-hover:border-primary transition-all">
                            <span className="material-symbols-outlined text-[18px] text-primary group-hover:text-white transition-colors">layers</span>
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{paket.name || paket.id}</p>
                            <span className="text-[9px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">#{shortId}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-xs font-bold text-slate-700">{stat.count} siswa</p>
                            <p className="text-[10px] text-slate-400">Avg: {avg ?? "-"}</p>
                          </div>
                          <span className="material-symbols-outlined text-[18px] text-slate-300 group-hover:text-primary transition-all">chevron_right</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ──── Kanan: Leaderboard ──── */}
          <div className="glass-panel rounded-xl overflow-hidden h-fit">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-500 text-[22px]">leaderboard</span>
              <div>
                <h3 className="font-bold text-slate-800">Peringkat Siswa</h3>
                <p className="text-xs text-slate-500">Skor terbaik per tryout</p>
              </div>
            </div>
            {participants.filter(p => p.bestScore !== null).length === 0 ? (
              <div className="flex flex-col items-center py-12 text-slate-400 px-4">
                <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">emoji_events</span>
                <p className="text-sm text-center">Belum ada siswa yang menyelesaikan tryout.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto custom-scrollbar">
                {participants
                  .filter(p => p.bestScore !== null)
                  .slice(0, 20)
                  .map((p, idx) => (
                    <div key={p.uid} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/60 transition-colors">
                      <div className="w-8 text-center shrink-0">
                        {idx < 3
                          ? <span className="text-xl">{MEDAL[idx]}</span>
                          : <span className="text-xs font-black text-slate-400">#{idx + 1}</span>}
                      </div>
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {(p.name || "?")[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-400 truncate">{p.email}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-blue-700">{p.bestScore}</p>
                        <p className="text-[9px] text-slate-400">{p.attemptCount}x coba</p>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
