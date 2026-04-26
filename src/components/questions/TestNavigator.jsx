"use client";

import { useState } from "react";

export default function TestNavigator({ 
  jenisTests, 
  activeScope, 
  onSelectScope 
}) {
  const [hoveredTest, setHoveredTest] = useState(null);

  // Helper to check if a test or subtest is currently active
  const isTestActive = (testId) => activeScope?.jenisTestId === testId;
  const isSubtestActive = (testId, subtestId) => activeScope?.jenisTestId === testId && activeScope?.subtestId === subtestId;

  // Sort jenisTests so the active one is always at the top
  const sortedJenisTests = [...(jenisTests || [])].sort((a, b) => {
    if (a.id === activeScope?.jenisTestId) return -1;
    if (b.id === activeScope?.jenisTestId) return 1;
    return 0;
  });

  return (
    <div className="absolute right-0 top-0 bottom-0 w-14 flex flex-col bg-white/40 border-l border-white/60 py-6 items-center gap-4 z-20 overflow-visible">
      {(!sortedJenisTests || sortedJenisTests.length === 0) ? null : (
        sortedJenisTests.map((test) => {
          const isActive = isTestActive(test.id);
          const hasSubtests = test.hasSubtests && test.subtests?.length > 0;

          return (
            <div 
              key={test.id} 
              className="relative flex flex-col items-center w-full"
              onMouseEnter={() => setHoveredTest(test.id)}
              onMouseLeave={() => setHoveredTest(null)}
            >
              {/* Bubble Induk (Jenis Test) */}
              <button
                onClick={() => onSelectScope({ 
                  jenisTestId: test.id, 
                  subtestId: hasSubtests ? test.subtests[0].id : null 
                })}
                className={`group relative flex items-center justify-center w-11 h-11 rounded-xl transition-all duration-300 z-10 ${
                  isActive 
                    ? 'bg-brand-red text-white shadow-[0_4px_12px_rgba(239,68,68,0.3)]' 
                    : 'bg-white/80 text-slate-400 hover:text-brand-red hover:bg-white border border-slate-200 shadow-sm'
                }`}
              >
                <span className="font-bold text-[10px] uppercase tracking-tighter">
                  {test.code || test.name?.substring(0, 3)}
                </span>
                
                {/* Tooltip Label (Kiri) - Tampil saat aktif: Menampilkan nama subtest aktif */}
                {isActive && (
                  <div className="absolute right-full -top-1 mr-4 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-[11px] font-extrabold whitespace-nowrap shadow-xl animate-in fade-in slide-in-from-right-2 duration-200 flex items-center gap-2">
                    {/* Jika ada subtest aktif, tampilkan namanya. Jika tidak, tampilkan nama jenis tes. */}
                    {hasSubtests 
                      ? (test.subtests.find(s => s.id === activeScope.subtestId)?.name || test.name)
                      : test.name
                    }
                    {/* Arrow Pointer - disesuaikan posisinya agar tetap menunjuk ke tengah lingkaran */}
                    <div className="absolute top-[18px] -right-1 -translate-y-1/2 w-2 h-2 bg-white border-r border-t border-slate-200 rotate-45"></div>
                  </div>
                )}

                {isActive && (
                  <div className="absolute -left-1.5 top-1/4 bottom-1/4 w-1 bg-brand-red rounded-full shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                )}
              </button>

              {/* Sub-bubbles (Subtests) yang muncul di bawah induk jika aktif */}
              {hasSubtests && isActive && (
                <div className="flex flex-col items-center gap-2 mt-2 w-full animate-in fade-in slide-in-from-top-2">
                  <div className="w-[1px] h-3 bg-slate-300 -mt-2"></div>
                  {test.subtests.map((sub, idx) => {
                    const subActive = isSubtestActive(test.id, sub.id);
                    return (
                      <button
                        key={sub.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectScope({ jenisTestId: test.id, subtestId: sub.id });
                        }}
                        className={`group relative flex items-center justify-center w-9 h-9 rounded-full transition-all duration-300 ${
                          subActive
                            ? 'bg-primary text-white shadow-md ring-2 ring-primary/20 ring-offset-1'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200'
                        }`}
                      >
                        <span className="font-bold text-[9px] uppercase tracking-tighter">
                          {idx + 1}
                        </span>
                        {/* Tooltip pada angka dihapus sesuai permintaan agar tidak dobel */}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
