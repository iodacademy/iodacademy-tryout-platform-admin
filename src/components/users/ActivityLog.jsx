"use client";

export default function ActivityLog({ activities }) {
  if (!activities || activities.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500 font-medium">
        Belum ada aktivitas yang dicatat.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {activities.map((act) => (
        <div key={act.id} className="flex items-center justify-between p-4 bg-white/40 rounded-lg border border-white/50 transition-all hover:bg-white/60">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant">
              <span className="material-symbols-outlined text-[20px]">{act.icon}</span>
            </div>
            <div>
              <p className="font-medium text-on-surface">{act.title}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">{act.details}</p>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-400 whitespace-nowrap">{act.time}</span>
        </div>
      ))}
    </div>
  );
}
