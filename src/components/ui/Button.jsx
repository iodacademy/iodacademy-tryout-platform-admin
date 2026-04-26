"use client";

export default function Button({ children, variant = "primary", className = "", ...props }) {
  const baseStyle = "px-4 py-2 rounded-lg font-sans text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variants = {
    primary: "bg-primary text-white hover:bg-primary-hover shadow-[0_4px_12px_rgba(29,78,216,0.15)]",
    ghost: "bg-white/50 border border-white text-primary hover:bg-white/80",
    danger: "bg-danger text-white hover:bg-danger-hover",
    outline: "bg-transparent border border-outline-variant text-on-surface hover:bg-surface-container",
  };

  return (
    <button className={`${baseStyle} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
