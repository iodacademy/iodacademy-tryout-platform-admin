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
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { storage } from "@/lib/firebase";
import Button from "@/components/ui/Button";
import { showSuccess, showError, showToast } from "@/lib/swal";
import { useRouter } from "next/navigation";

export default function TryoutForm({ initialData = null, isEdit = false }) {
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [isLoadingCats, setIsLoadingCats] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(initialData?.coverUrl || null);
  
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
    const { name, value, type, checked, files } = e.target;
    
    if (type === 'file' && name === 'coverImage') {
      const file = files[0];
      if (file) {
        if (file.size > 2 * 1024 * 1024) {
          showError({ title: "Ukuran Terlalu Besar", text: "Ukuran gambar maksimal 2MB." });
          e.target.value = null;
          return;
        }
        setCoverFile(file);
        setCoverPreview(URL.createObjectURL(file));
      } else {
        setCoverFile(null);
        setCoverPreview(initialData?.coverUrl || null);
      }
      return;
    }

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
      let coverUrl = formData.coverUrl || initialData?.coverUrl || "";

      if (coverFile) {
        const storageRef = ref(storage, `tryout_covers/cover_${Date.now()}_${coverFile.name.replace(/[^a-zA-Z0-9.]/g, '')}`);
        const uploadTask = await uploadBytesResumable(storageRef, coverFile);
        coverUrl = await getDownloadURL(uploadTask.ref);
      }

      const payload = {
        ...formData,
        coverUrl,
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

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">
            Gambar Cover Tryout
          </label>
          <div className="flex flex-col gap-3">
            {coverPreview && (
              <div className="w-full max-w-[280px] aspect-[92/100] rounded-xl overflow-hidden border border-slate-200 bg-slate-50 relative group shadow-sm">
                <img src={coverPreview} alt="Cover Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setCoverFile(null);
                    setCoverPreview(null);
                    setFormData(prev => ({...prev, coverUrl: ''}));
                  }}
                  className="absolute top-2 right-2 w-8 h-8 bg-red-600 text-white rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 shadow-md"
                  title="Hapus Cover"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            )}
            <div>
              <input 
                type="file" 
                name="coverImage"
                accept="image/png, image/jpeg, image/webp"
                onChange={handleChange}
                className="block w-full text-sm text-slate-500
                  file:mr-4 file:py-2.5 file:px-4
                  file:rounded-xl file:border-0
                  file:text-sm file:font-semibold
                  file:bg-blue-50 file:text-blue-700
                  hover:file:bg-blue-100 transition-colors
                  cursor-pointer"
              />
              <p className="text-xs text-slate-500 mt-2 ml-1">
                <strong>Rekomendasi:</strong> Rasio 0.92:1 (cth. 460x500px atau 920x1000px). Format JPG, PNG, WEBP. Maks 2MB.
              </p>
            </div>
          </div>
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
