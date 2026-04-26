"use client";

import { useState, useRef, useEffect } from "react";
import Button from "@/components/ui/Button";

export default function MediaUploader({ 
  label = "Tambahkan Media", 
  onUpload, 
  currentFile = null,
  type = "image", // image, video, document
  accept = "image/*"
}) {
  const [fileData, setFileData] = useState(null);
  const fileInputRef = useRef(null);

  // Reaktif terhadap perubahan currentFile (misal saat pindah soal)
  useEffect(() => {
    if (typeof currentFile === 'string') {
      setFileData({ url: currentFile, name: "Gambar Soal" });
    } else {
      setFileData(currentFile);
    }
  }, [currentFile]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      const data = {
        name: file.name,
        type: file.type,
        url: objectUrl,
        size: (file.size / 1024).toFixed(1) + " KB"
      };
      setFileData(data);
      if (onUpload) onUpload(file, data);
    }
  };

  const handleRemove = () => {
    setFileData(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (onUpload) onUpload(null, null);
  };

  const getIcon = () => {
    if (type === "video") return "movie";
    if (type === "document") return "description";
    return "add_photo_alternate";
  };

  return (
    <div className="w-full">
      {!fileData ? (
        <button 
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center text-slate-500 hover:text-primary hover:border-primary hover:bg-blue-50/30 transition-all"
        >
          <span className="material-symbols-outlined text-[24px] mb-1">{getIcon()}</span>
          <span className="text-xs font-semibold">{label}</span>
        </button>
      ) : (
        <div className="relative rounded-lg overflow-hidden border border-slate-200 group bg-slate-50 p-2">
          {type === "image" && (
            <img src={fileData.url} alt="Preview" className="w-full h-auto max-h-40 object-contain rounded" />
          )}
          
          {type === "video" && (
            <div className="flex flex-col items-center justify-center py-4">
              <span className="material-symbols-outlined text-4xl text-slate-400">movie</span>
              <p className="text-xs font-semibold mt-2 text-slate-600 truncate max-w-full px-2">{fileData.name}</p>
            </div>
          )}

          {type === "document" && (
            <div className="flex items-center gap-3 p-2 bg-white rounded border border-slate-200">
              <span className="material-symbols-outlined text-primary">description</span>
              <div className="flex-1 overflow-hidden">
                <p className="text-xs font-bold text-slate-700 truncate">{fileData.name}</p>
                <p className="text-[10px] text-slate-500">{fileData.size}</p>
              </div>
            </div>
          )}

          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 rounded">
            <Button type="button" variant="danger" onClick={handleRemove} className="p-1.5 text-xs">
              <span className="material-symbols-outlined text-[16px]">delete</span>
              Hapus
            </Button>
          </div>
        </div>
      )}
      <input 
        type="file" 
        accept={accept} 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
      />
    </div>
  );
}
