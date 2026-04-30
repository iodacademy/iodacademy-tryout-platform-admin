"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { doc, onSnapshot, collection, query, orderBy, writeBatch, serverTimestamp, addDoc, setDoc, getDoc, deleteDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import TryoutForm from "@/components/tryout/TryoutForm";
import TestConfigManager from "@/components/tryout/TestConfigManager";
import TryoutSettings from "@/components/tryout/TryoutSettings";
import QuestionList from "@/components/questions/QuestionList";
import TestNavigator from "@/components/questions/TestNavigator";
import QuestionForm from "@/components/questions/QuestionForm";
import ImportExcelModal from "@/components/questions/ImportExcelModal";
import PacketSelector from "@/components/questions/PacketSelector";
import TryoutParticipants from "@/components/tryout/TryoutParticipants";
import TryoutResultsAdmin from "@/components/tryout/TryoutResultsAdmin";
import Badge from "@/components/ui/Badge";
import Swal, { showToast, showError, showSuccess, showLoading } from "@/lib/swal";
import FloatingActions from "@/components/ui/FloatingActions";

export default function EditTryoutPage({ params }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab') || 'info';
  const paketIdFromUrl = searchParams.get('paketId');
  
  const [tryout, setTryout] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // === Paket state ===
  const [selectedPaket, setSelectedPaket] = useState(null); 

  // Fetch Tryout Data
  useEffect(() => {
    if (!params.tryoutId) return;
    
    const tryoutRef = doc(db, "tryouts", params.tryoutId);
    const unsubscribeTryout = onSnapshot(tryoutRef, (docSnap) => {
      if (docSnap.exists()) {
        setTryout({ id: docSnap.id, ...docSnap.data() });
      }
      setIsLoading(false);
    });

    return () => unsubscribeTryout();
  }, [params.tryoutId]);

  // Sync selectedPaket with URL paketId
  useEffect(() => {
    if (paketIdFromUrl && params.tryoutId) {
      const fetchPaket = async () => {
        const pDoc = await getDoc(doc(db, "tryouts", params.tryoutId, "pakets", paketIdFromUrl));
        if (pDoc.exists()) {
          setSelectedPaket({ id: pDoc.id, ...pDoc.data() });
        }
      };
      fetchPaket();
    } else {
      setSelectedPaket(null);
    }
  }, [paketIdFromUrl, params.tryoutId]);

  // Listen to questions scoped to selected paket
  useEffect(() => {
    if (!params.tryoutId || !selectedPaket) {
      setQuestions([]);
      return;
    }

    const questionsRef = collection(
      db, "tryouts", params.tryoutId, "pakets", selectedPaket.id, "questions"
    );
    const unsubscribeQuestions = onSnapshot(questionsRef, (snap) => {
      const qList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      qList.sort((a, b) => {
        const valA = a.orderIndex !== undefined ? a.orderIndex : (a.order !== undefined ? a.order : 0);
        const valB = b.orderIndex !== undefined ? b.orderIndex : (b.order !== undefined ? b.order : 0);
        return valA - valB;
      });
      setQuestions(qList);
    });

    return () => unsubscribeQuestions();
  }, [params.tryoutId, selectedPaket]);

  const [activeScope, setActiveScope] = useState({
    jenisTestId: searchParams.get('jenisTestId') || null,
    subtestId: searchParams.get('subtestId') || null
  });

  // Sync state with URL changes (back/forward or initial load)
  useEffect(() => {
    const jId = searchParams.get('jenisTestId');
    const sId = searchParams.get('subtestId');
    
    if (jId !== activeScope.jenisTestId || sId !== activeScope.subtestId) {
      setActiveScope({
        jenisTestId: jId,
        subtestId: sId
      });
    }

    // AUTO-FILL URL: Jika ada paket tapi belum ada subtest di URL
    if (paketIdFromUrl && !jId && tryout?.jenisTests?.length > 0) {
      const firstJT = tryout.jenisTests[0];
      const firstST = firstJT.hasSubtests && firstJT.subtests?.length > 0 ? firstJT.subtests[0].id : null;
      
      const params = new URLSearchParams(window.location.search);
      params.set('jenisTestId', firstJT.id);
      if (firstST) params.set('subtestId', firstST);
      router.replace(`${window.location.pathname}?${params.toString()}`);
    }
  }, [searchParams, tryout, paketIdFromUrl]);

  // Initialize activeScope once tryout data is loaded
  useEffect(() => {
    if (tryout?.jenisTests?.length > 0 && !activeScope.jenisTestId) {
      const firstTest = tryout.jenisTests[0];
      setActiveScope({
        jenisTestId: firstTest.id,
        subtestId: firstTest.hasSubtests && firstTest.subtests?.length > 0 ? firstTest.subtests[0].id : null
      });
    }
  }, [tryout, activeScope.jenisTestId]);
  const handleBulkDelete = async (selectedIds) => {
    const confirm = await Swal.fire({
      title: 'Hapus Massal?',
      text: `Apakah Anda yakin ingin menghapus ${selectedIds.length} soal terpilih? Tindakan ini juga akan menghapus gambar terkait dari server dan tidak dapat dibatalkan.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Hapus Semua',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#ef4444'
    });

    if (!confirm.isConfirmed) return;

    try {
      showLoading({ 
        title: "Menghapus Soal", 
        text: `Membersihkan <b>0</b> dari ${selectedIds.length} soal...` 
      });

      let deleteCount = 0;

      const deleteImageFromStorage = async (url) => {
        if (!url || !url.includes("firebasestorage.googleapis.com")) return;
        try {
          const imageRef = ref(storage, url);
          await deleteObject(imageRef);
        } catch (err) {
          console.warn("Gagal menghapus gambar dari storage:", url, err);
        }
      };

      const processSingleDelete = async (id) => {
        const q = questions.find(item => item.id === id);
        if (!q) return;

        // Kumpulkan semua link gambar untuk dihapus paralel
        const storageLinks = [];
        if (q.images) q.images.forEach(url => storageLinks.push(url));
        if (q.options) q.options.forEach(opt => { if (opt.image) storageLinks.push(opt.image); if (opt.imageUrl) storageLinks.push(opt.imageUrl); });

        // Hapus gambar secara paralel
        await Promise.all(storageLinks.map(url => deleteImageFromStorage(url)));

        // Hapus dokumen Firestore
        await deleteDoc(doc(db, "tryouts", tryout.id, "pakets", selectedPaket.id, "questions", id));
        
        deleteCount++;
        const html = Swal.getHtmlContainer();
        if (html) {
          html.innerHTML = `Membersihkan <b>${deleteCount}</b> dari ${selectedIds.length} soal...`;
        }
      };

      // Proses per chunk (10 soal sekaligus)
      const chunkSize = 10;
      for (let i = 0; i < selectedIds.length; i += chunkSize) {
        const chunk = selectedIds.slice(i, i + chunkSize);
        await Promise.all(chunk.map(id => processSingleDelete(id)));
      }

      Swal.close();
      showSuccess({ title: "Penghapusan Berhasil", text: `Berhasil menghapus ${deleteCount} soal beserta file gambarnya.` });
      if (activeQuestionId && selectedIds.includes(activeQuestionId)) setActiveQuestionId(null);
    } catch (err) {
      Swal.close();
      showError({ title: "Gagal Menghapus", text: err.message });
    }
  };

  const [activeQuestionId, setActiveQuestionId] = useState(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const handleImportSoal = async (importedQuestions) => {
    try {
      showLoading({ 
        title: "Sedang Mengimport", 
        text: `Memproses <b>0</b> dari ${importedQuestions.length} soal...` 
      });
      if (!selectedPaket) throw new Error("Tidak ada paket yang dipilih. Pilih paket soal terlebih dahulu.");
      const questionsRef = collection(db, "tryouts", tryout.id, "pakets", selectedPaket.id, "questions");
      
      // Peta untuk menyimpan URL gambar yang sudah diupload agar tidak duplikat
      const uploadedImageMap = new Map();

      // Helper untuk download & re-upload (Skenario B via Internal API)
      const downloadAndUpload = async (externalUrl, folderPath) => {
        if (!externalUrl || String(externalUrl).trim() === "") return null;
        
        let cleanUrl = String(externalUrl).trim();

        // AUTO-CONVERT GOOGLE DRIVE LINKS
        // Mengubah link preview/open menjadi direct download link
        if (cleanUrl.includes('drive.google.com')) {
          let fileId = "";
          if (cleanUrl.includes('id=')) {
            fileId = cleanUrl.split('id=')[1].split('&')[0];
          } else if (cleanUrl.includes('/file/d/')) {
            fileId = cleanUrl.split('/file/d/')[1].split('/')[0];
          }
          
          if (fileId) {
            cleanUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
          }
        }

        if (uploadedImageMap.has(cleanUrl)) {
          return uploadedImageMap.get(cleanUrl); // Reuse existing upload
        }

        try {
          // Tambahkan timestamp di proxyUrl untuk mencegah caching agresif Next.js
          const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(cleanUrl)}&_t=${Date.now()}`;
          const response = await fetch(proxyUrl, { cache: 'no-store' });
          
          if (!response.ok) throw new Error(`Gagal mengambil gambar (Status: ${response.status})`);
          
          const blob = await response.blob();
          const filename = `import_${Date.now()}_${Math.random().toString(36).substring(7)}.png`;
          const storageRef = ref(storage, `${folderPath}/${filename}`);
          
          await uploadBytes(storageRef, blob);
          const finalUrl = await getDownloadURL(storageRef);
          
          uploadedImageMap.set(cleanUrl, finalUrl);
          return finalUrl;
        } catch (err) {
          console.warn("Gagal download/upload gambar eksternal:", cleanUrl, err);
          return null;
        }
      };

      // Hitung urutan terakhir
      const currentScopeQuestions = questions.filter(q => {
        if (activeScope.subtestId) return q.subtestId === activeScope.subtestId && q.jenisTestId === activeScope.jenisTestId;
        return q.jenisTestId === activeScope.jenisTestId;
      });
      let nextOrder = currentScopeQuestions.length > 0 ? Math.max(...currentScopeQuestions.map(q => q.orderIndex || 0)) + 1 : 1;
      
      const batchId = `import_${Date.now()}`;
      let successCount = 0;
      let questionImageCount = 0;
      let optionImageCount = 0;

      // Helper untuk memproses satu soal
      const processSingleQuestion = async (q, indexInBatch) => {
        const qOrder = nextOrder + indexInBatch;
        
        // Deep copy per soal
        const processedQuestion = { 
          ...q, 
          images: [], 
          hasImage: false 
        };
        
        // 1 & 2. Proses Semua Gambar (Utama + Opsi) secara PARALEL dalam satu soal
        const imageUploadTasks = [];

        // Task Gambar Utama
        if (q.externalQuestionImage && String(q.externalQuestionImage).trim() !== "") {
          imageUploadTasks.push((async () => {
            const storageUrl = await downloadAndUpload(q.externalQuestionImage, `questions/${tryout.id}/imported`);
            if (storageUrl) {
              processedQuestion.images = [storageUrl];
              processedQuestion.hasImage = true;
              questionImageCount++;
            }
          })());
        }

        // Task Gambar Opsi
        processedQuestion.options.forEach((opt, i) => {
          if (opt.externalUrl) {
            imageUploadTasks.push((async () => {
              const storageUrl = await downloadAndUpload(opt.externalUrl, `questions/${tryout.id}/imported_options`);
              if (storageUrl) {
                processedQuestion.options[i].imageUrl = storageUrl;
                optionImageCount++;
              }
              delete processedQuestion.options[i].externalUrl;
            })());
          }
        });

        // Tunggu semua gambar di soal ini selesai diupload bareng-bareng
        if (imageUploadTasks.length > 0) {
          await Promise.all(imageUploadTasks);
        }

        // Bersihkan externalUrl yang tersisa jika ada yang tidak diupload
        processedQuestion.options.forEach(opt => { if (opt.externalUrl) delete opt.externalUrl; });

        // Cari slug untuk ID
        let testSlug = 'general';
        const activeJenisTest = tryout?.jenisTests?.find(jt => jt.id === activeScope.jenisTestId);
        if (activeJenisTest) {
          const targetSubtestId = processedQuestion.subtestId || activeScope.subtestId;
          if (targetSubtestId) {
            const subtest = activeJenisTest.subtests?.find(s => s.id === targetSubtestId);
            if (subtest) {
              testSlug = (subtest.code || subtest.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
            }
          } else {
            testSlug = (activeJenisTest.code || activeJenisTest.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
          }
        }

        const randomStr = Math.random().toString(36).substring(2, 6);
        const customId = `q_${testSlug}_${qOrder}_${randomStr}`;

        const { externalQuestionImage, ...cleanQuestion } = processedQuestion;
        cleanQuestion.hasImage = (cleanQuestion.images && cleanQuestion.images.length > 0);

        // Simpan ke Firestore
        await setDoc(doc(db, "tryouts", tryout.id, "pakets", selectedPaket.id, "questions", customId), {
          ...cleanQuestion,
          jenisTestId: activeScope.jenisTestId,
          subtestId: processedQuestion.subtestId || activeScope.subtestId || null,
          orderIndex: qOrder,
          createdAt: serverTimestamp(),
          importBatchId: batchId
        });

        successCount++;
        // Update UI Progress
        const html = Swal.getHtmlContainer();
        if (html) {
          html.innerHTML = `Memproses <b>${successCount}</b> dari ${importedQuestions.length} soal...`;
        }
      };

      // Bagi soal ke dalam chunks (misal: 5 soal per cicilan)
      const chunkSize = 5;
      for (let i = 0; i < importedQuestions.length; i += chunkSize) {
        const chunk = importedQuestions.slice(i, i + chunkSize);
        // Jalankan chunk secara paralel
        await Promise.all(chunk.map((q, index) => processSingleQuestion(q, i + index)));
      }

      Swal.close();
      await showSuccess({ 
        title: "Import Berhasil!", 
        text: `Berhasil mengimport <b>${successCount}</b> soal secara paralel.<br/>${questionImageCount} gambar soal & ${optionImageCount} gambar opsi berhasil diunggah.`
      });

      // Navigasi otomatis ke subtest pertama dari soal yang baru diimport
      const firstImported = importedQuestions[0];
      if (firstImported) {
        const targetSubtestId = firstImported.subtestId || null;
        const targetJenisTestId = firstImported.jenisTestId || activeScope.jenisTestId;
        let navUrl = `/admin/tryout/${tryout.id}?tab=questions&paketId=${selectedPaket.id}&jenisTestId=${targetJenisTestId}`;
        if (targetSubtestId) navUrl += `&subtestId=${targetSubtestId}`;
        router.push(navUrl);
      }
    } catch (error) {
      Swal.close();
      console.error("Gagal import:", error);
      showError({ title: "Gagal menyimpan soal", text: error.message });
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)]">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl mb-4">progress_activity</span>
        <p className="text-slate-500">Memuat data tryout...</p>
      </div>
    );
  }

  if (!tryout) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)] text-center">
        <h2 className="text-2xl font-bold text-on-surface mb-2">Tryout Tidak Ditemukan</h2>
        <p className="text-slate-500 mb-6">Tryout yang Anda cari mungkin sudah dihapus atau tidak ada.</p>
        <Link href="/admin/tryout" className="btn-primary px-6 py-2 rounded-lg bg-primary text-white font-bold">
          Kembali ke Daftar Tryout
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: 'info',         label: 'Info',       icon: 'info'   },
    { id: 'settings',    label: 'Konfigurasi', icon: 'timer'  },
    { id: 'questions',   label: 'Soal',        icon: 'quiz'   },
    { id: 'participants',label: 'Peserta',      icon: 'group'  },
    { id: 'results',     label: 'Hasil',        icon: 'leaderboard' },
    { id: 'advanced',    label: 'Setting',     icon: 'settings' },
  ];

  const visibleTabs = tabs;

  return (
    <div className="flex flex-col h-screen max-h-screen overflow-hidden bg-slate-50 pt-2 px-4 pb-4 sm:px-6 sm:pb-6">
      <div className="glass-panel rounded-xl overflow-hidden flex flex-col flex-1 relative bg-white/40 shadow-xl border border-white/60">
        <div className="flex-1 relative overflow-hidden">
          {activeTab === 'info' && (
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 sm:p-8 pb-32">
              <h2 className="text-xl font-bold text-on-surface mb-6">Informasi Dasar Tryout</h2>
              <TryoutForm initialData={{...tryout}} isEdit={true} />
            </div>
          )}
          
          {activeTab === 'settings' && (
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 sm:p-8 pb-32">
              <TestConfigManager 
                tryoutId={tryout.id} 
                jenisTests={tryout.jenisTests} 
                categoryId={tryout.categoryId} 
                initialScoringConfig={tryout.scoringConfig}
                initialPenaltyConfig={tryout.penaltyConfig}
                initialMaxAttempts={tryout.maxAttempts}
                initialPassingGradeConfig={tryout.passingGradeConfig}
              />
            </div>
          )}

          {activeTab === 'questions' && (
            <>
              {(!tryout.jenisTests || tryout.jenisTests.length === 0) ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-slate-50/50 backdrop-blur-sm pr-12 lg:pr-14">
                  <div className="w-20 h-20 rounded-full bg-orange-100 flex items-center justify-center text-orange-500 mb-4 shadow-sm border border-orange-200">
                    <span className="material-symbols-outlined text-4xl">warning</span>
                  </div>
                  <h3 className="text-xl font-bold text-on-surface mb-2">Konfigurasi Tes Belum Lengkap</h3>
                  <p className="text-slate-600 max-w-md mb-6 text-sm">
                    Silakan tentukan minimal satu Jenis Test di tab <strong>Konfigurasi</strong> terlebih dahulu.
                  </p>
                  <Link 
                    href={`/admin/tryout/${tryout.id}?tab=settings`}
                    className="bg-primary text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg shadow-primary/20 hover:bg-primary-hover transition-all flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">timer</span>
                    Ke Konfigurasi Tes
                  </Link>
                </div>
              ) : !selectedPaket ? (
                /* ======== PACKET SELECTOR ======== */
                <div className="absolute inset-0 overflow-y-auto custom-scrollbar">
                  <PacketSelector
                    tryoutId={tryout.id}
                    onSelectPaket={(paket) => {
                      setSelectedPaket(paket);
                      setActiveQuestionId(null);
                      
                      const firstJenisTest = tryout.jenisTests?.[0];
                      const firstSubtestId = firstJenisTest?.hasSubtests && firstJenisTest?.subtests?.length > 0
                        ? firstJenisTest.subtests[0].id
                        : null;

                      const scope = {
                        jenisTestId: firstJenisTest?.id || null,
                        subtestId: firstSubtestId
                      };
                      setActiveScope(scope);

                      // Update URL agar TopBar langsung deteksi subtest pertama
                      const params = new URLSearchParams(window.location.search);
                      params.set('paketId', paket.id);
                      if (scope.jenisTestId) params.set('jenisTestId', scope.jenisTestId);
                      if (scope.subtestId) params.set('subtestId', scope.subtestId);
                      router.push(`${window.location.pathname}?${params.toString()}`);
                    }}
                  />
                </div>
              ) : (
                /* ======== QUESTION EDITOR (Packet Selected) ======== */
                <div className="absolute inset-0 flex flex-col bg-slate-50/30">
                  {/* (Navigation sudah pindah ke atas di Tab Bar) */}
                  
                  {/* 3-column layout */}
                  <div className="flex-1 flex flex-col lg:flex-row overflow-hidden pr-14 pt-4">
                    {/* Question List Sidebar (Left) */}
                    <div className="w-full lg:w-72 flex-shrink-0 lg:h-full overflow-hidden border-b lg:border-b-0 border-slate-200">
                      <QuestionList 
                        questions={questions}
                        jenisTests={tryout.jenisTests}
                        activeScope={activeScope}
                        activeQuestionId={activeQuestionId}
                        onSelectQuestion={setActiveQuestionId}
                        onOpenImport={() => setIsImportModalOpen(true)}
                        onBulkDelete={handleBulkDelete}
                      />
                    </div>
                    
                    {/* Question Editor (Middle) */}
                    <div className="flex-1 h-full overflow-hidden bg-white/30 backdrop-blur-sm shadow-inner relative z-10">
                      {activeQuestionId ? (() => {
                        const activeJenisTest = tryout.jenisTests?.find(t => t.id === activeScope.jenisTestId);
                        let activeTestSlug = 'general';
                        if (activeJenisTest) {
                          const subtest = activeScope.subtestId ? activeJenisTest.subtests?.find(s => s.id === activeScope.subtestId) : null;
                          if (subtest) {
                            activeTestSlug = (subtest.code || subtest.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
                          } else {
                            activeTestSlug = (activeJenisTest.code || activeJenisTest.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
                          }
                        }
                        return (
                          <QuestionForm 
                            tryoutId={tryout.id}
                            paketId={selectedPaket.id}
                            jenisTestId={activeScope.jenisTestId}
                            subtestId={activeScope.subtestId}
                            testSlug={activeTestSlug}
                            subtestScoringType={activeJenisTest?.scoringType || 'fixed'}
                            question={activeQuestionId === 'new' ? 'new' : questions.find(q => q.id === activeQuestionId)}
                            onSave={(data) => setActiveQuestionId(data?.id || null)}
                            onCancel={() => setActiveQuestionId(null)}
                          />
                        );
                      })() : (
                        <div className="flex flex-col items-center justify-center h-full text-center p-8">
                          <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center mb-6 shadow-inner">
                            <span className="material-symbols-outlined text-4xl text-slate-300">quiz</span>
                          </div>
                          <h3 className="text-xl font-bold text-on-surface mb-2">Pilih atau Buat Soal</h3>
                          <p className="text-slate-500 max-w-sm text-sm">
                            Pilih soal dari daftar di sebelah kiri, atau klik <strong className="text-primary">&quot;Buat Soal&quot;</strong> untuk menambahkan pertanyaan baru ke {selectedPaket.name}.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Test Navigator Sidebar (Right) */}
                    <TestNavigator 
                      jenisTests={tryout.jenisTests}
                      activeScope={activeScope}
                      onSelectScope={(scope) => {
                        setActiveScope(scope);
                        setActiveQuestionId(null);
                        // Update URL agar TopBar bisa baca subtest aktif
                        const params = new URLSearchParams(window.location.search);
                        if (scope.jenisTestId) params.set('jenisTestId', scope.jenisTestId);
                        if (scope.subtestId) params.set('subtestId', scope.subtestId);
                        else params.delete('subtestId');
                        router.push(`${window.location.pathname}?${params.toString()}`);
                      }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'participants' && (
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 sm:p-8 pb-32">
              <h2 className="text-xl font-bold text-on-surface mb-2">Peserta Tryout</h2>
              <p className="text-on-surface-variant mb-6 text-sm">Daftar siswa yang telah menukar Diamond untuk tryout ini.</p>
              <TryoutParticipants tryoutId={tryout.id} />
            </div>
          )}

          {activeTab === 'results' && (
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 sm:p-8 pb-32">
              <h2 className="text-xl font-bold text-on-surface mb-2">Hasil Pengerjaan Siswa</h2>
              <p className="text-on-surface-variant mb-6 text-sm">
                Rekap lengkap hasil tryout per peserta — jumlah percobaan, skor terbaik, dan detail setiap sesi.
                Klik baris peserta untuk melihat rincian per percobaan.
              </p>
              <TryoutResultsAdmin tryoutId={tryout.id} />
            </div>
          )}

          {activeTab === 'advanced' && (
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 sm:p-8 pb-32">
              <h2 className="text-xl font-bold text-on-surface mb-2">Pengaturan Lanjutan</h2>
              <p className="text-on-surface-variant mb-6 text-sm">Konfigurasikan visibilitas, akses paket, dan kriteria kelulusan tryout.</p>
              <TryoutSettings tryout={tryout} />
            </div>
          )}
        </div>
      </div>

      <FloatingActions 
        showDelete={activeTab === 'questions' && activeQuestionId && activeQuestionId !== 'new'}
        onSave={() => {
          const event = new CustomEvent('trigger-save', { detail: { tab: activeTab } });
          window.dispatchEvent(event);
        }} 
        onDelete={() => {
          if (window.confirm("Apakah Anda yakin ingin menghapus item ini?")) {
            const event = new CustomEvent('trigger-delete', { detail: { tab: activeTab } });
            window.dispatchEvent(event);
          }
        }}
      />

      <ImportExcelModal 
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSoal}
        activeJenisTest={tryout?.jenisTests?.find(t => t.id === activeScope.jenisTestId)}
      />
    </div>
  );
}
