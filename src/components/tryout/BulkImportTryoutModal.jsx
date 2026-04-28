"use client";

import { useState, useRef, useEffect } from "react";
import * as XLSX from "xlsx";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { db, storage } from "@/lib/firebase";
import { collection, getDocs, doc, setDoc, updateDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { showLoading, showSuccess, showError } from "@/lib/swal";
import Swal from "sweetalert2";
import { useRouter } from "next/navigation";

export default function BulkImportTryoutModal({ isOpen, onClose }) {
  const router = useRouter();
  const [step, setStep] = useState('upload'); // 'upload', 'mapping', 'processing'
  const [file, setFile] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  
  const [parsedData, setParsedData] = useState(null);
  const [masterJenisTests, setMasterJenisTests] = useState([]);

  const fileInputRef = useRef(null);

  // Fetch Categories for selection
  useEffect(() => {
    if (isOpen && categories.length === 0) {
      const fetchCategories = async () => {
        try {
          const querySnapshot = await getDocs(collection(db, "tryoutSettings/master/jenisCat"));
          const catList = querySnapshot.docs.map(doc => ({
            id: doc.id,
            name: doc.data().name,
            slug: doc.data().slug,
            jenisTests: doc.data().jenisTests || []
          }));
          setCategories(catList);
        } catch (error) {
          console.error("Error fetching jenis CAT:", error);
        }
      };
      fetchCategories();
    }
  }, [isOpen]);

  // Load Master Jenis Tests when category is selected
  useEffect(() => {
    if (selectedCategoryId) {
      const selectedCat = categories.find(c => c.id === selectedCategoryId);
      if (selectedCat) {
        setMasterJenisTests(selectedCat.jenisTests || []);
      }
    }
  }, [selectedCategoryId, categories]);

  const handleDownloadTemplate = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Konfigurasi
    const wsConfigData = [
      ["Nama Tryout", "Tryout Simulasi Bulk Import"],
      [],
      ["Kode Jenis Tes", "Nama Jenis Tes", "Tipe Penilaian", "Durasi Menit", "Kode Subtes", "Nama Subtes"],
      ["TKP", "Tes Karakteristik Pribadi", "weighted", "10", "", ""],
      ["TIU", "Tes Intelegensia Umum", "binary", "15", "BHS", "Bahasa"],
      ["TIU", "Tes Intelegensia Umum", "binary", "15", "HTN", "Hitungan"],
    ];
    const wsConfig = XLSX.utils.aoa_to_sheet(wsConfigData);
    XLSX.utils.book_append_sheet(wb, wsConfig, "Konfigurasi");

    // Sheet 2: Soal
    const wsSoalData = [
      ["Nama Paket", "Kode Jenis Tes", "Kode Subtes", "Pertanyaan", "Link Gambar Soal", "Opsi A", "Link Gambar Opsi A", "Opsi B", "Link Gambar Opsi B", "Opsi C", "Link Gambar Opsi C", "Opsi D", "Link Gambar Opsi D", "Opsi E", "Link Gambar Opsi E", "Kunci Jawaban", "Bobot A", "Bobot B", "Bobot C", "Bobot D", "Bobot E", "Pembahasan"],
      ["Paket 1", "TKP", "", "Pertanyaan TKP Contoh?", "", "A", "", "B", "", "C", "", "D", "", "E", "", "", "1", "2", "3", "4", "5", "Pembahasan TKP"],
      ["Paket 1", "TIU", "BHS", "Pertanyaan TIU Bahasa?", "", "A", "", "B", "", "C", "", "D", "", "E", "", "A", "", "", "", "", "", "Pembahasan TIU"],
      ["Paket 2", "TKP", "", "Pertanyaan TKP Paket 2?", "", "A", "", "B", "", "C", "", "D", "", "E", "", "", "5", "4", "3", "2", "1", "Pembahasan TKP P2"],
    ];
    const wsSoal = XLSX.utils.aoa_to_sheet(wsSoalData);
    XLSX.utils.book_append_sheet(wb, wsSoal, "Soal");

    XLSX.writeFile(wb, "Template_Bulk_Import_Tryout.xlsx");
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith(".xlsx") && !selectedFile.name.endsWith(".xls")) {
        showError({ title: "Format Salah", text: "Gunakan file Excel (.xlsx atau .xls)" });
        setFile(null);
        return;
      }
      setFile(selectedFile);
    }
  };

  const parseExcel = async () => {
    if (!file || !selectedCategoryId) return;
    
    try {
      showLoading({ title: "Membaca File...", text: "Memproses data Excel" });
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      
      const configSheet = workbook.Sheets["Konfigurasi"];
      const soalSheet = workbook.Sheets["Soal"];

      if (!configSheet || !soalSheet) {
        throw new Error("File harus memiliki sheet 'Konfigurasi' dan 'Soal'.");
      }

      // Parse Config
      const configRaw = XLSX.utils.sheet_to_json(configSheet, { header: 1 });
      const tryoutName = configRaw[0]?.[1] || "Tryout Import";
      
      const jenisTestsList = [];
      // Row 3 is header (index 2), Row 4 starts data
      for (let i = 3; i < configRaw.length; i++) {
        const row = configRaw[i];
        if (!row || !row[0]) continue;
        
        const kode = String(row[0]).trim();
        const nama = String(row[1] || kode).trim();
        const tipe = String(row[2] || "binary").trim().toLowerCase();
        const durasi = parseInt(row[3]) || 30;
        const kodeSubtes = row[4] ? String(row[4]).trim() : null;
        const namaSubtes = row[5] ? String(row[5]).trim() : null;

        let existingJt = jenisTestsList.find(jt => jt.code === kode);
        if (!existingJt) {
          existingJt = {
            id: `jt_${kode.toLowerCase()}_${Math.random().toString(36).substring(2,6)}`,
            code: kode,
            name: nama,
            scoringType: tipe,
            durationMinutes: durasi,
            hasSubtests: false,
            subtests: []
          };
          jenisTestsList.push(existingJt);
        }

        if (kodeSubtes) {
          existingJt.hasSubtests = true;
          existingJt.subtests.push({
            id: `st_${kodeSubtes.toLowerCase()}_${Math.random().toString(36).substring(2,6)}`,
            code: kodeSubtes,
            name: namaSubtes || kodeSubtes,
            durationMinutes: durasi
          });
        }
      }

      // Parse Soal
      const soalRaw = XLSX.utils.sheet_to_json(soalSheet, { defval: "" });
      const paketsMap = new Map();
      const questionsList = [];

      for (let i = 0; i < soalRaw.length; i++) {
        const row = soalRaw[i];
        const paketName = String(row["Nama Paket"] || "").trim();
        if (!paketName || !row["Pertanyaan"]) continue;

        if (!paketsMap.has(paketName)) {
          paketsMap.set(paketName, {
            id: `paket_${Math.random().toString(36).substring(2,8)}`,
            name: paketName
          });
        }

        const kodeJT = String(row["Kode Jenis Tes"] || "").trim();
        const kodeST = String(row["Kode Subtes"] || "").trim();
        
        let jtId = null;
        let stId = null;
        let scoringType = "binary";

        const jt = jenisTestsList.find(j => j.code === kodeJT);
        if (jt) {
          jtId = jt.id;
          scoringType = jt.scoringType;
          if (kodeST) {
            const st = jt.subtests.find(s => s.code === kodeST);
            if (st) stId = st.id;
          }
        }

        const convertLetterToIndex = (letter) => {
          if (!letter) return null;
          const map = { A: 0, B: 1, C: 2, D: 3, E: 4 };
          return map[String(letter).toUpperCase().trim()] ?? null;
        };

        const options = [
          { text: String(row["Opsi A"] || "").trim(), externalUrl: row["Link Gambar Opsi A"] || null },
          { text: String(row["Opsi B"] || "").trim(), externalUrl: row["Link Gambar Opsi B"] || null },
          { text: String(row["Opsi C"] || "").trim(), externalUrl: row["Link Gambar Opsi C"] || null },
          { text: String(row["Opsi D"] || "").trim(), externalUrl: row["Link Gambar Opsi D"] || null },
          { text: String(row["Opsi E"] || "").trim(), externalUrl: row["Link Gambar Opsi E"] || null }
        ];

        let correctIndex = null;
        let weightedScores = null;

        if (scoringType === "binary" || scoringType === "penalty") {
          correctIndex = convertLetterToIndex(row["Kunci Jawaban"]);
        } else {
          weightedScores = [
            Number(row["Bobot A"]) || 0,
            Number(row["Bobot B"]) || 0,
            Number(row["Bobot C"]) || 0,
            Number(row["Bobot D"]) || 0,
            Number(row["Bobot E"]) || 0
          ];
        }

        questionsList.push({
          paketName,
          kodeJT,
          kodeST,
          jenisTestId: jtId,
          subtestId: stId,
          text: String(row["Pertanyaan"]).trim(),
          externalQuestionImage: row["Link Gambar Soal"] || null,
          options,
          correctIndex,
          weightedScores,
          scoringType,
          explanation: String(row["Pembahasan"] || "").trim()
        });
      }

      setParsedData({
        tryoutName,
        jenisTests: jenisTestsList,
        pakets: Array.from(paketsMap.values()),
        questions: questionsList
      });

      Swal.close();
      setStep('mapping');

    } catch (err) {
      Swal.close();
      showError({ title: "Gagal Parsing", text: err.message });
    }
  };

  const executeImport = async () => {
    try {
      // Tutup modal agar layar fokus ke progress loading Swal
      onClose();
      
      let isMinimized = false;

      const fireSwal = (text) => {
        if (isMinimized) {
          Swal.fire({
            title: "Mengunggah Soal...",
            html: `
              <div class="flex items-center justify-between gap-3 mt-1">
                <div id="swal-progress-text" class="text-xs font-medium text-slate-500 flex-1">${text}</div>
                <button id="swal-expand-btn" class="w-7 h-7 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors shrink-0" title="Perbesar">
                  <span class="material-symbols-outlined text-[16px]">open_in_full</span>
                </button>
              </div>
            `,
            toast: true,
            position: 'bottom-end',
            showConfirmButton: false,
            customClass: {
              popup: '!rounded-xl !shadow-lg !border !border-slate-200 !bg-white/95 !backdrop-blur-md !p-4 !mb-6 !mr-6 w-80 !z-[100000]',
              title: '!text-slate-800 !font-extrabold !text-sm mb-0',
            },
            didOpen: () => {
              Swal.showLoading();
              const expandBtn = document.getElementById('swal-expand-btn');
              if (expandBtn) {
                expandBtn.onclick = () => {
                  isMinimized = false;
                  const currentText = document.getElementById('swal-progress-text')?.innerHTML || text;
                  Swal.close();
                  fireSwal(currentText);
                };
              }
            }
          });
        } else {
          Swal.fire({
            title: "Membangun Tryout",
            html: `
              <button id="swal-minimize-btn" class="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors" title="Minimize ke pojok">
                <span class="material-symbols-outlined text-[20px]">remove</span>
              </button>
              <div id="swal-progress-text" class="text-sm text-slate-500 mb-2 mt-2">${text}</div>
            `,
            allowOutsideClick: false,
            showConfirmButton: false,
            customClass: {
              container: '!z-[100000]',
              popup: '!rounded-2xl !shadow-2xl !border !border-white/60 !backdrop-blur-md !bg-white/90 !font-sans',
              title: '!text-slate-800 !font-extrabold !text-lg',
            },
            didOpen: () => {
              Swal.showLoading();
              const btn = document.getElementById('swal-minimize-btn');
              if (btn) {
                btn.onclick = () => {
                  isMinimized = true;
                  const currentText = document.getElementById('swal-progress-text')?.innerHTML || text;
                  Swal.close();
                  fireSwal(currentText);
                };
              }
            }
          });
        }
      };

      fireSwal("Tunggu sebentar...");
      
      const selectedCat = categories.find(c => c.id === selectedCategoryId);
      if (!selectedCat) throw new Error("Kategori tidak valid");

      // 1. Check if we need to update Master Jenis CAT
      const newMasterTests = [...masterJenisTests];
      let masterUpdated = false;

      parsedData.jenisTests.forEach(jt => {
        const existing = newMasterTests.find(m => m.code === jt.code);
        if (!existing) {
          newMasterTests.push({
            id: jt.id,
            code: jt.code,
            name: jt.name,
            scoringType: jt.scoringType,
            hasSubtests: jt.hasSubtests,
            subtests: jt.subtests.map(st => ({
              id: st.id,
              code: st.code,
              name: st.name
            }))
          });
          masterUpdated = true;
        } else {
          // If exists, map the ID to the existing master ID so we don't duplicate
          jt.id = existing.id;
        }
      });

      if (masterUpdated) {
        await updateDoc(doc(db, "tryoutSettings/master/jenisCat", selectedCategoryId), {
          jenisTests: newMasterTests
        });
      }

      // 2. Create Tryout
      const tryoutSlug = parsedData.tryoutName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      const tryoutId = `to_${tryoutSlug}_${Math.random().toString(36).substring(2, 6)}`;
      
      const tryoutDoc = {
        name: parsedData.tryoutName,
        categoryId: selectedCategoryId,
        categoryName: selectedCat.name,
        categorySlug: selectedCat.slug,
        status: "offline",
        totalQuestions: parsedData.questions.length,
        jenisTests: parsedData.jenisTests.map((jt, idx) => ({
          ...jt,
          order: idx + 1
        })),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(db, "tryouts", tryoutId), tryoutDoc);

      // 3. Create Pakets
      for (const paket of parsedData.pakets) {
        const packetQuestions = parsedData.questions.filter(q => q.paketName === paket.name);
        const totalQuestions = packetQuestions.length;
        const subtestCounts = {};

        packetQuestions.forEach(q => {
           let resolvedJtId = q.jenisTestId;
           let resolvedStId = q.subtestId;
           const mappedJt = parsedData.jenisTests.find(jt => jt.code === q.kodeJT);
           if (mappedJt) {
             resolvedJtId = mappedJt.id;
             if (q.kodeST) {
               const mappedSt = mappedJt.subtests?.find(st => st.code === q.kodeST);
               if (mappedSt) resolvedStId = mappedSt.id;
             }
           }
           
           const key = resolvedStId || resolvedJtId;
           if (key) {
             subtestCounts[key] = (subtestCounts[key] || 0) + 1;
           }
        });

        await setDoc(doc(db, "tryouts", tryoutId, "pakets", paket.id), {
          name: paket.name,
          totalQuestions,
          subtestCounts,
          createdAt: serverTimestamp()
        });
      }

      // 4. Helper Upload
      const uploadedImageMap = new Map();
      const downloadAndUpload = async (externalUrl, folderPath) => {
        if (!externalUrl || String(externalUrl).trim() === "") return null;
        let cleanUrl = String(externalUrl).trim();
        if (cleanUrl.includes('drive.google.com')) {
          let fileId = "";
          if (cleanUrl.includes('id=')) fileId = cleanUrl.split('id=')[1].split('&')[0];
          else if (cleanUrl.includes('/file/d/')) fileId = cleanUrl.split('/file/d/')[1].split('/')[0];
          if (fileId) cleanUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
        }
        if (uploadedImageMap.has(cleanUrl)) return uploadedImageMap.get(cleanUrl);
        try {
          const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(cleanUrl)}&_t=${Date.now()}`;
          const response = await fetch(proxyUrl, { cache: 'no-store' });
          if (!response.ok) throw new Error();
          const blob = await response.blob();
          const filename = `import_${Date.now()}_${Math.random().toString(36).substring(7)}.png`;
          const storageRef = ref(storage, `${folderPath}/${filename}`);
          await uploadBytes(storageRef, blob);
          const finalUrl = await getDownloadURL(storageRef);
          uploadedImageMap.set(cleanUrl, finalUrl);
          return finalUrl;
        } catch { return null; }
      };

      // 5. Process Questions
      const batchId = `bulk_${Date.now()}`;
      let successCount = 0;

      const processQuestion = async (q, index) => {
        const paket = parsedData.pakets.find(p => p.name === q.paketName);
        if (!paket) return;

        const imageUploadTasks = [];
        if (q.externalQuestionImage) {
          imageUploadTasks.push((async () => {
            const url = await downloadAndUpload(q.externalQuestionImage, `questions/${tryoutId}/imported`);
            if (url) { q.images = [url]; q.hasImage = true; }
          })());
        }
        q.options.forEach((opt, i) => {
          if (opt.externalUrl) {
            imageUploadTasks.push((async () => {
              const url = await downloadAndUpload(opt.externalUrl, `questions/${tryoutId}/imported_opts`);
              if (url) q.options[i].imageUrl = url;
            })());
          }
        });

        if (imageUploadTasks.length > 0) await Promise.all(imageUploadTasks);

        q.options.forEach(opt => delete opt.externalUrl);
        delete q.externalQuestionImage;
        delete q.paketName;

        let resolvedJtId = q.jenisTestId;
        let resolvedStId = q.subtestId;
        const mappedJt = parsedData.jenisTests.find(jt => jt.code === q.kodeJT);
        if (mappedJt) {
          resolvedJtId = mappedJt.id;
          if (q.kodeST) {
            const mappedSt = mappedJt.subtests?.find(st => st.code === q.kodeST);
            if (mappedSt) resolvedStId = mappedSt.id;
          }
        }

        delete q.kodeJT;
        delete q.kodeST;

        const qId = `q_${Math.random().toString(36).substring(2, 10)}`;
        await setDoc(doc(db, "tryouts", tryoutId, "pakets", paket.id, "questions", qId), {
          ...q,
          jenisTestId: resolvedJtId,
          subtestId: resolvedStId,
          orderIndex: index + 1,
          importBatchId: batchId,
          createdAt: serverTimestamp()
        });

        successCount++;
        const pText = document.getElementById('swal-progress-text');
        if (pText) pText.innerHTML = `Memproses <b>${successCount}</b> dari ${parsedData.questions.length} soal...`;
      };

      // Chunks
      const chunkSize = 5;
      for (let i = 0; i < parsedData.questions.length; i += chunkSize) {
        const chunk = parsedData.questions.slice(i, i + chunkSize);
        await Promise.all(chunk.map((q, idx) => processQuestion(q, i + idx)));
      }

      Swal.close();
      await showSuccess({ title: "Selesai!", text: `Tryout berhasil dibuat beserta ${successCount} soal di ${parsedData.pakets.length} paket.` });
      
      onClose();
      router.push(`/admin/tryout/${tryoutId}?tab=questions`);
      
    } catch (err) {
      Swal.close();
      showError({ title: "Gagal Proses", text: err.message });
    }
  };

  const resetState = () => {
    setFile(null);
    setParsedData(null);
    setStep('upload');
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={() => { resetState(); onClose(); }} title="Bulk Import Tryout Program" maxWidth="max-w-4xl">
      {step === 'upload' && (
        <div className="space-y-6">
          <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100">
            <h4 className="font-bold text-primary mb-2">Panduan Bulk Import</h4>
            <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
              <li>Pilih Kategori (Jenis CAT) terlebih dahulu.</li>
              <li>Unduh template, isi data Konfigurasi (Jenis Tes/Waktu) dan Soal-soal.</li>
              <li>Pastikan &quot;Kode Jenis Tes&quot; di Sheet Konfigurasi dan Sheet Soal konsisten.</li>
              <li>Sistem akan otomatis merakit dokumen Tryout, Paket, dan mengunggah semua gambar secara paralel!</li>
            </ul>
            <div className="mt-4">
              <Button onClick={handleDownloadTemplate} variant="outline" className="bg-white text-primary border-primary/30 py-1.5 px-4 text-xs">
                <span className="material-symbols-outlined text-[16px] mr-2">download</span>
                Download Template Excel
              </Button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">1. Pilih Kategori Tryout (Jenis CAT)</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="glass-input w-full rounded-xl px-4 py-3"
            >
              <option value="" disabled>Pilih Kategori...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">2. Upload File Excel</label>
            <div 
              onClick={() => selectedCategoryId && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                !selectedCategoryId ? 'opacity-50 cursor-not-allowed bg-slate-50' : 
                file ? 'border-primary bg-blue-50/30 cursor-pointer' : 'border-slate-300 hover:bg-slate-50 cursor-pointer'
              }`}
            >
              <span className={`material-symbols-outlined text-4xl mb-2 ${file ? 'text-primary' : 'text-slate-400'}`}>
                {file ? 'task' : 'cloud_upload'}
              </span>
              <h4 className={`font-bold ${file ? 'text-primary' : 'text-slate-700'}`}>
                {file ? file.name : 'Klik untuk Memilih File'}
              </h4>
              <input type="file" accept=".xlsx, .xls" ref={fileInputRef} onChange={handleFileChange} className="hidden" disabled={!selectedCategoryId} />
            </div>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <Button variant="ghost" onClick={onClose}>Batal</Button>
            <Button variant="primary" disabled={!file || !selectedCategoryId} onClick={parseExcel}>
              Lanjut Validasi Data
            </Button>
          </div>
        </div>
      )}

      {step === 'mapping' && parsedData && (
        <div className="space-y-6">
          <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl border border-emerald-100 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider mb-1">Nama Tryout</p>
              <h3 className="text-lg font-black">{parsedData.tryoutName}</h3>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold uppercase tracking-wider mb-1">Ringkasan File</p>
              <p className="text-sm font-bold">{parsedData.pakets.length} Paket • {parsedData.questions.length} Soal</p>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">rule</span>
              Validasi Jenis Tes & Subtes
            </h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Kode</th>
                    <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Nama Jenis Tes / Subtes</th>
                    <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Sistem Penilaian</th>
                    <th className="p-3 text-[10px] font-black text-slate-400 uppercase">Status di Master</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedData.jenisTests.map((jt, i) => {
                    const isExisting = masterJenisTests.some(m => m.code === jt.code);
                    return (
                      <tr key={i} className={isExisting ? "" : "bg-amber-50/30"}>
                        <td className="p-3 text-xs font-bold text-slate-700">{jt.code}</td>
                        <td className="p-3">
                          <div className="text-sm font-semibold">{jt.name}</div>
                          {jt.hasSubtests && (
                            <div className="text-[10px] text-slate-500 mt-1">
                              Subtes: {jt.subtests.map(s => s.code).join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-xs uppercase text-slate-500">{jt.scoringType}</td>
                        <td className="p-3">
                          {isExisting ? (
                            <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-lg flex items-center w-max gap-1">
                              <span className="material-symbols-outlined text-[14px]">check_circle</span>
                              Tersedia
                            </span>
                          ) : (
                            <span className="px-2 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-lg flex items-center w-max gap-1">
                              <span className="material-symbols-outlined text-[14px]">add_circle</span>
                              Baru (Akan Dibuat)
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              *Jenis tes dengan status &quot;Baru&quot; akan otomatis didaftarkan ke dalam Master Jenis CAT <strong>{categories.find(c => c.id === selectedCategoryId)?.name}</strong> saat Anda memproses import.
            </p>
          </div>

          <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
            <Button variant="ghost" onClick={resetState}>Batal</Button>
            <Button variant="primary" className="shadow-lg shadow-primary/30" onClick={executeImport}>
              <span className="material-symbols-outlined mr-2">rocket_launch</span>
              Mulai Bangun Tryout
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
