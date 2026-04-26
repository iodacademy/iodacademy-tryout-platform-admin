"use client";

const COLOR_MAP = {
  slate: {
    ring: "ring-slate-300",
    badge: "bg-slate-100 text-slate-600",
    accent: "text-slate-500",
    glow: "",
    header: "from-slate-100 to-white",
    icon: "💿",
    label: "Slate",
  },
  yellow: {
    ring: "ring-yellow-400",
    badge: "bg-yellow-100 text-yellow-700",
    accent: "text-yellow-600",
    glow: "shadow-yellow-200",
    header: "from-yellow-50 to-white",
    icon: "⭐",
    label: "Gold",
  },
  blue: {
    ring: "ring-blue-400",
    badge: "bg-blue-100 text-blue-700",
    accent: "text-blue-600",
    glow: "shadow-blue-200",
    header: "from-blue-50 to-white",
    icon: "💎",
    label: "Diamond",
  },
  purple: {
    ring: "ring-purple-400",
    badge: "bg-purple-100 text-purple-700",
    accent: "text-purple-600",
    glow: "shadow-purple-200",
    header: "from-purple-50 to-white",
    icon: "🔮",
    label: "Amethyst",
  },
  emerald: {
    ring: "ring-emerald-400",
    badge: "bg-emerald-100 text-emerald-700",
    accent: "text-emerald-600",
    glow: "shadow-emerald-200",
    header: "from-emerald-50 to-white",
    icon: "🌿",
    label: "Emerald",
  },
  rose: {
    ring: "ring-rose-400",
    badge: "bg-rose-100 text-rose-700",
    accent: "text-rose-600",
    glow: "shadow-rose-200",
    header: "from-rose-50 to-white",
    icon: "🌹",
    label: "Ruby",
  },
  orange: {
    ring: "ring-orange-400",
    badge: "bg-orange-100 text-orange-700",
    accent: "text-orange-600",
    glow: "shadow-orange-200",
    header: "from-orange-50 to-white",
    icon: "🔥",
    label: "Amber",
  },
};

const formatRupiah = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n);

export default function PackageCard({ pkg, isSelected, onSelect }) {
  const c = COLOR_MAP[pkg.color] || COLOR_MAP.slate;

  return (
    <div
      onClick={() => onSelect(pkg)}
      className={`glass-panel rounded-2xl p-6 cursor-pointer transition-all duration-300 flex flex-col gap-4 ${
        isSelected
          ? `ring-2 ${c.ring} shadow-xl ${c.glow}`
          : "hover:shadow-lg ring-1 ring-white/60 hover:ring-2 hover:ring-white"
      }`}
    >
      {/* Header */}
      <div className={`rounded-xl p-4 bg-gradient-to-br ${c.header} flex justify-between items-start`}>
        <div>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${c.badge}`}>{pkg.badgeLabel}</span>
          <h3 className="text-2xl font-extrabold text-on-surface mt-2">
            {c.icon} Paket {pkg.name}
          </h3>
        </div>
        {pkg.isFeatured && (
          <span className="text-xs font-bold bg-primary text-white px-2 py-1 rounded-full">🔥 Unggulan</span>
        )}
      </div>

      {/* Price */}
      <div>
        <p className="text-3xl font-extrabold text-on-surface">{formatRupiah(pkg.price)}</p>
        {pkg.originalPrice > 0 && (
          <p className="text-sm text-slate-400 line-through">{formatRupiah(pkg.originalPrice)}</p>
        )}
      </div>

      {/* Quota */}
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[20px] text-slate-400">quiz</span>
        <span className="text-sm font-semibold text-slate-600">{pkg.quotaAmount} Paket Tryout</span>
      </div>

      {/* Features */}
      <ul className="space-y-1.5 flex-1">
        {pkg.features.map((f, i) => (
          <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
            <span className={`material-symbols-outlined text-[16px] ${c.accent}`}>check_circle</span>
            {f}
          </li>
        ))}
      </ul>

      {/* Status & Edit */}
      <div className="flex items-center justify-between pt-4 border-t border-white/40">
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${pkg.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>
          {pkg.isActive ? "Aktif" : "Nonaktif"}
        </span>
        <span className={`text-xs font-semibold px-3 py-1 rounded-full border-2 transition-all ${isSelected ? `${c.ring} ${c.accent}` : "border-slate-200 text-slate-400"}`}>
          {isSelected ? "✓ Dipilih" : "Klik untuk Edit"}
        </span>
      </div>
    </div>
  );
}
