"use client";

import { useState, useRef, useEffect } from "react";
import Button from "@/components/ui/Button";

export default function ImageUploader({ label = "Tambahkan Gambar", onUpload, currentImage }) {
  const [preview, setPreview] = useState(null);
  const fileInputRef = useRef(null);

  // Sync state dengan prop saat data soal berubah
  useEffect(() => {
    setPreview(currentImage || null);
  }, [currentImage]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Simulate local preview
      const objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl);
      if (onUpload) onUpload(file, objectUrl);
    }
  };

  const handleRemove = () => {
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (onUpload) onUpload(null, null);
  };

  return (
    <div className="w-full">
      {!preview ? (
        <button 
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center text-slate-500 hover:text-primary hover:border-primary hover:bg-blue-50/30 transition-all"
        >
          <span className="material-symbols-outlined text-[24px] mb-1">add_photo_alternate</span>
          <span className="text-xs font-semibold">{label}</span>
        </button>
      ) : (
        <div className="relative rounded-lg overflow-hidden border border-slate-200 group bg-white">
          <img src={preview} alt="Preview" className="w-full h-auto max-h-48 object-contain" />
          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <Button type="button" variant="ghost" onClick={() => fileInputRef.current?.click()} className="p-1.5 text-xs bg-white text-slate-800 border-none">
              <span className="material-symbols-outlined text-[16px]">edit</span>
            </Button>
            <Button type="button" variant="danger" onClick={handleRemove} className="p-1.5 text-xs">
              <span className="material-symbols-outlined text-[16px]">delete</span>
            </Button>
          </div>
        </div>
      )}
      <input 
        type="file" 
        accept="image/*" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
      />
    </div>
  );
}
