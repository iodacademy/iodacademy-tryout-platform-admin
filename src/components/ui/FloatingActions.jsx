"use client";

export default function FloatingActions({ 
  onSave, 
  onDelete, 
  saveTitle = "Simpan Perubahan",
  deleteTitle = "Hapus Item",
  showDelete = false 
}) {
  return (
    <div className="fixed bottom-10 right-8 z-50 flex items-center gap-3" data-floating-save>
      <button 
        type="button"
        title={saveTitle}
        onClick={onSave}
        className="w-16 h-16 rounded-full bg-brand-green text-white flex items-center justify-center shadow-[0_8px_30px_rgba(16,185,129,0.4)] hover:scale-110 active:scale-95 transition-all group border-none"
      >
        <span className="material-symbols-outlined text-3xl group-hover:animate-pulse">save</span>
      </button>

      {showDelete && (
        <button 
          type="button"
          title={deleteTitle}
          onClick={onDelete}
          className="w-12 h-12 rounded-full bg-brand-red text-white flex items-center justify-center shadow-[0_8px_30px_rgba(239,68,68,0.3)] hover:scale-110 active:scale-95 transition-all group border-none"
        >
          <span className="material-symbols-outlined text-xl">delete</span>
        </button>
      )}
    </div>
  );
}
