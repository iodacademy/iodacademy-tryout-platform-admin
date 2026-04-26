"use client";

export default function StatCard({ title, value, icon, colorClass, subtitle, updatedAt }) {
  const formatUpdatedAt = (ts) => {
    if (!ts) return null;
    try {
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return null;
    }
  };
  const updatedLabel = formatUpdatedAt(updatedAt);
  return (
    <div className="glass-panel p-6 rounded-2xl shadow-premium hover:shadow-premium-hover transition-all duration-300 group hover:-translate-y-1 relative overflow-hidden">
      {/* Decorative background circle */}
      <div className={`absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-[0.03] transition-transform duration-700 group-hover:scale-150 ${colorClass.split(' ')[0]}`}></div>
      
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] mb-2">{title}</p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-3xl font-black text-slate-800 tracking-tight leading-none">{value}</h3>
            {subtitle && (
              <span className="text-[11px] font-bold text-brand-green bg-brand-green/10 px-1.5 py-0.5 rounded-md">
                {subtitle.includes('↑') || subtitle.includes('+') ? subtitle : ` ${subtitle}`}
              </span>
            )}
          </div>
          <p className="text-[10px] font-bold text-slate-400 mt-3 flex items-center gap-1.5 opacity-60">
            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
            {updatedLabel ? `Diperbarui ${updatedLabel}` : 'Terakhir diperbarui hari ini'}
          </p>
        </div>
        <div className={`p-3 rounded-xl transition-all duration-500 group-hover:rotate-12 group-hover:scale-110 shadow-sm ${colorClass}`}>
          <span className="material-symbols-outlined text-[26px]">{icon}</span>
        </div>
      </div>
    </div>
  );
}
