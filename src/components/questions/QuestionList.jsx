import { useState, useEffect } from "react";
import Button from "@/components/ui/Button";

export default function QuestionList({ 
  questions, 
  jenisTests, 
  activeScope, 
  onSelectQuestion, 
  activeQuestionId, 
  onOpenImport,
  onBulkDelete
}) {
  const [selectedIds, setSelectedIds] = useState([]);

  // Reset selection when scope changes
  useEffect(() => {
    setSelectedIds([]);
  }, [activeScope]);

  // Filter questions for the active scope
  const filteredQuestions = questions.filter(q => {
    if (activeScope?.subtestId) {
      return q.jenisTestId === activeScope.jenisTestId && q.subtestId === activeScope.subtestId;
    }
    return q.jenisTestId === activeScope?.jenisTestId;
  });

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredQuestions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredQuestions.map(q => q.id));
    }
  };

  const handleToggleSelect = (id, e) => {
    e.stopPropagation();
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(item => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-100/60 border-r border-slate-200 shadow-[inset_-4px_0_12px_rgba(0,0,0,0.03)]">
      <div className="p-4 border-b border-white/60 flex flex-col gap-3">
        <div className="flex gap-2">
          <Button 
            variant="primary" 
            className="flex-1 text-xs py-1.5 bg-brand-red hover:bg-brand-red-hover border-none disabled:opacity-50" 
            onClick={() => onSelectQuestion('new')}
            disabled={!activeScope?.jenisTestId || (
              jenisTests?.find(t => t.id === activeScope.jenisTestId)?.hasSubtests && !activeScope.subtestId
            )}
          >
            <span className="material-symbols-outlined text-[16px]">add</span> Buat Soal
          </Button>
          <Button variant="outline" className="flex-1 text-xs py-1.5 bg-white" onClick={onOpenImport}>
            Import
          </Button>
        </div>

        {selectedIds.length > 0 && (
          <Button 
            variant="danger" 
            className="w-full text-xs py-1.5 bg-red-600 hover:bg-red-700 text-white flex items-center justify-center gap-2"
            onClick={() => {
              onBulkDelete(selectedIds);
              setSelectedIds([]); // Kosongkan seleksi setelah klik hapus
            }}
          >
            <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
            Hapus {selectedIds.length} Soal Terpilih
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
        <div className="flex justify-between items-center mb-2 pl-1">
          <div className="flex items-center gap-2">
            <input 
              type="checkbox" 
              className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
              checked={filteredQuestions.length > 0 && selectedIds.length === filteredQuestions.length}
              onChange={handleToggleSelectAll}
            />
            <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Daftar Soal
            </h4>
          </div>
          <span className="text-[10px] bg-slate-200 text-slate-500 px-1.5 py-0.5 rounded-full font-bold">
            Total: {filteredQuestions.length}
          </span>
        </div>
        
        {(!activeScope?.jenisTestId) ? (
          <div className="text-center p-4 text-xs text-slate-400 italic">
            Pilih area test di panel navigasi kanan terlebih dahulu.
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="text-center p-4 text-xs text-slate-400 italic flex flex-col gap-2">
            <span className="material-symbols-outlined text-slate-300 text-3xl">filter_list_off</span>
            <p>Belum ada soal di subtest ini.</p>
            <p className="text-[10px]">Cek subtest lain atau pastikan ID cocok.</p>
          </div>
        ) : (
          filteredQuestions.map((q, idx) => (
            <div key={q.id} className="relative group">
              <div className="absolute left-2 top-3 z-10">
                <input 
                  type="checkbox" 
                  className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                  checked={selectedIds.includes(q.id)}
                  onChange={(e) => handleToggleSelect(q.id, e)}
                />
              </div>
              <button
                onClick={() => onSelectQuestion(q.id)}
                className={`w-full text-left p-3 pl-8 rounded-lg transition-all flex flex-col gap-1.5 ${
                  activeQuestionId === q.id 
                    ? 'bg-primary text-white shadow-md' 
                    : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 shadow-sm'
                } ${selectedIds.includes(q.id) && activeQuestionId !== q.id ? 'border-primary bg-blue-50/50' : ''}`}
              >
                <div className="flex justify-between items-center">
                  <span className={`text-[11px] font-bold ${activeQuestionId === q.id ? 'text-blue-100' : 'text-primary'}`}>
                    Soal {idx + 1}
                  </span>
                  <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-medium">
                    {q.scoringType}
                  </span>
                </div>
                <p className={`text-xs line-clamp-2 ${activeQuestionId === q.id ? 'text-white/90' : 'text-slate-600'}`}>
                  {q.text || q.question?.text || "(Kosong)"}
                </p>
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
