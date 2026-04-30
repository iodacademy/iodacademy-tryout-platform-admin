"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, limit, onSnapshot, getDocs } from "firebase/firestore";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const REF_TYPE_CONFIG = {
  purchase:   { icon: "diamond",         color: "text-blue-600 bg-blue-50 border-blue-100",   label: "Beli Diamond"       },
  activation: { icon: "bolt",            color: "text-amber-600 bg-amber-50 border-amber-100", label: "Tukar Diamond"      },
  expiration: { icon: "timer_off",       color: "text-slate-500 bg-slate-50 border-slate-200", label: "Diamond Expired"    },
  correction: { icon: "manage_accounts", color: "text-purple-600 bg-purple-50 border-purple-100", label: "Koreksi Admin"  },
  exam:       { icon: "quiz",            color: "text-emerald-600 bg-emerald-50 border-emerald-100", label: "Mengerjakan Tryout" },
  default:    { icon: "history",         color: "text-slate-500 bg-slate-50 border-slate-200", label: "Aktivitas"          },
};

export default function UserActivityLog({ userId }) {
  const [activities, setActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tryoutMap, setTryoutMap] = useState({});

  // Load tryout name mapping
  useEffect(() => {
    const loadTryouts = async () => {
      try {
        const snap = await getDocs(collection(db, "tryouts"));
        const map = {};
        snap.docs.forEach(d => {
          map[d.id] = d.data().name || d.data().categoryName || d.id;
        });
        setTryoutMap(map);
      } catch (e) { /* ignore */ }
    };
    loadTryouts();
  }, []);

  useEffect(() => {
    if (!userId) return;

    setIsLoading(true);
    const combined = [];

    let quotaDone = false;
    let sessionsDone = false;

    const merge = () => {
      if (!quotaDone || !sessionsDone) return;
      // Sort semua aktivitas by createdAt desc
      combined.sort((a, b) => {
        const tA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
        const tB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
        return tB - tA;
      });
      setActivities([...combined]);
      setIsLoading(false);
    };

    // 1. Listen quotaTransactions
    const qTx = query(
      collection(db, "users", userId, "quotaTransactions"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsubQuota = onSnapshot(qTx, (snap) => {
      // Remove existing quota entries
      const nonQuota = combined.filter(a => a._source !== "quota");
      snap.docs.forEach(d => {
        nonQuota.push({ id: d.id, _source: "quota", ...d.data() });
      });
      combined.length = 0;
      combined.push(...nonQuota);
      quotaDone = true;
      merge();
    }, () => { quotaDone = true; merge(); });

    // 2. Listen tryoutSessions
    const qSessions = query(
      collection(db, "users", userId, "tryoutSessions"),
      orderBy("startedAt", "desc"),
      limit(30)
    );
    const unsubSessions = onSnapshot(qSessions, (snap) => {
      const nonSession = combined.filter(a => a._source !== "session");
      snap.docs.forEach(d => {
        const s = d.data();
        if (s.status === "finished" || s.status === "scored") {
          nonSession.push({
            id: d.id,
            _source: "session",
            refType: "exam",
            refId: s.tryoutId,
            note: `Skor: ${s.totalScore ?? "-"} | Paket: ${s.paketId || "-"}`,
            type: "info",
            totalScore: s.totalScore,
            tryoutId: s.tryoutId,
            createdAt: s.finishedAt || s.startedAt,
          });
        }
      });
      combined.length = 0;
      combined.push(...nonSession);
      sessionsDone = true;
      merge();
    }, () => { sessionsDone = true; merge(); });

    return () => { unsubQuota(); unsubSessions(); };
  }, [userId]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-slate-400">
        <span className="material-symbols-outlined animate-spin text-3xl mb-2 text-primary">progress_activity</span>
        <p className="text-sm">Memuat riwayat aktivitas...</p>
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-slate-400">
        <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">history</span>
        <p className="text-sm">Belum ada aktivitas tercatat.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
      {activities.map((act) => {
        const cfg = REF_TYPE_CONFIG[act.refType] || REF_TYPE_CONFIG.default;
        const isCredit = act.type === "credit";
        const isDelta = act._source === "quota";

        // Resolusi nama tryout untuk activation/exam
        const tryoutName = (act.refType === "activation" || act.refType === "exam")
          ? (tryoutMap[act.refId] || act.refId)
          : null;

        return (
          <div key={`${act._source}-${act.id}`} className={`flex items-start gap-3 p-3 rounded-xl border ${cfg.color} transition-all`}>
            {/* Icon */}
            <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-white/70 shadow-sm">
              <span className="material-symbols-outlined text-[18px]">{cfg.icon}</span>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-bold uppercase tracking-wider opacity-70">{cfg.label}</p>
                <p className="text-[10px] text-slate-400 whitespace-nowrap">{formatDate(act.createdAt)}</p>
              </div>
              <p className="text-sm font-semibold text-slate-800 mt-0.5 truncate">
                {act.note || tryoutName || "-"}
              </p>
              {tryoutName && act.note && act.note !== tryoutName && (
                <p className="text-[11px] text-slate-500 truncate">{tryoutName}</p>
              )}
              {/* Diamond delta */}
              {isDelta && (
                <div className="flex items-center gap-2 mt-1.5">
                  <span className={`text-xs font-black ${isCredit ? "text-emerald-600" : "text-red-500"}`}>
                    {isCredit ? "+" : "-"}{act.amount} 💎
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {act.balanceBefore ?? "?"} → {act.balanceAfter ?? "?"} Diamond
                  </span>
                </div>
              )}
              {/* Exam score */}
              {act._source === "session" && act.totalScore !== undefined && (
                <div className="mt-1.5">
                  <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    Skor: {act.totalScore}
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
