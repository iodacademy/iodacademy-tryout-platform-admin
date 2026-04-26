"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, updateDoc, doc, serverTimestamp } from "firebase/firestore";
import Button from "@/components/ui/Button";
import { showToast, showError } from "@/lib/swal";

export default function SubtestManager({ tryoutId, subtests: initialSubtests, categoryId }) {
  const [subtests, setSubtests] = useState(initialSubtests || []);
  const [availableTypes, setAvailableTypes] = useState([]);
  const [isLoadingTypes, setIsLoadingTypes] = useState(true);

  // Fetch Master Subtest Types
  useEffect(() => {
    const fetchTypes = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "tryoutSettings/master/subtestTypes"));
        const types = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAvailableTypes(types);
      } catch (error) {
        console.error("Gagal mengambil master subtes:", error);
      } finally {
        setIsLoadingTypes(false);
      }
    };
    fetchTypes();
  }, []);

  const handleAddSubtest = () => {
    const newSubtest = {
      id: `new-${Date.now()}`,
      subtestTypeId: "",
      subtestTypeName: "Pilih Jenis Subtes",
      questionCount: 0,
      durationMinutes: 0,
      order: subtests.length + 1
    };
    setSubtests([...subtests, newSubtest]);
  };

  const handleRemoveSubtest = (index) => {
    const newSubtests = [...subtests];
    newSubtests.splice(index, 1);
    // Re-order
    const reordered = newSubtests.map((st, i) => ({ ...st, order: i + 1 }));
    setSubtests(reordered);
  };

  const handleChange = (index, field, value) => {
    const newSubtests = [...subtests];
    newSubtests[index][field] = value;
    
    // Automatically update name if type changes
    if (field === 'subtestTypeId') {
      const selectedType = availableTypes.find(t => t.id === value);
      if (selectedType) {
        newSubtests[index].subtestTypeName = selectedType.name;
        // Optionally store code and scoringType in the subtest object if needed later
        newSubtests[index].subtestTypeCode = selectedType.code;
        newSubtests[index].scoringType = selectedType.scoringType;
      }
    }
    
    setSubtests(newSubtests);
  };

  useEffect(() => {
    const handleSave = async (e) => {
      if (e.detail.tab === 'subtests') {
        try {
          // Validasi
          const hasEmptyType = subtests.some(s => !s.subtestTypeId);
          if (hasEmptyType) {
            return showError({ title: "Validasi Gagal", text: "Ada subtes yang belum dipilih jenisnya." });
          }

          const tryoutRef = doc(db, "tryouts", tryoutId);
          await updateDoc(tryoutRef, {
            subtests: subtests,
            updatedAt: serverTimestamp()
          });
          showToast({ title: "Daftar Subtes berhasil disimpan", icon: "success" });
        } catch (error) {
          showError({ title: "Gagal Menyimpan", text: error.message });
        }
      }
    };
    window.addEventListener('trigger-save', handleSave);
    return () => window.removeEventListener('trigger-save', handleSave);
  }, [subtests, tryoutId]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-blue-50/50 p-4 rounded-lg border border-blue-100">
        <div>
          <h3 className="font-semibold text-primary">Daftar Subtes</h3>
          <p className="text-sm text-slate-600">Total {subtests.length} subtes dengan {subtests.reduce((acc, curr) => acc + (parseInt(curr.durationMinutes) || 0), 0)} menit durasi pengerjaan.</p>
        </div>
        <Button variant="primary" onClick={handleAddSubtest}>
          <span className="material-symbols-outlined text-[18px]">add</span>
          Tambah Subtes
        </Button>
      </div>

      <div className="space-y-4">
        {subtests.length === 0 ? (
          <div className="text-center p-8 border border-dashed border-slate-300 rounded-lg text-slate-500">
            Belum ada subtes. Klik &quot;Tambah Subtes&quot; untuk mulai.
          </div>
        ) : (
          subtests.map((subtest, index) => (
            <div key={subtest.id || index} className="flex flex-col sm:flex-row gap-4 items-start sm:items-end bg-white/40 p-4 rounded-lg border border-white/60 relative group">
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs shadow-md">
                {subtest.order}
              </div>
              
              <div className="flex-1 w-full pl-2">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">
                  Jenis Subtes
                </label>
                <select 
                  value={subtest.subtestTypeId}
                  onChange={(e) => handleChange(index, 'subtestTypeId', e.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2 text-sm text-on-surface"
                >
                  <option value="" disabled>{isLoadingTypes ? "Memuat..." : "Pilih Jenis..."}</option>
                  {availableTypes
                    .filter(type => {
                      // 1. Filter berdasarkan Kategori (Hanya munculkan jika kategori subtes sama dengan kategori tryout)
                      const matchCategory = !categoryId || type.categoryId === categoryId;
                      
                      // 2. Filter agar tidak duplikat (Belum dipilih di baris lain ATAU ini adalah pilihan baris ini sendiri)
                      const notDuplicate = !subtests.some((s, idx) => s.subtestTypeId === type.id && idx !== index);
                      
                      return matchCategory && notDuplicate;
                    })
                    .map(type => (
                      <option key={type.id} value={type.id}>
                        {type.code} - {type.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="w-full sm:w-24">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">
                  Durasi (Mnt)
                </label>
                <input 
                  type="number" 
                  value={subtest.durationMinutes}
                  onChange={(e) => handleChange(index, 'durationMinutes', e.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2 text-sm text-on-surface text-center"
                />
              </div>

              <div className="w-full sm:w-auto">
                <Button 
                  variant="outline" 
                  className="w-full sm:w-auto text-danger bg-red-50 border-red-100 hover:border-danger hover:bg-red-100 transition-all"
                  onClick={() => handleRemoveSubtest(index)}
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Floating Save Button handled by parent */}
    </div>
  );
}
