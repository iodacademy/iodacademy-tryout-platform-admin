"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import {
  collection, getDocs, doc, getDoc, query, where, orderBy
} from "firebase/firestore";
import Link from "next/link";

// ─── Helpers ─────────────────────────────────────────────────────────────────
const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const formatDuration = (seconds) => {
  if (!seconds && seconds !== 0) return "-";
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

const STATUS_CFG = {
  finished:    { label: "Selesai",      cls: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: "check_circle" },
  scored:      { label: "Dinilai",      cls: "bg-blue-50 text-blue-700 border-blue-100",          icon: "grade"        },
  timeout:     { label: "Waktu Habis",  cls: "bg-amber-50 text-amber-700 border-amber-100",       icon: "timer_off"    },
  in_progress: { label: "Berlangsung",  cls: "bg-orange-50 text-orange-700 border-orange-100",    icon: "pending"      },
};
const getCfg = (s) => STATUS_CFG[s] || { label: s || "-", cls: "bg-slate-50 text-slate-500 border-slate-200", icon: "help" };

// ─── Modal Riwayat Sesi ───────────────────────────────────────────────────────
function SessionHistoryModal({ student, paketId, onClose }) {
  const sessions = [...student.paketSessions]
    .sort((a, b) => {
      const tA = a.startedAt?.toDate ? a.startedAt.toDate() : new Date(a.startedAt || 0);
      const tB = b.startedAt?.toDate ? b.startedAt.toDate() : new Date(b.startedAt || 0);
      return tA - tB;
    });

  return (
    <div
      className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Riwayat Pengerjaan</p>
            <h3 className="font-bold text-slate-900 text-lg leading-tight">{student.name}</h3>
            <p className="text-xs text-slate-500">{student.email}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Body Modal */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-3">
          {sessions.length === 0 ? (
            <p className="text-center text-slate-400 py-8 text-sm">Tidak ada sesi untuk paket ini.</p>
          ) : sessions.map((s, idx) => {
            const cfg = getCfg(s.status);
            return (
              <div key={s.id} className="flex gap-4">
                {/* Timeline dot */}
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-8 h-8 rounded-full bg-blue-700 text-white flex items-center justify-center font-black text-sm">
                    #{idx + 1}
                  </div>
                  {idx < sessions.length - 1 && <div className="w-0.5 bg-slate-200 flex-1 my-1 min-h-[12px]" />}
                </div>
                {/* Card */}
                <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-4 mb-1">
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.cls}`}>
                      <span className="material-symbols-outlined text-[11px]">{cfg.icon}</span>
                      {cfg.label}
                    </span>
                    <span className="font-black text-blue-700 text-xl">
                      {s.totalScore !== undefined && s.totalScore !== null ? s.totalScore : "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                    <div><span className="text-slate-400">Mulai:</span> {formatDate(s.startedAt)}</div>
                    <div><span className="text-slate-400">Selesai:</span> {formatDate(s.finishedAt)}</div>
                    <div><span className="text-slate-400">Durasi:</span> {formatDuration(s.timeUsedSeconds)}</div>
                    {s.attemptNumber && <div><span className="text-slate-400">Percobaan:</span> ke-{s.attemptNumber}</div>}
                  </div>
                  {/* Skor subtes */}
                  {s.subtestScores && Object.keys(s.subtestScores).length > 0 && (
                    <div className="mt-3 pt-2 border-t border-slate-200">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Skor per Subtes</p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(s.subtestScores).map(([k, v]) => (
                          <span key={k} className="text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full">
                            {k}: {v}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Level 3: Detail Paket — standalone dengan fetch sendiri ──────────────────
export default function HasilPaketDetail({ tryoutId, paketId }) {
  const router = useRouter();
  const [tryout, setTryout] = useState(null);
  const [paket, setPaket] = useState(null);
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalStudent, setModalStudent] = useState(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("bestScore");
  const [sortDir, setSortDir] = useState("desc");

  const loadData = useCallback(async () => {
    if (!tryoutId || !paketId) return;
    setIsLoading(true);
    try {
      // 1. Info tryout & paket
      const [tryoutSnap, paketSnap] = await Promise.all([
        getDoc(doc(db, "tryouts", tryoutId)),
        getDoc(doc(db, "tryouts", tryoutId, "pakets", paketId)),
      ]);
      if (tryoutSnap.exists()) setTryout({ id: tryoutSnap.id, ...tryoutSnap.data() });
      if (paketSnap.exists()) setPaket({ id: paketSnap.id, ...paketSnap.data() });

      // 2. Ambil semua user
      const usersSnap = await getDocs(collection(db, "users"));
      const result = [];

      const chunks = [];
      for (let i = 0; i < usersSnap.docs.length; i += 20)
        chunks.push(usersSnap.docs.slice(i, i + 20));

      for (const chunk of chunks) {
        await Promise.all(chunk.map(async (userDoc) => {
          const uid = userDoc.id;
          const userData = userDoc.data();

          // Cek apakah user punya akses tryout ini
          const activeRef = doc(db, "users", uid, "activeTryouts", tryoutId);
          const activeSnap = await getDoc(activeRef);
          if (!activeSnap.exists()) return;

          // Ambil sesi khusus paket ini saja
          const sessionsSnap = await getDocs(
            query(
              collection(db, "users", uid, "tryoutSessions"),
              where("tryoutId", "==", tryoutId),
              where("paketId", "==", paketId),
              orderBy("startedAt", "desc")
            )
          );

          const paketSessions = sessionsSnap.docs.map(d => ({ id: d.id, uid, ...d.data() }));
          // Hanya tampilkan siswa yang memang punya sesi di paket ini
          if (paketSessions.length === 0) return;

          const finishedSessions = paketSessions.filter(s =>
            s.status === "finished" || s.status === "scored" || s.status === "timeout"
          );

          const bestScore = finishedSessions.reduce((best, s) => {
            if (s.totalScore !== undefined && s.totalScore !== null)
              return best === null ? s.totalScore : Math.max(best, s.totalScore);
            return best;
          }, null);

          const lastSession = paketSessions[0]; // sudah sorted desc

          result.push({
            uid,
            name: userData.name || userData.email || uid,
            email: userData.email || "-",
            paketSessions,
            finishedCount: finishedSessions.length,
            bestScore,
            lastStatus: lastSession?.status ?? null,
            lastAttemptAt: lastSession?.startedAt ?? null,
          });
        }));
      }

      setStudents(result);
    } catch (err) {
      console.error("Gagal load detail paket:", err);
    } finally {
      setIsLoading(false);
    }
  }, [tryoutId, paketId]);

  useEffect(() => { loadData(); }, [loadData]);

  // Filter + Sort
  const filtered = useMemo(() => {
    return [...students]
      .filter(p => {
        const s = search.toLowerCase();
        return p.name?.toLowerCase().includes(s) || p.email?.toLowerCase().includes(s);
      })
      .sort((a, b) => {
        const dir = sortDir === "desc" ? -1 : 1;
        if (sortBy === "name") return a.name.localeCompare(b.name) * dir;
        if (sortBy === "attempts") return (a.finishedCount - b.finishedCount) * dir;
        if (sortBy === "lastAttempt") {
          const tA = a.lastAttemptAt?.toDate ? a.lastAttemptAt.toDate() : new Date(0);
          const tB = b.lastAttemptAt?.toDate ? b.lastAttemptAt.toDate() : new Date(0);
          return (tA - tB) * dir;
        }
        return ((a.bestScore ?? -1) - (b.bestScore ?? -1)) * dir;
      });
  }, [students, search, sortBy, sortDir]);

  const toggleSort = (field) => {
    if (sortBy === field) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortBy(field); setSortDir("desc"); }
  };

  const SortIcon = ({ field }) => (
    <span className={`material-symbols-outlined text-[13px] ml-0.5 ${sortBy === field ? "text-primary" : "text-slate-300"}`}>
      {sortBy === field ? (sortDir === "desc" ? "arrow_downward" : "arrow_upward") : "unfold_more"}
    </span>
  );

  const sudahCoba = students.filter(p => p.finishedCount > 0).length;
  const avgScore = (() => {
    const s = students.filter(p => p.bestScore !== null);
    if (!s.length) return null;
    return Math.round(s.reduce((acc, p) => acc + p.bestScore, 0) / s.length);
  })();

  const tryoutName = tryout?.name || tryout?.categoryName || tryoutId;
  const paketName = paket?.name || paketId;
  const shortId = paketId.substring(0, 6).toUpperCase();

  return (
    <>
      {/* Modal Riwayat */}
      {modalStudent && (
        <SessionHistoryModal
          student={modalStudent}
          paketId={paketId}
          onClose={() => setModalStudent(null)}
        />
      )}

      <div className="flex flex-col gap-5">
        {/* Breadcrumb dengan URL links */}
        <div className="flex items-center gap-2 text-sm text-slate-500 flex-wrap">
          <Link href="/admin/hasil-siswa" className="flex items-center gap-1 hover:text-primary font-semibold transition-colors">
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Hasil Siswa
          </Link>
          <span>/</span>
          <Link href={`/admin/hasil-siswa/${tryoutId}`} className="hover:text-primary font-semibold transition-colors truncate max-w-[150px]">
            {tryoutName}
          </Link>
          <span>/</span>
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            {paketName}
            <span className="text-[9px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">#{shortId}</span>
          </span>
        </div>

        {/* Title + Refresh */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-on-surface">{paketName}</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {tryoutName} · {students.length} siswa mengerjakan paket ini
            </p>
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
            <p className="text-sm font-medium">Memuat data siswa untuk paket ini...</p>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Total Pengerjaan", value: students.length, bg: "bg-blue-50 border-blue-100", text: "text-blue-700" },
                { label: "Selesai", value: sudahCoba, bg: "bg-emerald-50 border-emerald-100", text: "text-emerald-700" },
                { label: "Rata-rata Skor", value: avgScore ?? "-", bg: "bg-amber-50 border-amber-100", text: "text-amber-700" },
              ].map(s => (
                <div key={s.label} className={`border rounded-xl p-3 text-center ${s.bg}`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${s.text}`}>{s.label}</p>
                  <p className={`text-2xl font-black ${s.text}`}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Toolbar */}
            <div className="flex gap-3 flex-wrap items-center">
              <div className="relative flex-1 max-w-sm">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
                <input
                  type="text"
                  placeholder="Cari nama atau email..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full glass-input rounded-xl py-2 pl-9 pr-4 text-sm text-on-surface outline-none"
                />
              </div>
              <p className="text-xs text-slate-400">
                Klik <strong>Riwayat</strong> jika siswa mengerjakan lebih dari 1 kali
              </p>
            </div>

            {/* Tabel */}
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <span className="material-symbols-outlined text-5xl mb-3 text-slate-300">group_off</span>
                <p className="text-sm">
                  {students.length === 0
                    ? "Belum ada siswa yang mengerjakan paket ini."
                    : "Tidak ada siswa yang cocok dengan pencarian."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 cursor-pointer hover:text-primary select-none" onClick={() => toggleSort("name")}>
                        <span className="inline-flex items-center gap-0.5">Siswa <SortIcon field="name" /></span>
                      </th>
                      <th className="px-4 py-3 text-center cursor-pointer hover:text-primary select-none" onClick={() => toggleSort("attempts")}>
                        <span className="inline-flex items-center gap-0.5">Percobaan <SortIcon field="attempts" /></span>
                      </th>
                      <th className="px-4 py-3 text-center cursor-pointer hover:text-primary select-none" onClick={() => toggleSort("bestScore")}>
                        <span className="inline-flex items-center gap-0.5">Skor Terbaik <SortIcon field="bestScore" /></span>
                      </th>
                      <th className="px-4 py-3 text-center">Status Terakhir</th>
                      <th className="px-4 py-3 cursor-pointer hover:text-primary select-none" onClick={() => toggleSort("lastAttempt")}>
                        <span className="inline-flex items-center gap-0.5">Terakhir Coba <SortIcon field="lastAttempt" /></span>
                      </th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map(p => {
                      const cfg = getCfg(p.lastStatus);
                      const hasMultiple = p.finishedCount > 1;
                      return (
                        <tr key={p.uid} className="hover:bg-slate-50/50 transition-colors">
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
                          <td className="px-4 py-3 text-center">
                            <span className={`font-black text-sm ${p.finishedCount > 0 ? "text-blue-700" : "text-slate-300"}`}>
                              {p.finishedCount}x
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {p.bestScore !== null ? (
                              <span className="font-black text-sm text-white bg-blue-700 px-2.5 py-1 rounded-full shadow-sm">
                                {p.bestScore}
                              </span>
                            ) : (
                              <span className="text-slate-300 text-xs">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {p.lastStatus ? (
                              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full border ${cfg.cls}`}>
                                <span className="material-symbols-outlined text-[11px]">{cfg.icon}</span>
                                {cfg.label}
                              </span>
                            ) : (
                              <span className="text-slate-300 text-xs">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {formatDate(p.lastAttemptAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {hasMultiple ? (
                              <button
                                onClick={() => setModalStudent(p)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-bold hover:bg-blue-700 hover:text-white transition-all"
                              >
                                <span className="material-symbols-outlined text-[14px]">history</span>
                                Riwayat ({p.finishedCount}x)
                              </button>
                            ) : p.finishedCount === 1 ? (
                              <span className="text-[10px] text-slate-400">1x pengerjaan</span>
                            ) : (
                              <span className="text-[10px] text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-slate-400">
              Menampilkan {filtered.length} dari {students.length} siswa · URL dapat disimpan/dibagikan
            </p>
          </>
        )}
      </div>
    </>
  );
}
