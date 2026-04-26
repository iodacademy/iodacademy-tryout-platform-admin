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

export default function CategoryManager() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  
  const [formData, setFormData] = useState({ name: '', slug: '', description: '', iconSlug: 'category' });

  useEffect(() => {
    const q = query(collection(db, "tryoutSettings/master/categories"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const catList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setCategories(catList);
      setIsLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleOpenModal = (cat = null) => {
    if (cat) {
      setEditingCat(cat);
      setFormData({ 
        name: cat.name || '', 
        slug: cat.slug || '',
        description: cat.description || '',
        iconSlug: cat.iconSlug || 'category'
      });
    } else {
      setEditingCat(null);
      setFormData({ name: '', slug: '', description: '', iconSlug: 'category' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.slug) {
      return showError({ title: "Validasi Gagal", text: "Nama dan Slug kategori harus diisi!" });
    }
    
    try {
      if (editingCat) {
        const catRef = doc(db, "tryoutSettings/master/categories", editingCat.id);
        await updateDoc(catRef, { ...formData });
        showToast({ title: "Kategori berhasil diperbarui", icon: "success" });
      } else {
        await addDoc(collection(db, "tryoutSettings/master/categories"), {
          ...formData,
          isActive: true,
          subtestCount: 0,
          createdAt: serverTimestamp()
        });
        showToast({ title: "Kategori baru berhasil ditambahkan", icon: "success" });
      }
      setIsModalOpen(false);
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    }
  };

  const handleDelete = async (cat) => {
    const result = await showConfirm({
      title: `Hapus Kategori: ${cat.name}?`,
      text: `Kategori ini akan dihapus. Pastikan tidak ada tryout yang sedang menggunakan kategori ini.`,
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "tryoutSettings/master/categories", cat.id));
        showToast({ title: `Kategori ${cat.name} dihapus.`, icon: "success" });
      } catch (error) {
        showError({ title: "Gagal Menghapus", text: error.message });
      }
    }
  };

  return (
    <div className="glass-panel rounded-xl overflow-hidden flex flex-col h-full">
      <div className="p-4 border-b border-white/40 flex justify-end items-center bg-white/20">
        <Button variant="primary" onClick={() => handleOpenModal()} className="shadow-lg shadow-primary/30">
          <span className="material-symbols-outlined mr-2">add</span>
          Kategori
        </Button>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-sm text-left">
          <thead className="bg-white/40 text-slate-600 font-semibold border-b border-white/60">
            <tr>
              <th className="px-6 py-4">Nama Kategori</th>
              <th className="px-6 py-4">Slug / Inisial</th>
              <th className="px-6 py-4">Deskripsi</th>
              <th className="px-6 py-4 text-center">Status</th>
              <th className="px-6 py-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {isLoading ? (
              <tr>
                <td colSpan="5" className="px-6 py-10 text-center">
                   <div className="flex flex-col items-center gap-2">
                     <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                     <p className="text-slate-400 text-xs">Memuat data kategori...</p>
                   </div>
                </td>
              </tr>
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-slate-500">Belum ada data kategori. Silakan buat baru.</td>
              </tr>
            ) : (
              categories.map((cat) => (
                <tr 
                  key={cat.id} 
                  onClick={() => handleOpenModal(cat)}
                  className="hover:bg-primary/5 transition-colors group cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined text-[18px]">{cat.iconSlug || 'category'}</span>
                      </div>
                      <span className="font-bold text-on-surface">{cat.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <code className="text-xs bg-slate-100 text-slate-600 font-bold px-2 py-1 rounded-md tracking-wider">
                      {cat.slug || '-'}
                    </code>
                  </td>
                  <td className="px-6 py-4 text-slate-500 max-w-xs truncate">{cat.description || '-'}</td>
                  <td className="px-6 py-4 text-center">
                    <Badge variant={cat.isActive !== false ? "success" : "neutral"}>
                      {cat.isActive !== false ? "Aktif" : "Non-Aktif"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2 transition-opacity" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" className="w-8 h-8 p-0 flex items-center justify-center bg-white text-primary border-primary rounded-lg" onClick={() => handleOpenModal(cat)}>
                        <span className="material-symbols-outlined text-[18px]">edit</span>
                      </Button>
                      <Button variant="danger" className="w-8 h-8 p-0 flex items-center justify-center rounded-lg" onClick={() => handleDelete(cat)}>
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

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingCat ? "Edit Kategori" : "Tambah Kategori Baru"}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Kategori</label>
              <input 
                type="text" 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="glass-input w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                placeholder="Contoh: Seleksi CPNS"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Slug / Singkatan</label>
              <input 
                type="text" 
                value={formData.slug}
                onChange={(e) => setFormData({...formData, slug: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')})}
                className="glass-input w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none font-bold"
                placeholder="Contoh: CPNS"
              />
              <p className="text-[10px] text-slate-500 mt-1">Gunakan huruf besar (Contoh: BUMN, KEDINASAN).</p>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Deskripsi</label>
            <textarea 
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              className="glass-input w-full rounded-lg px-4 py-2 text-on-surface min-h-[80px] border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
              placeholder="Deskripsi singkat mengenai kategori tryout ini..."
            ></textarea>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Icon Symbol (Opsional)</label>
            <div className="relative">
              <input 
                type="text" 
                value={formData.iconSlug}
                onChange={(e) => setFormData({...formData, iconSlug: e.target.value.toLowerCase()})}
                className="glass-input w-full rounded-lg pl-10 pr-4 py-2 text-on-surface border-2 border-slate-300 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                placeholder="Contoh: school, star, category"
              />
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                {formData.iconSlug || 'category'}
              </span>
            </div>
            
            {/* Quick Icon Picker */}
            <div className="mt-3 flex flex-wrap gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
              {['school', 'menu_book', 'history_edu', 'workspace_premium', 'star', 'category', 'psychology', 'timer', 'edit_square', 'verified', 'military_tech', 'local_library'].map(icon => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setFormData({...formData, iconSlug: icon})}
                  className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${formData.iconSlug === icon ? 'bg-primary text-white scale-110 shadow-md' : 'bg-white text-slate-400 hover:text-primary hover:bg-primary/10 border border-slate-200'}`}
                  title={icon}
                >
                  <span className="material-symbols-outlined text-[18px]">{icon}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500 mt-2 italic font-medium">Klik ikon di atas untuk memilih cepat, atau ketik nama ikon dari Google Material Symbols.</p>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button variant="primary" onClick={handleSave}>Simpan Kategori</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
