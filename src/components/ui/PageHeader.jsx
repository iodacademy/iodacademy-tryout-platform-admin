"use client";

import React from 'react';

/**
 * Komponen PageHeader Global
 * Digunakan untuk menyeragamkan tampilan judul dan subjudul di semua halaman.
 * Jika ingin mengubah ukuran font atau jarak secara global, cukup ubah di sini.
 */
export default function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 animate-in fade-in slide-in-from-top-2 duration-500">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-slate-800 tracking-tight font-sans">
          {title}
        </h1>
        {subtitle && (
          <p className="text-slate-500 text-sm mt-1 font-medium max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      
      {/* Tempat untuk tombol action (seperti "Tambah Baru") */}
      {children && (
        <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
          {children}
        </div>
      )}
    </div>
  );
}
