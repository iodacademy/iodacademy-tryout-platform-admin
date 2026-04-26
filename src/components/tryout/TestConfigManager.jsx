"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { showToast, showError } from "@/lib/swal";

export default function TestConfigManager({ tryoutId, jenisTests: initialJenisTests, categoryId, initialScoringConfig, initialPenaltyConfig, initialMaxAttempts, initialPassingGradeConfig }) {
  const [config, setConfig] = useState(initialJenisTests || []);
  const [scoringConfig, setScoringConfig] = useState(initialScoringConfig || {});
  const [penaltyConfig, setPenaltyConfig] = useState(initialPenaltyConfig || {});
  const [passingGradeConfig, setPassingGradeConfig] = useState(initialPassingGradeConfig || {});
  const [maxAttempts, setMaxAttempts] = useState(initialMaxAttempts || 1);
  const [masterJenisTests, setMasterJenisTests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch Master Jenis CAT
  useEffect(() => {
    const fetchMasterData = async () => {
      if (!categoryId) return;
      try {
        const catRef = doc(db, "tryoutSettings/master/jenisCat", categoryId);
        const catSnap = await getDoc(catRef);
        if (catSnap.exists()) {
          const data = catSnap.data();
          setMasterJenisTests(data.jenisTests || []);
        }
      } catch (error) {
        console.error("Gagal mengambil master Jenis CAT:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMasterData();
  }, [categoryId]);

  const handleToggleInclude = (test) => {
    const isIncluded = config.some(c => c.id === test.id);
    if (isIncluded) {
      setConfig(config.filter(c => c.id !== test.id));
    } else {
      setConfig([...config, {
        id: test.id,
        name: test.name,
        code: test.code,
        hasSubtests: test.hasSubtests,
        scoringType: test.scoringType,
        subtests: test.subtests || [],
        durationMinutes: 60, // default duration
        order: config.length + 1
      }]);
    }
  };

  const handleDurationChange = (testId, value) => {
    const newConfig = [...config];
    const index = newConfig.findIndex(c => c.id === testId);
    if (index > -1) {
      newConfig[index].durationMinutes = parseInt(value) || 0;
      setConfig(newConfig);
    }
  };

  const handleScoreChange = (testId, field, value) => {
    setScoringConfig(prev => ({
      ...prev,
      [testId]: {
        ...(prev[testId] || { pointCorrect: 5, pointWrong: 0 }),
        [field]: parseFloat(value) || 0
      }
    }));
  };

  const handlePenaltyChange = (testId, field, value) => {
    setPenaltyConfig(prev => ({
      ...prev,
      [testId]: {
        ...(prev[testId] || { pointCorrect: 4, pointWrong: -1, pointUnanswered: 0 }),
        [field]: parseFloat(value) || 0
      }
    }));
  };

  const handlePGChange = (testId, field, value) => {
    setPassingGradeConfig(prev => ({
      ...prev,
      [testId]: {
        ...(prev[testId] || { enabled: false, value: 0, showToParticipant: false }),
        [field]: (field === 'enabled' || field === 'showToParticipant') ? value : parseFloat(value) || 0
      }
    }));
  };

  useEffect(() => {
    const handleSave = async (e) => {
      if (e.detail.tab === 'settings') { // This tab replaces 'subtests'
        try {
          // Validasi
          const hasZeroDuration = config.some(c => !c.durationMinutes || c.durationMinutes <= 0);
          if (config.length > 0 && hasZeroDuration) {
            return showError({ title: "Validasi Gagal", text: "Durasi pengerjaan minimal 1 menit untuk setiap Jenis Test." });
          }

          // Sort by order or just save as is
          const tryoutRef = doc(db, "tryouts", tryoutId);
          await updateDoc(tryoutRef, {
            jenisTests: config,
            scoringConfig,
            penaltyConfig,
            passingGradeConfig,
            maxAttempts,
            updatedAt: serverTimestamp()
          });
          showToast({ title: "Konfigurasi Tes berhasil disimpan", icon: "success" });
        } catch (error) {
          showError({ title: "Gagal Menyimpan", text: error.message });
        }
      }
    };
    window.addEventListener('trigger-save', handleSave);
    return () => window.removeEventListener('trigger-save', handleSave);
  }, [config, scoringConfig, penaltyConfig, passingGradeConfig, maxAttempts, tryoutId]);

  if (isLoading) {
    return <div className="p-8 text-center"><span className="material-symbols-outlined animate-spin text-primary">progress_activity</span></div>;
  }

  if (!categoryId) {
    return <div className="p-8 text-center text-slate-500 border border-dashed border-slate-300 rounded-lg">Silakan pilih Jenis CAT di tab Info Dasar terlebih dahulu.</div>;
  }

  const totalDuration = config.reduce((acc, curr) => acc + (parseInt(curr.durationMinutes) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-blue-50/50 p-4 rounded-lg border border-blue-100">
        <div>
          <h3 className="font-semibold text-primary">Konfigurasi Jenis Test & Waktu</h3>
          <p className="text-sm text-slate-600">Total {config.length} tes dipilih dengan {totalDuration} menit durasi pengerjaan.</p>
        </div>

        <div className="flex items-center gap-3 bg-white/60 p-2 rounded-lg border border-blue-200/50">
          <label className="text-xs font-bold text-slate-600">Batas Percobaan:</label>
          <div className="flex items-center gap-2">
            <input 
              type="number" 
              min="1"
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(parseInt(e.target.value) || 1)}
              className="glass-input w-16 text-center rounded-md px-2 py-1 text-sm font-bold text-primary"
            />
            <span className="text-[10px] font-bold text-slate-400 uppercase">Kali</span>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {masterJenisTests.length === 0 ? (
          <div className="text-center p-8 border border-dashed border-slate-300 rounded-lg text-slate-500">
            Belum ada Jenis Test di Master Data untuk CAT ini.
          </div>
        ) : (
          masterJenisTests.map((test, index) => {
            const isIncluded = config.some(c => c.id === test.id);
            const testConfig = config.find(c => c.id === test.id);

            return (
              <div key={test.id} className={`flex flex-col sm:flex-row gap-4 items-start sm:items-center p-4 rounded-lg border transition-colors ${isIncluded ? 'bg-white/60 border-primary/40 shadow-sm' : 'bg-slate-50/50 border-slate-200 opacity-60'}`}>
                
                <div className="flex items-center gap-3">
                  <div className="relative flex items-center cursor-pointer" onClick={() => handleToggleInclude(test)}>
                    <input type="checkbox" className="sr-only" checked={isIncluded} readOnly />
                    <div className={`w-12 h-6 rounded-full transition-colors ${isIncluded ? 'bg-primary' : 'bg-slate-300'}`}></div>
                    <div className={`absolute w-5 h-5 rounded-full bg-white shadow top-0.5 transition-transform ${isIncluded ? 'translate-x-6' : 'translate-x-0.5'}`}></div>
                  </div>
                </div>

                <div className="flex-1 w-full pl-2">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h4 className="text-sm font-bold text-slate-700 leading-tight">{test.name}</h4>
                    <Badge variant="neutral" className="text-[9px] py-0 px-1.5 h-4 flex items-center">{test.code}</Badge>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-xs text-slate-500">{test.hasSubtests ? `${test.subtests?.length || 0} Subtest` : 'Tanpa Subtest'}</span>
                    <span className="text-xs text-slate-300">•</span>
                    <span className="text-xs text-slate-500">{test.scoringType === 'weighted' ? 'Bobot' : 'Binary'}</span>
                  </div>
                </div>

                {isIncluded && (
                  <div className="flex flex-col sm:flex-row gap-4 items-end animate-in fade-in slide-in-from-right-4">
                    {/* Durasi */}
                    <div className="w-16">
                      <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5 ml-1 text-center">Durasi</label>
                      <div className="relative">
                        <input 
                          type="number" 
                          value={testConfig?.durationMinutes || ''}
                          onChange={(e) => handleDurationChange(test.id, e.target.value)}
                          className="glass-input w-full rounded-md px-1 py-1 text-[11px] text-center font-bold text-primary border-primary/20"
                        />
                        <span className="absolute right-1 top-1.5 text-[8px] font-bold text-slate-400">m</span>
                      </div>
                    </div>

                    {/* Scoring Config per Type */}
                    {test.scoringType === 'penalty' ? (
                      <div className="flex gap-1.5 bg-amber-50/50 p-1 rounded-lg border border-amber-100">
                        <div className="w-12">
                          <label className="block text-[8px] font-bold text-amber-600 uppercase mb-0.5 text-center">Benar</label>
                          <input type="number" value={penaltyConfig[test.id]?.pointCorrect ?? 4} onChange={(e) => handlePenaltyChange(test.id, 'pointCorrect', e.target.value)} className="glass-input w-full rounded-md px-0.5 py-0.5 text-[10px] text-center font-bold" />
                        </div>
                        <div className="w-12">
                          <label className="block text-[8px] font-bold text-red-600 uppercase mb-0.5 text-center">Salah</label>
                          <input type="number" value={penaltyConfig[test.id]?.pointWrong ?? -1} onChange={(e) => handlePenaltyChange(test.id, 'pointWrong', e.target.value)} className="glass-input w-full rounded-md px-0.5 py-0.5 text-[10px] text-center font-bold text-red-500" />
                        </div>
                        <div className="w-12">
                          <label className="block text-[8px] font-bold text-slate-500 uppercase mb-0.5 text-center">Ksg</label>
                          <input type="number" value={penaltyConfig[test.id]?.pointUnanswered ?? 0} onChange={(e) => handlePenaltyChange(test.id, 'pointUnanswered', e.target.value)} className="glass-input w-full rounded-md px-0.5 py-0.5 text-[10px] text-center font-bold" />
                        </div>
                      </div>
                    ) : test.scoringType === 'weighted' ? (
                      <div className="bg-blue-50/50 px-2 py-1.5 rounded-lg border border-blue-100 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[12px] text-blue-500">info</span>
                        <span className="text-[9px] font-bold text-blue-600 uppercase">Bobot Per Soal</span>
                      </div>
                    ) : (
                      <div className="flex gap-1.5 bg-emerald-50/50 p-1 rounded-lg border border-emerald-100">
                        <div className="w-12">
                          <label className="block text-[8px] font-bold text-emerald-600 uppercase mb-0.5 text-center">Benar</label>
                          <input type="number" value={scoringConfig[test.id]?.pointCorrect ?? 5} onChange={(e) => handleScoreChange(test.id, 'pointCorrect', e.target.value)} className="glass-input w-full rounded-md px-0.5 py-0.5 text-[10px] text-center font-bold text-emerald-600" />
                        </div>
                        <div className="w-12">
                          <label className="block text-[8px] font-bold text-slate-500 uppercase mb-0.5 text-center">Salah</label>
                          <input type="number" value={scoringConfig[test.id]?.pointWrong ?? 0} onChange={(e) => handleScoreChange(test.id, 'pointWrong', e.target.value)} className="glass-input w-full rounded-md px-0.5 py-0.5 text-[10px] text-center font-bold" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Passing Grade Section (Di bawah baris tes utama) */}
                {isIncluded && (
                  <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-6 animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex items-center cursor-pointer" onClick={() => handlePGChange(test.id, 'enabled', !(passingGradeConfig[test.id]?.enabled ?? test.passingGradeEnabled))}>
                        <input type="checkbox" className="sr-only" checked={passingGradeConfig[test.id]?.enabled ?? test.passingGradeEnabled} readOnly />
                      <div className={`w-8 h-4 rounded-full transition-colors ${(passingGradeConfig[test.id]?.enabled ?? test.passingGradeEnabled) ? 'bg-primary' : 'bg-slate-200'}`}></div>
                      <div className={`absolute w-3 h-3 rounded-full bg-white shadow top-0.5 transition-transform ${(passingGradeConfig[test.id]?.enabled ?? test.passingGradeEnabled) ? 'translate-x-4.5' : 'translate-x-0.5'}`}></div>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">PG</span>
                  </div>

                  {(passingGradeConfig[test.id]?.enabled ?? test.passingGradeEnabled) && (
                    <>
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Nilai Batas:</label>
                        <input 
                          type="number" 
                          value={passingGradeConfig[test.id]?.value ?? test.passingGradeValue ?? 0}
                          onChange={(e) => handlePGChange(test.id, 'value', e.target.value)}
                          className="glass-input w-16 rounded-md px-1 py-1 text-[11px] font-black text-center text-primary"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input 
                          type="checkbox" 
                          checked={passingGradeConfig[test.id]?.showToParticipant ?? test.passingGradeVisible}
                          onChange={(e) => handlePGChange(test.id, 'showToParticipant', e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-primary focus:ring-primary/20"
                        />
                        <span className="text-[11px] font-bold text-slate-500">Tampilkan ke Peserta</span>
                      </div>
                      <div className="text-[10px] italic text-slate-400 ml-auto">
                        {passingGradeConfig[test.id] ? '(Custom Override)' : '(Menggunakan Default Master)'}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
    </div>
  );
}
