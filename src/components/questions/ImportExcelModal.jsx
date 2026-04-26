"use client";

import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";

export default function ImportExcelModal({ isOpen, onClose, onImport, activeJenisTest = null }) {
  console.log("ImportExcelModal - Active Test Data:", activeJenisTest);

  const currentScoringType = activeJenisTest?.scoringType || "binary";
  const hasSubtests = activeJenisTest?.hasSubtests || false;

  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState([]);
  const [allProcessedQuestions, setAllProcessedQuestions] = useState([]); // Questions ready for import
  const [totalInExcel, setTotalInExcel] = useState(0);
  const [step, setStep] = useState('upload'); // 'upload' or 'preview'
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    let columns = [];
    let dummyData = [];

    if (currentScoringType === "binary") {
      columns = [
        "Pertanyaan", "Link Gambar Soal", 
        "Opsi A", "Link Gambar Opsi A",
        "Opsi B", "Link Gambar Opsi B",
        "Opsi C", "Link Gambar Opsi C",
        "Opsi D", "Link Gambar Opsi D",
        "Opsi E", "Link Gambar Opsi E",
        "Kunci Jawaban", "Pembahasan"
      ];
      if (hasSubtests) columns.unshift("Subtest");
      
      dummyData = ["Contoh pertanyaan?", "", "Opsi A", "", "Opsi B", "", "Opsi C", "", "Opsi D", "", "Opsi E", "", "A", "Penjelasan."];
      if (hasSubtests) {
        const subName = activeJenisTest.subtests?.[0]?.name || "Nama Subtest";
        dummyData.unshift(subName);
      }
    } else {
      columns = [
        "Pertanyaan", "Link Gambar Soal",
        "Opsi A", "Link Gambar Opsi A",
        "Opsi B", "Link Gambar Opsi B",
        "Opsi C", "Link Gambar Opsi C",
        "Opsi D", "Link Gambar Opsi D",
        "Opsi E", "Link Gambar Opsi E",
        "Bobot A", "Bobot B", "Bobot C", "Bobot D", "Bobot E",
        "Pembahasan"
      ];
      if (hasSubtests) columns.unshift("Subtest");

      dummyData = ["Pertanyaan TKP?", "", "Opsi 1", "", "Opsi 2", "", "Opsi 3", "", "Opsi 4", "", "Opsi 5", "", "1", "2", "3", "4", "5", "Penjelasan."];
      if (hasSubtests) {
        const subName = activeJenisTest.subtests?.[0]?.name || "Nama Subtest";
        dummyData.unshift(subName);
      }
    }

    const ws = XLSX.utils.aoa_to_sheet([columns, dummyData]);
    // Set column widths
    const wscols = columns.map(() => ({ wch: 20 }));
    wscols[0] = { wch: 50 }; // Pertanyaan
    wscols[columns.length - 1] = { wch: 50 }; // Pembahasan
    ws["!cols"] = wscols;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Soal");
    XLSX.writeFile(wb, `Template_Import_Soal_${currentScoringType}.xlsx`);
  };

  const handleFileChange = async (e) => {
    setError(null);
    setPreviewQuestions([]);
    setTotalInExcel(0);
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith(".xlsx") && !selectedFile.name.endsWith(".xls")) {
        setError("Format file tidak didukung. Harap gunakan file .xlsx atau .xls");
        setFile(null);
        return;
      }
      setFile(selectedFile);
      
      // Load Preview
      try {
        const data = await selectedFile.arrayBuffer();
        const workbook = XLSX.read(data, { type: "array" });
        const allQuestions = [];
        
        for (const sheetName of workbook.SheetNames) {
          const worksheet = workbook.Sheets[sheetName];
          const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
          allQuestions.push(...rawData.filter(row => row["Pertanyaan"] && String(row["Pertanyaan"]).trim() !== ""));
        }
        
        setTotalInExcel(allQuestions.length);
        setPreviewQuestions(allQuestions.slice(0, 3));
      } catch (err) {
        setError("Gagal membaca file untuk preview: " + err.message);
      }
    }
  };

  const convertLetterToIndex = (letter) => {
    if (letter === undefined || letter === null || letter === "") return null;
    const l = letter.toString().toUpperCase().trim();
    const map = { A: 0, B: 1, C: 2, D: 3, E: 4 };
    return map[l] !== undefined ? map[l] : null;
  };

  const processImport = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      
      const questions = [];
      
      // Loop through all sheets in the workbook
      for (const sheetName of workbook.SheetNames) {
        const worksheet = workbook.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

        if (rawData.length === 0) continue;

        for (let i = 0; i < rawData.length; i++) {
          const row = rawData[i];
          
          // Skip empty rows (no question text)
          if (!row["Pertanyaan"] || String(row["Pertanyaan"]).trim() === "") continue;

          const options = [
            { text: String(row["Opsi A"] || "").trim(), imageUrl: null, externalUrl: row["Link Gambar Opsi A"] || null },
            { text: String(row["Opsi B"] || "").trim(), imageUrl: null, externalUrl: row["Link Gambar Opsi B"] || null },
            { text: String(row["Opsi C"] || "").trim(), imageUrl: null, externalUrl: row["Link Gambar Opsi C"] || null },
            { text: String(row["Opsi D"] || "").trim(), imageUrl: null, externalUrl: row["Link Gambar Opsi D"] || null },
            { text: String(row["Opsi E"] || "").trim(), imageUrl: null, externalUrl: row["Link Gambar Opsi E"] || null }
          ];

          let correctIndex = null;
          let weightedScores = null;
          let subtestId = null;

          if (hasSubtests) {
            // Priority 1: Check "Subtest" column
            // Priority 2: Use Sheet Name if "Subtest" column is missing/empty
            let excelSubName = String(row["Subtest"] || "").trim().toLowerCase();
            if (!excelSubName) {
              excelSubName = sheetName.trim().toLowerCase();
            }

            if (!excelSubName) {
              throw new Error(`Sheet "${sheetName}", Baris ${i + 2}: Kolom Subtest wajib diisi atau beri nama sheet sesuai Subtest.`);
            }

            // Match by name or code
            const matchedSub = activeJenisTest.subtests.find(s => 
              s.name.toLowerCase() === excelSubName || 
              (s.code && s.code.toLowerCase() === excelSubName)
            );

            if (!matchedSub) {
              const validNames = activeJenisTest.subtests.map(s => `"${s.name}"`).join(", ");
              throw new Error(`Sheet "${sheetName}", Baris ${i + 2}: Subtest "${excelSubName}" tidak ditemukan. Ubah menjadi salah satu dari: ${validNames} agar dapat diproses.`);
            }
            subtestId = matchedSub.id;
          }

          // AUTO-DETECTION: Jika ada kolom "Kunci Jawaban" yang tidak kosong, 
          // paksa jadi binary meskipun di database tertulis weighted.
          let effectiveScoringType = currentScoringType;
          if (row["Kunci Jawaban"] && String(row["Kunci Jawaban"]).trim() !== "") {
            effectiveScoringType = "binary";
          } else if (row["Bobot A"] || row["Bobot B"] || row["Bobot C"]) {
            effectiveScoringType = "weighted";
          }

          if (effectiveScoringType === "binary") {
            correctIndex = convertLetterToIndex(row["Kunci Jawaban"]);
            if (correctIndex === null) {
              throw new Error(`Sheet "${sheetName}", Baris ${i + 2}: Kunci Jawaban tidak valid ("${row["Kunci Jawaban"]}"). Harus A, B, C, D, atau E.`);
            }
            weightedScores = null;
          } else {
            weightedScores = [
              Number(row["Bobot A"]) || 0,
              Number(row["Bobot B"]) || 0,
              Number(row["Bobot C"]) || 0,
              Number(row["Bobot D"]) || 0,
              Number(row["Bobot E"]) || 0
            ];
            correctIndex = null;
          }

          const newQuestion = {
            text: String(row["Pertanyaan"]).trim(),
            images: [],
            options,
            correctIndex,
            weightedScores,
            scoringType: effectiveScoringType,
            explanation: String(row["Pembahasan"] || "").trim(),
            hasImage: false,
            subtestId,
            // Temporary fields for processing external images
            externalQuestionImage: row["Link Gambar Soal"] || null
          };

          questions.push(newQuestion);
        }
      }

      setAllProcessedQuestions(questions);
      setStep('preview');
      setIsProcessing(false);
    } catch (err) {
      setError(err.message);
      setIsProcessing(false);
    }
  };

  const handleConfirmImport = () => {
    onImport(allProcessedQuestions);
    handleClose();
  };

  const handleClose = () => {
    setFile(null);
    setError(null);
    setPreviewQuestions([]);
    setAllProcessedQuestions([]);
    setTotalInExcel(0);
    setStep('upload');
    setIsProcessing(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onClose();
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={handleClose} 
      title={step === 'upload' ? "Import Soal dari Excel" : "Preview & Konfirmasi Import"} 
      maxWidth={step === 'upload' ? "max-w-2xl" : "max-w-5xl"}
    >
      {step === 'upload' ? (
        <div className="space-y-5">
          <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100 flex items-start gap-3">
            <span className="material-symbols-outlined text-primary mt-0.5">info</span>
            <div className="flex-1">
              <p className="font-bold text-primary text-sm mb-1">Panduan Format Excel</p>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                Gunakan template yang disediakan. Tipe penilaian: 
                <strong className="text-primary ml-1">
                  {currentScoringType === 'binary' || currentScoringType === 'fixed' 
                    ? 'Pilihan Ganda (Biner)' 
                    : currentScoringType === 'weighted' 
                    ? 'Berbobot (Poin)' 
                    : currentScoringType === 'penalty' 
                    ? 'Sistem Penalti (Minus)' 
                    : 'Pilihan Ganda'}
                </strong>.
              </p>
              {hasSubtests && (
                <div className="mb-4 p-3 bg-white/60 rounded-lg border border-blue-100 shadow-sm">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Subtest yang tersedia:</p>
                  <div className="flex flex-wrap gap-2">
                    {activeJenisTest.subtests?.map(sub => (
                      <div key={sub.id} className="flex items-center gap-1.5 bg-blue-50 text-primary px-2 py-1 rounded-md border border-blue-100">
                        <span className="text-[11px] font-bold">{sub.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <Button onClick={handleDownloadTemplate} variant="outline" className="py-1 px-3 text-xs bg-white text-primary border-primary/30">
                <span className="material-symbols-outlined text-[16px]">download</span>
                Download Template
              </Button>
            </div>
          </div>

          <div 
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-3 flex items-center justify-between transition-all cursor-pointer ${
              file ? 'border-primary bg-blue-50/30' : 'border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className={`material-symbols-outlined text-xl ${file ? 'text-primary' : 'text-slate-400'}`}>
                {file ? 'task' : 'cloud_upload'}
              </span>
              <div className="text-left">
                <h4 className={`font-bold text-[11px] leading-tight ${file ? 'text-primary' : 'text-slate-800'}`}>
                  {file ? file.name : 'Pilih File Excel'}
                </h4>
                <p className="text-[9px] text-slate-500">Format: .xlsx, .xls</p>
              </div>
            </div>
            <input type="file" accept=".xlsx, .xls" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
            {!file && <Button variant="ghost" className="py-0 px-3 text-[10px] border-slate-200 h-7">Pilih File</Button>}
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm p-4 rounded-xl flex gap-3 items-start border border-red-100">
              <span className="material-symbols-outlined text-[20px] mt-0.5">error</span>
              <div className="leading-relaxed">
                {typeof error === 'string' ? (
                  error.split(/("[^"]*")/).map((part, i) => 
                    part.startsWith('"') ? <strong key={i} className="text-slate-900 bg-red-100/50 px-1 rounded">{part}</strong> : part
                  )
                ) : error}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="ghost" className="flex-1" onClick={handleClose}>Batal</Button>
            <Button type="button" variant="primary" className="flex-1" disabled={!file || isProcessing} onClick={processImport}>
              {isProcessing ? "Memproses..." : "Lanjut ke Preview"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-blue-50 text-blue-700 p-3 rounded-xl border border-blue-100 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined">visibility</span>
              <span className="text-sm font-bold">Preview Data Soal</span>
            </div>
            <span className="text-xs font-bold bg-white/50 px-2 py-1 rounded-lg">Total: {allProcessedQuestions.length} Soal</span>
          </div>

          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white max-h-[45vh] overflow-y-auto custom-scrollbar shadow-inner">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                <tr>
                  <th className="p-3 text-[10px] font-black text-slate-400 uppercase">No</th>
                  <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Pertanyaan</th>
                  <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Subtest</th>
                  <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Kunci/Bobot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allProcessedQuestions.map((q, i) => (
                  <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-3 text-xs font-bold text-slate-400">{i + 1}</td>
                    <td className="p-3 text-xs text-slate-600 max-w-xs"><p className="truncate font-medium">{q.text}</p></td>
                    <td className="p-3">
                      <span className="text-[9px] font-black bg-blue-100 text-primary px-2 py-0.5 rounded-full uppercase">
                        {activeJenisTest.subtests?.find(s => s.id === q.subtestId)?.name || 'General'}
                      </span>
                    </td>
                    <td className="p-3 text-xs font-bold text-slate-700">
                      {q.scoringType === 'binary' 
                        ? `Opsi ${['A','B','C','D','E'][q.correctIndex]}` 
                        : `Poin: ${q.weightedScores.join(',')}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="ghost" className="w-1/3" onClick={() => setStep('upload')}>Kembali</Button>
            <Button type="button" variant="primary" className="flex-1 shadow-lg shadow-primary/20" onClick={handleConfirmImport} disabled={isProcessing}>
              {isProcessing ? "Menyimpan..." : `Konfirmasi & Import ${allProcessedQuestions.length} Soal`}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
