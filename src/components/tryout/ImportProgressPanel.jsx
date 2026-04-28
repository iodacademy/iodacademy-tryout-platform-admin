"use client";

import { useImportProgress } from "./ImportProgressContext";
import { useEffect, useState, useRef } from "react";

function formatElapsedTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min > 0) return `${min}m ${sec}s`;
  return `${sec}s`;
}

function JobCard({ job, onRemove }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (job.status !== "running") return;
    const interval = setInterval(() => {
      setElapsed(Date.now() - job.createdAt);
    }, 1000);
    return () => clearInterval(interval);
  }, [job.status, job.createdAt]);

  const progressPercent = job.total > 0 ? Math.round((job.progress / job.total) * 100) : 0;

  const statusConfig = {
    running: {
      icon: null,
      textColor: "text-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-200",
    },
    success: {
      icon: "check_circle",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-200",
    },
    error: {
      icon: "error",
      textColor: "text-red-600",
      bgColor: "bg-red-50",
      borderColor: "border-red-200",
    },
  };

  const config = statusConfig[job.status];

  return (
    <div
      className={`rounded-xl border ${config.borderColor} ${config.bgColor} p-3.5 transition-all duration-300 animate-in slide-in-from-bottom-2`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {job.status === "running" ? (
            <div className="relative w-5 h-5 shrink-0">
              <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="3" className="text-blue-200" />
                <path d="M22 12A10 10 0 0 0 12 2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-blue-500" />
              </svg>
            </div>
          ) : (
            <span className={`material-symbols-outlined text-[20px] ${config.textColor} shrink-0`}>
              {config.icon}
            </span>
          )}
          <span className="text-xs font-bold text-slate-700 truncate">{job.name}</span>
        </div>
        {job.status !== "running" && (
          <button
            onClick={() => onRemove(job.id)}
            className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/5 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
            title="Hapus"
          >
            <span className="material-symbols-outlined text-[14px]">close</span>
          </button>
        )}
      </div>

      {job.status === "running" && job.total > 0 && (
        <div className="mb-2">
          <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500 ease-out relative"
              style={{ width: `${progressPercent}%` }}
            >
              <div className="absolute inset-0 bg-white/30 animate-pulse rounded-full"></div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500 flex-1 min-w-0 truncate">{job.message}</p>
        <div className="flex items-center gap-2 shrink-0">
          {job.status === "running" && job.total > 0 && (
            <span className="text-[11px] font-bold text-blue-600 tabular-nums">{progressPercent}%</span>
          )}
          {job.status === "running" && (
            <span className="text-[10px] text-slate-400 tabular-nums">{formatElapsedTime(elapsed)}</span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Detects if a floating save button is present on the page.
 * Returns true if [data-floating-save] element exists.
 */
function useHasFloatingSave() {
  const [hasSave, setHasSave] = useState(false);

  useEffect(() => {
    const check = () => setHasSave(!!document.querySelector("[data-floating-save]"));
    check();

    // Re-check on DOM changes (save button may mount/unmount on navigation)
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return hasSave;
}

export default function ImportProgressPanel() {
  const { jobs, isPanelExpanded, setIsPanelExpanded, removeJob, clearCompletedJobs } = useImportProgress();
  const panelRef = useRef(null);
  const hasSaveButton = useHasFloatingSave();

  if (jobs.length === 0) return null;

  const activeCount = jobs.filter((j) => j.status === "running").length;
  const completedCount = jobs.filter((j) => j.status !== "running").length;

  // When save button exists: panel sits to its LEFT (right-28 ≈ right-8 + w-16 + gap-4)
  // When no save button: panel takes save button's position (right-8)
  const positionClass = hasSaveButton
    ? "right-28 bottom-10"
    : "right-8 bottom-10";

  // Minimized pill view
  if (!isPanelExpanded) {
    return (
      <div className={`fixed ${positionClass} z-[99999] animate-in slide-in-from-bottom-4 duration-300 transition-all`}>
        <button
          onClick={() => setIsPanelExpanded(true)}
          className="group flex items-center gap-3 bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-xl shadow-black/10 rounded-2xl px-4 py-3 hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 cursor-pointer"
        >
          {activeCount > 0 ? (
            <div className="relative w-8 h-8 shrink-0">
              <svg className="w-8 h-8 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="14" fill="none" stroke="#e2e8f0" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="14" fill="none"
                  stroke="url(#progressGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${(jobs.reduce((acc, j) => acc + (j.total > 0 ? (j.progress / j.total) * 100 : 0), 0) / Math.max(activeCount, 1)) * 0.88} 88`}
                  className="transition-all duration-500"
                />
                <defs>
                  <linearGradient id="progressGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[9px] font-black text-blue-600 tabular-nums">
                  {Math.round(jobs.reduce((acc, j) => acc + (j.total > 0 ? (j.progress / j.total) * 100 : 0), 0) / Math.max(activeCount, 1))}%
                </span>
              </div>
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px] text-emerald-600">check</span>
            </div>
          )}

          <div className="text-left">
            <p className="text-xs font-bold text-slate-700 leading-tight">
              {activeCount > 0 ? `Mengimpor ${activeCount} tryout...` : "Import selesai"}
            </p>
            <p className="text-[10px] text-slate-400">Klik untuk membuka detail</p>
          </div>

          <span className="material-symbols-outlined text-[18px] text-slate-400 group-hover:text-blue-500 transition-colors ml-1">
            open_in_full
          </span>
        </button>
      </div>
    );
  }

  // Expanded panel view
  return (
    <div
      ref={panelRef}
      className={`fixed ${positionClass} z-[99999] w-[380px] max-h-[60vh] flex flex-col bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-2xl shadow-2xl shadow-black/15 animate-in slide-in-from-bottom-4 zoom-in-95 duration-300 overflow-hidden transition-all`}
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
            <span className="material-symbols-outlined text-[16px] text-white">cloud_upload</span>
          </div>
          <div>
            <h4 className="text-sm font-extrabold text-slate-800 leading-tight">Import Progress</h4>
            <p className="text-[10px] text-slate-400">
              {activeCount > 0 && `${activeCount} aktif`}
              {activeCount > 0 && completedCount > 0 && " · "}
              {completedCount > 0 && `${completedCount} selesai`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {completedCount > 0 && (
            <button
              onClick={clearCompletedJobs}
              className="h-7 px-2 flex items-center gap-1 rounded-lg text-[10px] font-bold text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
              title="Hapus semua yang selesai"
            >
              <span className="material-symbols-outlined text-[14px]">delete_sweep</span>
            </button>
          )}
          <button
            onClick={() => setIsPanelExpanded(false)}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-500 hover:bg-blue-50 transition-all"
            title="Perkecil"
          >
            <span className="material-symbols-outlined text-[18px]">minimize</span>
          </button>
        </div>
      </div>

      {/* Job List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
        {jobs.length === 0 ? (
          <div className="text-center py-8 text-slate-400">
            <span className="material-symbols-outlined text-4xl mb-2 block">inbox</span>
            <p className="text-xs">Tidak ada import aktif</p>
          </div>
        ) : (
          [...jobs].reverse().map((job) => (
            <JobCard key={job.id} job={job} onRemove={removeJob} />
          ))
        )}
      </div>
    </div>
  );
}
