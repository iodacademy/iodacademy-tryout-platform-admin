"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { 
  collection, 
  onSnapshot, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  query,
  orderBy,
  serverTimestamp 
} from "firebase/firestore";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { showConfirm, showSuccess, showError, showToast } from "@/lib/swal";

export default function SubtestTypeManager() {
  const [subtestTypes, setSubtestTypes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [filterCategory, setFilterCategory] = useState("all");
  
  const [formData, setFormData] = useState({ 
    categoryId: '', 
    name: '', 
    code: '', 
    scoringType: 'binary' 
  });

  // Fetch Categories & Subtest Types
  useEffect(() => {
    // Listen to Categories
    const unsubCats = onSnapshot(collection(db, "tryoutSettings/master/categories"), (snap) => {
      const catList = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCategories(catList);
      if (catList.length > 0 && !formData.categoryId) {
        setFormData(prev => ({ ...prev, categoryId: catList[0].id }));
      }
    });

    // Listen to Subtest Types
    const q = query(collection(db, "tryoutSettings/master/subtestTypes"), orderBy("createdAt", "desc"));
    const unsubSubtests = onSnapshot(q, (snap) => {
      const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSubtestTypes(list);
      setIsLoading(false);
    });

    return () => {
      unsubCats();
      unsubSubtests();
    };
  }, []);

  const filteredTypes = filterCategory === "all" 
    ? subtestTypes 
    : subtestTypes.filter(st => st.categoryId === filterCategory);

  const handleOpenModal = (st = null) => {
    if (st) {
      setEditingType(st);
      setFormData({ 
        categoryId: st.categoryId, 
        name: st.name, 
        code: st.code, 
        scoringType: st.scoringType 
      });
    } else {
      setEditingType(null);
      setFormData({ 
        categoryId: categories.length > 0 ? categories[0].id : '', 
        name: '', 
        code: '', 
        scoringType: 'binary' 
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.code || !formData.categoryId) {
      return showError({ title: "Gagal", text: "Semua field wajib diisi!" });
    }
    
    try {
      if (editingType) {
        await updateDoc(doc(db, "tryoutSettings/master/subtestTypes", editingType.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
        showToast({ title: "Subtes diperbarui", icon: "success" });
      } else {
        await addDoc(collection(db, "tryoutSettings/master/subtestTypes"), {
          ...formData,
          createdAt: serverTimestamp()
        });
        showToast({ title: "Subtes ditambahkan", icon: "success" });
      }
      setIsModalOpen(false);
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    }
  };

  const handleDelete = async (st) => {
    const result = await showConfirm({
      title: `Hapus Subtes: ${st.name}?`,
      text: "Jenis subtes ini akan dihapus permanen.",
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "tryoutSettings/master/subtestTypes", st.id));
        showToast({ title: "Berhasil dihapus", icon: "success" });
      } catch (error) {
        showError({ title: "Gagal Menghapus", text: error.message });
      }
    }
  };

  const getCategoryName = (catId) => {
    const cat = categories.find(c => c.id === catId);
    return cat ? cat.name : "Unknown";
  };

  return (
    <div className="glass-panel rounded-xl overflow-hidden flex flex-col h-full">
      <div className="p-4 border-b border-white/40 flex justify-end items-center bg-white/20">
        <div className="flex gap-3 w-full sm:w-auto">
          <select 
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="glass-input rounded-lg px-4 py-2 text-sm text-slate-600 outline-none flex-1 border-2 border-slate-300"
          >
            <option value="all">Semua Kategori</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <Button variant="primary" onClick={() => handleOpenModal()} className="shadow-lg shadow-primary/30 flex-shrink-0">
            <span className="material-symbols-outlined mr-2">add</span>
            Subtes
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-sm text-left">
          <thead className="bg-white/40 text-slate-600 font-semibold border-b border-white/60">
            <tr>
              <th className="px-6 py-4">Kategori Induk</th>
              <th className="px-6 py-4">Nama Subtes</th>
              <th className="px-6 py-4">Kode</th>
              <th className="px-6 py-4 text-center">Tipe Penilaian</th>
              <th className="px-6 py-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {isLoading ? (
              <tr>
                <td colSpan="5" className="px-6 py-10 text-center">
                   <div className="flex flex-col items-center gap-2">
                     <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                     <p className="text-slate-400 text-xs">Memuat data subtes...</p>
                   </div>
                </td>
              </tr>
            ) : filteredTypes.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-slate-500 italic">Belum ada jenis subtes.</td>
              </tr>
            ) : (
              filteredTypes.map((st) => (
                <tr key={st.id} className="hover:bg-white/40 transition-colors group">
                  <td className="px-6 py-4">
                    <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-[11px] font-bold uppercase tracking-tight">
                      {getCategoryName(st.categoryId)}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-on-surface">{st.name}</td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-200 text-slate-700 px-2 py-1 rounded font-mono text-xs">{st.code}</span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {st.scoringType === 'binary' ? (
                      <Badge variant="primary">Benar/Salah</Badge>
                    ) : (
                      <Badge variant="warning">Berbobot (1-5)</Badge>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2 transition-opacity">
                      <Button variant="ghost" className="w-8 h-8 p-0 flex items-center justify-center bg-white text-primary border-primary rounded-lg" onClick={() => handleOpenModal(st)}>
                        <span className="material-symbols-outlined text-[18px]">edit</span>
                      </Button>
                      <Button variant="danger" className="w-8 h-8 p-0 flex items-center justify-center rounded-lg" onClick={() => handleDelete(st)}>
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingType ? "Edit Jenis Subtes" : "Tambah Jenis Subtes"}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Kategori Induk</label>
            <select 
              value={formData.categoryId}
              onChange={(e) => setFormData({...formData, categoryId: e.target.value})}
              className="w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
            >
              <option value="" disabled>Pilih Kategori</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Subtes</label>
              <input 
                type="text" 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                placeholder="Contoh: Tes Wawasan Kebangsaan"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Kode Singkat</label>
              <input 
                type="text" 
                value={formData.code}
                onChange={(e) => setFormData({...formData, code: e.target.value.toUpperCase()})}
                className="w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none uppercase font-mono"
                placeholder="TWK"
                maxLength={10}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Tipe Penilaian Soal</label>
            <div className="flex gap-4">
              <label className={`flex-1 flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-all ${formData.scoringType === 'binary' ? 'border-primary bg-blue-50' : 'border-slate-300 bg-white/50 hover:border-slate-400'}`}>
                <input 
                  type="radio" 
                  name="scoringType" 
                  value="binary" 
                  checked={formData.scoringType === 'binary'} 
                  onChange={() => setFormData({...formData, scoringType: 'binary'})} 
                  className="hidden" 
                />
                <span className="font-bold text-on-surface text-sm mb-1">Biner (Benar/Salah)</span>
                <span className="text-[10px] text-slate-500">1 jawaban benar dpt poin, sisanya 0.</span>
              </label>
              
              <label className={`flex-1 flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-all ${formData.scoringType === 'weighted' ? 'border-warning bg-orange-50' : 'border-slate-300 bg-white/50 hover:border-slate-400'}`}>
                <input 
                  type="radio" 
                  name="scoringType" 
                  value="weighted" 
                  checked={formData.scoringType === 'weighted'} 
                  onChange={() => setFormData({...formData, scoringType: 'weighted'})} 
                  className="hidden" 
                />
                <span className="font-bold text-on-surface text-sm mb-1">Berbobot (1-5 Poin)</span>
                <span className="text-[10px] text-slate-500">Tiap opsi jawaban punya poin beda.</span>
              </label>
            </div>
          </div>
          
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button variant="primary" onClick={handleSave}>Simpan Subtes</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
