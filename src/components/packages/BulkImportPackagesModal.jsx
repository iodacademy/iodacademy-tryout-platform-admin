"use client";

import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { db } from "@/lib/firebase";
import { writeBatch, doc, serverTimestamp } from "firebase/firestore";
import { showToast, showError, showLoading, showConfirm, closeSwal } from "@/lib/swal";
import Swal from "sweetalert2";

export default function BulkImportPackagesModal({ isOpen, onClose }) {
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState(null);
  const fileInputRef = useRef(null);

  const [importState, setImportState] = useState("idle"); // idle, importing, success, error
  const [importResult, setImportResult] = useState({ success: 0, error: 0 });

  const expectedHeaders = [
    "Nama Paket", "Label Badge", "Jumlah Kuota", "Harga Jual", 
    "Harga Coret", "Warna", "Deskripsi", "Daftar Fitur", 
    "Rekomendasi Utama?", "Aktif?"
  ];

  const validColors = ["blue", "emerald", "amber", "purple", "rose", "indigo", "slate", "fuchsia", "sky"];

  const handleDownloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    
    // Sheet Data Utama
    const wsData = [
      expectedHeaders,
      ["Gold", "Populer", 10, 100000, 150000, "amber", "Paket tryout standar", "5x Tryout, Pembahasan Teks", "Ya", "Ya"],
      ["Silver", "Hemat", 5, 50000, 75000, "slate", "Paket tryout hemat", "5x Tryout", "Tidak", "Ya"]
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws["!cols"] = [
      { wch: 20 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, 
      { wch: 15 }, { wch: 15 }, { wch: 30 }, { wch: 40 }, 
      { wch: 20 }, { wch: 10 }
    ];

    // Info Text
    XLSX.utils.sheet_add_aoa(ws, [
      [],
      ["PANDUAN PENGISIAN:"],
      ["1. Warna yang diizinkan HANYA: " + validColors.join(", ")],
      ["2. Daftar Fitur pisahkan dengan tanda koma (,)"],
      ["3. Rekomendasi Utama? dan Aktif? diisi dengan Ya atau Tidak"]
    ], { origin: -1 });

    XLSX.utils.book_append_sheet(wb, ws, "Template Paket");

    XLSX.writeFile(wb, "Template_Bulk_Import_Paket.xlsx");
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    
    const fileExt = selectedFile.name.split(".").pop().toLowerCase();
    if (fileExt !== "xlsx" && fileExt !== "xls") {
      showError({ title: "Format Salah", text: "Silakan upload file Excel (.xlsx atau .xls)" });
      e.target.value = null;
      return;
    }
    
    setFile(selectedFile);
    parseExcel(selectedFile);
  };

  const parseExcel = (selectedFile) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Baca raw array untuk mengecek baris Panduan
        const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        
        // Filter baris yang benar-benar berisi data paket (abaikan panduan di bawah)
        const dataRows = rawRows.filter(row => row.length > 0 && row[0] !== "PANDUAN PENGISIAN:" && !String(row[0]).startsWith("1.") && !String(row[0]).startsWith("2.") && !String(row[0]).startsWith("3."));
        
        // Konversi baris data kembali ke objek JSON berdasarkan header baris pertama
        const jsonHeader = dataRows[0];
        
        // Validasi header
        const missingHeaders = expectedHeaders.filter(h => !jsonHeader.includes(h));
        if (missingHeaders.length > 0) {
          showError({ 
            title: "Header Tidak Sesuai", 
            text: `Kolom berikut tidak ditemukan: ${missingHeaders.join(", ")}` 
          });
          setFile(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
          return;
        }

        const dataObjects = dataRows.slice(1).map(row => {
          let obj = {};
          jsonHeader.forEach((h, i) => {
            obj[h] = row[i];
          });
          return obj;
        }).filter(item => item["Nama Paket"] && item["Jumlah Kuota"]); // Filter baris kosong

        if (dataObjects.length === 0) {
          showError({ title: "Data Kosong", text: "Tidak ada baris data paket yang valid untuk di-import." });
          setFile(null);
          return;
        }

        setParsedData(dataObjects);
      } catch (err) {
        console.error(err);
        showError({ title: "Gagal Membaca File", text: "Pastikan file Excel tidak rusak." });
        setFile(null);
      }
    };
    reader.readAsBinaryString(selectedFile);
  };

  const handleImport = async () => {
    if (!parsedData || parsedData.length === 0) return;

    const result = await showConfirm({
      title: "Mulai Import?",
      text: `Anda akan meng-import ${parsedData.length} paket ke dalam database.`,
      confirmText: "Ya, Import Sekarang",
      icon: "question"
    });

    if (!result.isConfirmed) return;

    setImportState("importing");

    try {
      const batch = writeBatch(db);
      const timestamp = serverTimestamp();
      
      let successCount = 0;
      let errorCount = 0;

      for (const row of parsedData) {
        try {
          const rawFeatures = row["Daftar Fitur"] || "";
          const featuresArray = typeof rawFeatures === 'string' 
            ? rawFeatures.split(",").map(f => f.trim()).filter(f => f)
            : [];

          const isFeaturedBool = String(row["Rekomendasi Utama?"] || "").toLowerCase() === "ya";
          const isActiveBool = String(row["Aktif?"] || "").toLowerCase() !== "tidak";
          
          let colorVal = String(row["Warna"] || "blue").toLowerCase().trim();
          if (!validColors.includes(colorVal)) colorVal = "blue"; // Fallback

          const pkgData = {
            name: String(row["Nama Paket"] || "Paket Baru").trim(),
            badgeLabel: String(row["Label Badge"] || "").trim(),
            quotaAmount: Number(row["Jumlah Kuota"]) || 0,
            price: Number(row["Harga Jual"]) || 0,
            originalPrice: Number(row["Harga Coret"]) || 0,
            midtransItemId: "", // Default kosong sesuai request
            color: colorVal,
            description: String(row["Deskripsi"] || "").trim(),
            features: featuresArray,
            isFeatured: isFeaturedBool,
            isActive: isActiveBool,
            phase: "mvp",
            createdAt: timestamp,
            updatedAt: timestamp
          };

          // Generate ID: pkg_{slug}_{random4}
          const slug = pkgData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
          const randomStr = Math.random().toString(36).substring(2, 6);
          const customId = `pkg_${slug || 'imp'}_${randomStr}`;

          const docRef = doc(db, "packages", customId);
          batch.set(docRef, pkgData);
          
          successCount++;
        } catch (rowErr) {
          console.error("Row Error:", rowErr);
          errorCount++;
        }
      }

      await batch.commit();
      
      setImportResult({ success: successCount, error: errorCount });
      setImportState("success");

    } catch (err) {
      console.error("Batch Commit Error:", err);
      setImportState("error");
      showError({ title: "Gagal Menyimpan", text: err.message });
    }
  };

  const handleClose = () => {
    setFile(null);
    setParsedData(null);
    setImportState("idle");
    setImportResult({ success: 0, error: 0 });
    if (fileInputRef.current) fileInputRef.current.value = "";
    onClose();
  };

  if (!isOpen) return null;

  if (importState === "importing") {
    return (
      <Modal isOpen={isOpen} onClose={() => {}} title="Memproses Import..." maxWidth="md">
        <div className="py-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 border-4 border-slate-100 border-t-primary rounded-full animate-spin mb-6"></div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Meng-import {parsedData?.length} Paket</h3>
          <p className="text-slate-500 text-sm">Mohon tunggu sebentar, jangan tutup halaman ini...</p>
        </div>
      </Modal>
    );
  }

  if (importState === "success") {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title="Import Selesai" maxWidth="md">
        <div className="p-8 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mb-6 border-8 border-green-50/50">
            <span className="material-symbols-outlined text-green-500 text-5xl">check_circle</span>
          </div>
          <h3 className="text-2xl font-black text-slate-800 mb-2">Import Berhasil!</h3>
          <p className="text-slate-600 mb-8">
            Berhasil: <strong className="text-green-600">{importResult.success} Paket</strong>. 
            <br/>
            Gagal: <strong className="text-red-500">{importResult.error} Paket</strong>.
          </p>
          <Button variant="primary" onClick={handleClose} className="w-full">
            Kembali
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Bulk Import Paket Top-Up" maxWidth="3xl">
      <div className="space-y-6">
        
        {/* Step 1: Download Template */}
        <div className="bg-blue-50 border border-blue-100 p-5 rounded-2xl flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div>
            <h4 className="font-bold text-blue-900">1. Unduh Template Excel</h4>
            <p className="text-sm text-blue-700 mt-1">Gunakan template ini untuk memastikan format kolom sesuai dengan database.</p>
          </div>
          <Button variant="secondary" onClick={handleDownloadTemplate} className="shrink-0">
            <span className="material-symbols-outlined mr-2">download</span>
            Download
          </Button>
        </div>

        {/* Step 2: Upload File */}
        <div className="border-2 border-dashed border-slate-200 p-8 rounded-3xl text-center bg-slate-50 hover:bg-slate-100 hover:border-primary transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
          <span className="material-symbols-outlined text-5xl text-slate-400 mb-3 block">upload_file</span>
          <h4 className="font-bold text-slate-700">2. Unggah File Excel</h4>
          <p className="text-sm text-slate-500 mt-1">
            {file ? <span className="text-primary font-bold">{file.name}</span> : "Klik di sini untuk memilih file (.xlsx)"}
          </p>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx, .xls"
            className="hidden"
          />
        </div>

        {/* Data Preview */}
        {parsedData && parsedData.length > 0 && (
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <h4 className="font-bold text-slate-800">Preview Data ({parsedData.length} baris)</h4>
            </div>
            <div className="overflow-x-auto max-h-60 custom-scrollbar">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-white sticky top-0 shadow-sm text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-bold">Nama Paket</th>
                    <th className="px-4 py-3 font-bold">Kuota</th>
                    <th className="px-4 py-3 font-bold">Harga</th>
                    <th className="px-4 py-3 font-bold">Warna</th>
                    <th className="px-4 py-3 font-bold">Aktif?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedData.slice(0, 5).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-900">{row["Nama Paket"]}</td>
                      <td className="px-4 py-3">{row["Jumlah Kuota"]}</td>
                      <td className="px-4 py-3 text-emerald-600">Rp {Number(row["Harga Jual"] || 0).toLocaleString('id-ID')}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded text-xs font-bold bg-${row["Warna"] || 'blue'}-100 text-${row["Warna"] || 'blue'}-700`}>
                          {row["Warna"] || 'blue'}
                        </span>
                      </td>
                      <td className="px-4 py-3">{row["Aktif?"]}</td>
                    </tr>
                  ))}
                  {parsedData.length > 5 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-3 text-center text-slate-500 font-medium bg-slate-50">
                        ... dan {parsedData.length - 5} baris lainnya
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-slate-100">
        <Button variant="outline" onClick={handleClose}>Batal</Button>
        <Button 
          variant="primary" 
          onClick={handleImport} 
          disabled={!parsedData || parsedData.length === 0}
        >
          <span className="material-symbols-outlined mr-2">cloud_upload</span>
          Import {parsedData ? parsedData.length : ""} Paket
        </Button>
      </div>
    </Modal>
  );
}
