"use client";

export default function FloatingSaveButton({ onClick, title = "Simpan Perubahan", type = "button" }) {
  return (
    <div className="fixed bottom-10 right-8 z-50" data-floating-save>
      <button 
        type={type}
        title={title}
        onClick={onClick}
        className="w-16 h-16 rounded-full bg-brand-red text-white flex items-center justify-center shadow-[0_8px_30px_rgb(239,68,68,0.4)] hover:scale-110 hover:rotate-12 active:scale-95 transition-all group border-none"
      >
        <span className="material-symbols-outlined text-3xl group-hover:animate-pulse">save</span>
      </button>
    </div>
  );
}
