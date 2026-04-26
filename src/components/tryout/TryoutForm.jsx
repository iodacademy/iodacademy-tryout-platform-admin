"use client";

import { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import { 
  collection, 
  getDocs, 
  addDoc, 
  setDoc,
  updateDoc, 
  doc, 
  serverTimestamp 
} from "firebase/firestore";
import Button from "@/components/ui/Button";
import { showSuccess, showError, showToast } from "@/lib/swal";
import { useRouter } from "next/navigation";

export default function TryoutForm({ initialData = null, isEdit = false }) {
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [isLoadingCats, setIsLoadingCats] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  const [formData, setFormData] = useState(
    initialData || {
      name: "",
      categoryId: "",
      description: "",
      isUsedInEvent: false,
    }
  );

  // Fetch Jenis CAT from Firestore
  useEffect(() => {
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
      } finally {
        setIsLoadingCats(false);
      }
    };
    fetchCategories();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const formRef = useRef(null);

  useEffect(() => {
    const handleSave = (e) => {
      if (e.detail.tab === 'info') {
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener('trigger-save', handleSave);
    return () => window.removeEventListener('trigger-save', handleSave);
  }, [formData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      // Find category name/slug for denormalization
      const selectedCat = categories.find(c => c.id === formData.categoryId);
      const payload = {
        ...formData,
        categoryName: selectedCat ? selectedCat.name : "",
        categorySlug: selectedCat ? selectedCat.slug : "",
        isDuplicateDraft: false,
        updatedAt: serverTimestamp(),
      };

      if (isEdit) {
        const tryoutRef = doc(db, "tryouts", initialData.id || initialData.tryoutId);
        await updateDoc(tryoutRef, payload);
        showToast({ title: "Informasi tryout berhasil diperbarui", icon: "success" });
      } else {
        // Default fields for new tryout
        const newTryout = {
          ...payload,
          status: "offline",
          totalQuestions: 0,
          jenisTests: [], // Array untuk menyimpan durasi & urutan jenis test di tryout ini
          createdAt: serverTimestamp(),
        };
        const slug = newTryout.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
        const randomStr = Math.random().toString(36).substring(2, 6);
        const customId = `to_${slug || 'draft'}_${randomStr}`;
        
        await setDoc(doc(db, "tryouts", customId), newTryout);
        
        await showSuccess({ 
          title: "Tryout Berhasil Dibuat!", 
          text: "Sistem akan mengarahkan Anda ke halaman manajemen soal." 
        });

        router.push(`/admin/tryout/${customId}?tab=settings`);
      }
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  const isToggleLocked = isEdit && !initialData?.isDuplicateDraft;

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">
            Nama Tryout <span className="text-danger">*</span>
          </label>
          <input 
            type="text" 
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            className="glass-input w-full rounded-lg px-4 py-2.5 text-on-surface placeholder-slate-400 font-medium"
            placeholder="Contoh: Tryout CPNS SKD Premium Batch 1"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">
              Jenis CAT <span className="text-danger">*</span>
            </label>
            <select 
              name="categoryId"
              value={formData.categoryId}
              onChange={handleChange}
              required
              disabled={isEdit}
              className={`glass-input w-full rounded-lg px-4 py-2.5 text-on-surface ${isEdit ? "opacity-70 cursor-not-allowed bg-slate-100" : ""}`}
            >
              <option value="" disabled>
                {isLoadingCats ? "Memuat Jenis CAT..." : "Pilih Jenis CAT"}
              </option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.slug}) - {cat.jenisTests?.length || 0} Jenis Test
                </option>
              ))}
            </select>
            {isEdit && <p className="text-xs text-slate-500 mt-1 ml-1">Jenis CAT tidak dapat diubah setelah tryout dibuat.</p>}
          </div>
        </div>

        <div className="pt-2">
          <label className={`flex items-start gap-3 ${isToggleLocked ? 'cursor-not-allowed' : 'cursor-pointer'} group`}>
            <div className="relative flex items-center mt-0.5">
              <input 
                type="checkbox" 
                name="isUsedInEvent"
                className="sr-only"
                checked={formData.isUsedInEvent}
                onChange={handleChange}
                disabled={isToggleLocked}
              />
              <div className={`w-10 h-5 rounded-full transition-colors ${formData.isUsedInEvent ? 'bg-primary' : 'bg-slate-300'} ${isToggleLocked ? 'opacity-50' : ''}`}></div>
              <div className={`absolute w-4 h-4 rounded-full bg-white shadow top-0.5 transition-transform ${formData.isUsedInEvent ? 'translate-x-5' : 'translate-x-1'}`}></div>
            </div>
            <div>
              <span className="block font-semibold text-on-surface">Jadikan Tryout Nasional (Event)</span>
              <span className="block text-sm text-slate-500 mt-0.5">
                Jika diaktifkan, tryout ini hanya dapat diakses melalui pendaftaran Event Nasional. 
                {isToggleLocked && <span className="text-red-500 font-medium block mt-1">(Tidak dapat diubah setelah disimpan)</span>}
              </span>
            </div>
          </label>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">
            Deskripsi
          </label>
          <textarea 
            name="description"
            value={formData.description}
            onChange={handleChange}
            className="glass-input w-full rounded-lg px-4 py-2.5 text-on-surface placeholder-slate-400 resize-none"
            rows="4"
            placeholder="Jelaskan detail tryout ini..."
          ></textarea>
        </div>
      </div>

      {/* Submit via Floating Button in Page root (For Edit Mode) */}
    </form>
  );
}
