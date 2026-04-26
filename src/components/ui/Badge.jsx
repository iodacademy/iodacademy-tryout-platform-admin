"use client";

export default function Badge({ children, variant = "neutral", className = "" }) {
  const variants = {
    neutral: "bg-slate-200/50 text-slate-600 border border-slate-300/30",
    success: "bg-brand-green/10 text-brand-green border border-brand-green/20",
    warning: "bg-brand-amber/10 text-brand-amber border border-brand-amber/20",
    danger: "bg-brand-red/10 text-brand-red border border-brand-red/20",
    primary: "bg-primary/10 text-primary border border-primary/20",
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-sans text-xs font-semibold ${variants[variant]} ${className}`}>
      {variant === "success" && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-green opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-green"></span>
        </span>
      )}
      {children}
    </span>
  );
}
