"use client";

import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/firebase";
import {
  collection, getDocs, doc, getDoc, query,
  where, orderBy
} from "firebase/firestore";
import Link from "next/link";

// ────────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────────
const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
};

const formatDuration = (seconds) => {
  if (!seconds && seconds !== 0) return "-";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
};

const STATUS_CFG = {
  finished: { label: "Selesai",      bg: "bg-emerald-50",  text: "text-emerald-700", border: "border-emerald-100", icon: "check_circle" },
  scored:   { label: "Dinilai",      bg: "bg-blue-50",     text: "text-blue-700",    border: "border-blue-100",    icon: "grade"        },
  timeout:  { label: "Waktu Habis",  bg: "bg-amber-50",    text: "text-amber-700",   border: "border-amber-100",   icon: "timer_off"    },
  in_progress:{ label: "Berlangsung",bg: "bg-orange-50",   text: "text-orange-700",  border: "border-orange-100",  icon: "pending"      },
  default:  { label: "Tidak Diketahui", bg: "bg-slate-50", text: "text-slate-500",   border: "border-slate-200",   icon: "help"         },
};

// ────────────────────────────────────────────────────────────────────────────
// Sub-komponen: Baris detail sesi seorang peserta (dapat di-expand)
// ────────────────────────────────────────────────────────────────────────────
function ParticipantRow({ participant, paketMap }) {
  const [expanded, setExpanded] = useState(false);
  const p = participant;
  const cfg = STATUS_CFG[p.latestStatus] || STATUS_CFG.default;

  return (
    <>
      {/* Baris Utama */}
      <tr
        className="hover:bg-slate-50/60 transition-colors cursor-pointer"
        onClick={() => setExpanded((v) => !v)}
      >
        {/* Peserta */}
        <td className="px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
              {(p.name || "?")[0].toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-slate-800 text-sm">{p.name}</p>
              <p className="text-[10px] text-slate-400">{p.email}</p>
            </div>
          </div>
        </td>

        {/* Paket yang dimiliki */}
        <td className="px-4 py-3 text-center">
          <span className="text-sm font-bold text-slate-700">{p.assignedPakets?.length ?? 0}</span>
          <span className="text-[10px] text-slate-400 ml-1">paket</span>
        </td>

        {/* Total percobaan */}
        <td className="px-4 py-3 text-center">
          <span className={`font-black text-sm ${p.totalSessions > 0 ? "text-blue-700" : "text-slate-300"}`}>
            {p.totalSessions}
          </span>
          <span className="text-[10px] text-slate-400 ml-1">
            / {p.maxAttempts * (p.assignedPakets?.length || 1)} maks
          </span>
        </td>

        {/* Skor Terbaik */}
        <td className="px-4 py-3 text-center">
          {p.bestScore !== null ? (
            <span className="text-sm font-black text-white bg-blue-700 px-2.5 py-1 rounded-full shadow-sm shadow-blue-700/20">
              {p.bestScore}
            </span>
          ) : (
            <span className="text-slate-300 text-xs font-medium">Belum ada</span>
          )}
        </td>

        {/* Status percobaan terbaru */}
        <td className="px-4 py-3 text-center">
          {p.totalSessions > 0 ? (
            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
              <span className="material-symbols-outlined text-[12px]">{cfg.icon}</span>
              {cfg.label}
            </span>
          ) : (
            <span className="text-slate-300 text-xs">Belum coba</span>
          )}
        </td>

        {/* Tanggal Aktivasi */}
        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
          {formatDate(p.activatedAt)}
        </td>

        {/* Expand toggle */}
        <td className="px-4 py-3 text-right">
          <div className="flex items-center justify-end gap-2">
            <Link
              href={`/admin/users/${p.uid}`}
              onClick={(e) => e.stopPropagation()}
              className="text-primary text-[10px] font-bold flex items-center gap-0.5 hover:underline"
            >
              <span className="material-symbols-outlined text-[12px]">person</span>
              Profil
            </Link>
            <span className={`material-symbols-outlined text-[18px] text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`}>
              expand_more
            </span>
          </div>
        </td>
      </tr>

      {/* Baris Expanded: Detail semua sesi */}
      {expanded && (
        <tr>
          <td colSpan={7} className="px-4 pb-4 bg-slate-50/60">
            <div className="border border-slate-200 rounded-xl overflow-hidden mt-1">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider">Percobaan ke-</th>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider">Paket (ID Singkat)</th>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider text-center">Skor</th>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider text-center">Durasi</th>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider text-center">Status</th>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider">Waktu Mulai</th>
                    <th className="px-4 py-2 font-bold uppercase tracking-wider">Waktu Selesai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {p.sessions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                        Belum ada sesi pengerjaan tercatat.
                      </td>
                    </tr>
                  ) : (
                    p.sessions.map((s, idx) => {
                      const sCfg = STATUS_CFG[s.status] || STATUS_CFG.default;
                      const paketName = paketMap[s.paketId] || s.paketId;
                      const shortPaketId = s.paketId ? s.paketId.substring(0, 6).toUpperCase() : "-";
                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2 font-bold text-slate-700">#{s.attemptNumber || (idx + 1)}</td>
                          <td className="px-4 py-2">
                            <p className="font-medium text-slate-700 truncate max-w-[150px]">{paketName}</p>
                            <span className="font-mono text-[9px] text-slate-400 bg-slate-100 px-1.5 rounded">#{shortPaketId}</span>
                          </td>
                          <td className="px-4 py-2 text-center">
                            {s.totalScore !== undefined && s.totalScore !== null ? (
                              <span className="font-black text-blue-700">{s.totalScore}</span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-center text-slate-600">{formatDuration(s.timeUsedSeconds)}</td>
                          <td className="px-4 py-2 text-center">
                            <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full border ${sCfg.bg} ${sCfg.text} ${sCfg.border}`}>
                              {sCfg.label}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatDate(s.startedAt)}</td>
                          <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatDate(s.finishedAt)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Komponen utama
// ────────────────────────────────────────────────────────────────────────────
export default function TryoutResultsAdmin({ tryoutId }) {
  const [participants, setParticipants] = useState([]);
  const [paketMap, setPaketMap] = useState({});     // paketId → paket.name
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("activatedAt"); // activatedAt | bestScore | totalSessions
  const [sortDir, setSortDir] = useState("desc");

  const loadData = useCallback(async () => {
    if (!tryoutId) return;
    setIsLoading(true);
    try {
      // 1. Load paket names (untuk label ID singkat)
      const paketsSnap = await getDocs(collection(db, "tryouts", tryoutId, "pakets"));
      const pMap = {};
      paketsSnap.docs.forEach(d => {
        pMap[d.id] = d.data().name || d.id;
      });
      setPaketMap(pMap);

      // 2. Load semua user
      const usersSnap = await getDocs(collection(db, "users"));
      const results = [];

      const chunkSize = 20;
      const userDocs = usersSnap.docs;

      for (let i = 0; i < userDocs.length; i += chunkSize) {
        const chunk = userDocs.slice(i, i + chunkSize);
        const chunkResults = await Promise.all(
          chunk.map(async (userDoc) => {
            const uid = userDoc.id;
            const userData = userDoc.data();

            // Cek aktivasi tryout ini
            const activeRef = doc(db, "users", uid, "activeTryouts", tryoutId);
            const activeSnap = await getDoc(activeRef);
            if (!activeSnap.exists()) return null;

            const activeData = activeSnap.data();

            // Ambil semua sesi tryout ini, urut terbaru
            const sessionsQuery = query(
              collection(db, "users", uid, "tryoutSessions"),
              where("tryoutId", "==", tryoutId),
              orderBy("startedAt", "desc")
            );
            const sessionsSnap = await getDocs(sessionsQuery);
            const sessions = sessionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const finishedSessions = sessions.filter(s =>
              s.status === "finished" || s.status === "scored" || s.status === "timeout"
            );

            // Cari skor terbaik dari semua sesi
            const bestScore = finishedSessions.reduce((best, s) => {
              if (s.totalScore !== undefined && s.totalScore !== null) {
                return best === null ? s.totalScore : Math.max(best, s.totalScore);
              }
              return best;
            }, activeData.bestScore ?? null);

            const latestSession = sessions[0];

            return {
              uid,
              name: userData.name || userData.email || uid,
              email: userData.email || "-",
              activatedAt: activeData.activatedAt,
              assignedPakets: activeData.assignedPakets || [],
              maxAttempts: activeData.maxAttempts ?? 1,
              totalSessions: finishedSessions.length,
              bestScore,
              latestStatus: latestSession?.status ?? null,
              sessions,  // semua sesi (untuk expand)
            };
          })
        );
        results.push(...chunkResults.filter(Boolean));
      }

      setParticipants(results);
    } catch (err) {
      console.error("Gagal memuat hasil:", err);
    } finally {
      setIsLoading(false);
    }
  }, [tryoutId]);

  useEffect(() => { loadData(); }, [loadData]);

  // Filter & Sort
  const filtered = participants
    .filter(p => {
      const s = search.toLowerCase();
      return p.name?.toLowerCase().includes(s) || p.email?.toLowerCase().includes(s);
    })
    .sort((a, b) => {
      const dir = sortDir === "desc" ? -1 : 1;
      if (sortBy === "bestScore") {
        return ((a.bestScore ?? -1) - (b.bestScore ?? -1)) * dir;
      }
      if (sortBy === "totalSessions") {
        return (a.totalSessions - b.totalSessions) * dir;
      }
      // Default: activatedAt
      const tA = a.activatedAt?.toDate ? a.activatedAt.toDate() : new Date(0);
      const tB = b.activatedAt?.toDate ? b.activatedAt.toDate() : new Date(0);
      return (tA - tB) * dir;
    });

  const toggleSort = (field) => {
    if (sortBy === field) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortBy(field); setSortDir("desc"); }
  };

  const SortIcon = ({ field }) => (
    <span className={`material-symbols-outlined text-[14px] ml-0.5 ${sortBy === field ? "text-primary" : "text-slate-300"}`}>
      {sortBy === field ? (sortDir === "desc" ? "arrow_downward" : "arrow_upward") : "unfold_more"}
    </span>
  );

  // Statistik ringkasan
  const sudahCoba = participants.filter(p => p.totalSessions > 0).length;
  const rataScore = participants.filter(p => p.bestScore !== null).length > 0
    ? Math.round(participants.filter(p => p.bestScore !== null).reduce((s, p) => s + p.bestScore, 0) / participants.filter(p => p.bestScore !== null).length)
    : null;
  const tertinggi = participants.reduce((best, p) => (p.bestScore !== null && p.bestScore > best) ? p.bestScore : best, 0);

  return (
    <div className="space-y-5">
      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mb-1">Total Peserta</p>
          <p className="text-2xl font-black text-blue-700">{participants.length}</p>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-1">Sudah Mencoba</p>
          <p className="text-2xl font-black text-emerald-700">{sudahCoba}</p>
        </div>
        <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mb-1">Rata-rata Skor</p>
          <p className="text-2xl font-black text-amber-700">{rataScore ?? "-"}</p>
        </div>
        <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-purple-500 uppercase tracking-widest mb-1">Skor Tertinggi</p>
          <p className="text-2xl font-black text-purple-700">{tertinggi || "-"}</p>
        </div>
      </div>

      {/* ── Toolbar ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
          <input
            type="text"
            placeholder="Cari nama atau email peserta..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full glass-input rounded-lg py-2 pl-9 pr-4 text-sm text-on-surface outline-none"
          />
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">sync</span>
          Refresh
        </button>
      </div>

      {/* ── Table ── */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <span className="material-symbols-outlined animate-spin text-5xl mb-3 text-primary">progress_activity</span>
          <p className="text-sm font-medium">Memuat hasil semua peserta...</p>
          <p className="text-xs text-slate-400 mt-1">Proses ini mungkin memakan beberapa detik</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <span className="material-symbols-outlined text-5xl mb-3 text-slate-300">group_off</span>
          <p className="text-sm">{participants.length === 0 ? "Belum ada peserta yang mengaktifkan tryout ini." : "Tidak ditemukan peserta yang cocok."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Peserta</th>
                <th className="px-4 py-3 text-center">Paket Dimiliki</th>
                <th
                  className="px-4 py-3 text-center cursor-pointer select-none hover:text-primary transition-colors"
                  onClick={() => toggleSort("totalSessions")}
                >
                  <span className="inline-flex items-center gap-0.5">
                    Jml Percobaan <SortIcon field="totalSessions" />
                  </span>
                </th>
                <th
                  className="px-4 py-3 text-center cursor-pointer select-none hover:text-primary transition-colors"
                  onClick={() => toggleSort("bestScore")}
                >
                  <span className="inline-flex items-center gap-0.5">
                    Skor Terbaik <SortIcon field="bestScore" />
                  </span>
                </th>
                <th className="px-4 py-3 text-center">Status Terbaru</th>
                <th
                  className="px-4 py-3 cursor-pointer select-none hover:text-primary transition-colors"
                  onClick={() => toggleSort("activatedAt")}
                >
                  <span className="inline-flex items-center gap-0.5">
                    Tgl Aktivasi <SortIcon field="activatedAt" />
                  </span>
                </th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(p => (
                <ParticipantRow key={p.uid} participant={p} paketMap={paketMap} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-400 text-right">
        Klik baris peserta untuk melihat detail setiap percobaan
      </p>
    </div>
  );
}
