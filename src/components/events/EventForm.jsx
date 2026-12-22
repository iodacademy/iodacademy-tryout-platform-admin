"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, doc, addDoc, updateDoc, serverTimestamp, getDocs, onSnapshot } from "firebase/firestore";
import Button from "@/components/ui/Button";
import { showToast, showError } from "@/lib/swal";

export default function EventForm({ initialData = null, isEdit = false }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [tryouts, setTryouts] = useState([]);
  const [searchTryout, setSearchTryout] = useState("");
  const [usedTryoutIds, setUsedTryoutIds] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    categoryId: "",
    tryoutId: "",
    benefit: "",
    startDate: "",
    endDate: "",
    registrationDeadline: "",
    quota: 1000,
    price: 0,
    originalPrice: 0,
    status: "draft",
    midtransItemId: ""
  });

  // Fetch Categories & Tryouts
  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const catSnap = await getDocs(collection(db, "tryoutSettings/master/categories"));
        setCategories(catSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        
        // Fetch used tryouts
        const eventsSnap = await getDocs(collection(db, "events"));
        const usedIds = [];
        eventsSnap.forEach(docSnap => {
          const data = docSnap.data();
          // Keep the current event's tryoutId out of the used list so it can still be selected/re-selected
          if (docSnap.id !== initialData?.id && data.tryoutId) {
            usedIds.push(data.tryoutId);
          }
        });
        setUsedTryoutIds(usedIds);
        
        // Fetch tryouts real-time
        const unsubscribe = onSnapshot(collection(db, "tryouts"), (snap) => {
          setTryouts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        return () => unsubscribe();
      } catch (error) {
        console.error("Failed to fetch master data", error);
      }
    };
    fetchMasterData();
  }, []);

  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        // Ensure dates are correctly formatted for datetime-local input
        startDate: initialData.startDate?.slice(0, 16) || "",
        endDate: initialData.endDate?.slice(0, 16) || "",
        registrationDeadline: initialData.registrationDeadline?.slice(0, 16) || ""
      });
    }
  }, [initialData]);

  const performSave = async () => {
    if (!formData.name || !formData.categoryId || !formData.tryoutId) {
      return showError({ title: "Validasi Gagal", text: "Nama Event, Kategori, dan Tryout harus diisi." });
    }

    setIsSaving(true);
    showToast({ title: "Menyimpan Event...", icon: "info" });

    try {
      const payload = {
        ...formData,
        // Make sure timestamps are saved properly or at least string for now
        // A robust app might convert these string dates to Firestore Timestamps here
        updatedAt: serverTimestamp()
      };

      if (isEdit && initialData?.id) {
        await updateDoc(doc(db, "events", initialData.id), payload);
        showToast({ title: "Event berhasil diperbarui", icon: "success" });
      } else {
        payload.createdAt = serverTimestamp();
        // Reset current registrants for new event
        payload.currentRegistrants = 0;
        const newDoc = await addDoc(collection(db, "events"), payload);
        showToast({ title: "Event berhasil dibuat", icon: "success" });
        router.push(`/admin/event/${newDoc.id}`);
      }
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const handleSaveTrigger = (e) => {
      if (e.detail.tab === 'info' && !isSaving) {
        performSave();
      }
    };
    window.addEventListener('trigger-save', handleSaveTrigger);
    return () => window.removeEventListener('trigger-save', handleSaveTrigger);
  }, [formData, isEdit, initialData, isSaving]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const filteredTryouts = tryouts
    .filter(t => 
      t.isUsedInEvent === true && 
      !usedTryoutIds.includes(t.id) && 
      (!formData.categoryId || t.categoryId === formData.categoryId) &&
      t.name.toLowerCase().includes(searchTryout.toLowerCase())
    )
    .sort((a, b) => {
      const search = searchTryout.toLowerCase();
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      
      // Jika salah satu diawali dengan kata kunci, taruh di atas
      const aStarts = aName.startsWith(search);
      const bStarts = bName.startsWith(search);
      
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      
      // Jika sama-sama diawali atau sama-sama di tengah, urutkan abjad
      return aName.localeCompare(bName);
    });

  return (
    <div className="space-y-8 pb-8 relative">
      {isSaving && (
        <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-50 flex flex-col items-center justify-center rounded-xl">
          <span className="material-symbols-outlined animate-spin text-primary text-4xl mb-4">progress_activity</span>
          <p className="font-bold text-slate-700">Menyimpan...</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Kolom Kiri: Informasi Dasar */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white/40 border border-white/60 rounded-xl p-6 space-y-4 shadow-sm">
            <h3 className="font-bold text-lg text-on-surface mb-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">info</span>
              Informasi Dasar
            </h3>
            
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Event</label>
                <input 
                  type="text" 
                  value={formData.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  className="w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                  placeholder="Contoh: Tryout Akbar Nasional 2026"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Kategori Event</label>
                  <select 
                    value={formData.categoryId}
                    onChange={(e) => handleChange('categoryId', e.target.value)}
                    className="w-full rounded-lg px-4 py-2 text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                  >
                    <option value="" disabled>Pilih Kategori...</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                
                <div className="relative group">
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Tryout Induk (Soal)</label>
                  <div className="relative">
                    <input 
                      id="tryout-search"
                      type="text" 
                      value={searchTryout || (formData.tryoutId ? tryouts.find(t => t.id === formData.tryoutId)?.name : '')}
                      onChange={(e) => {
                        setSearchTryout(e.target.value);
                        if (formData.tryoutId) handleChange('tryoutId', ''); // Reset selection if typing
                      }}
                      onFocus={(e) => {
                        e.target.select();
                        if (!searchTryout && formData.tryoutId) {
                           setSearchTryout(tryouts.find(t => t.id === formData.tryoutId)?.name || '');
                        }
                      }}
                      placeholder="Ketik untuk mencari tryout..."
                      className="w-full rounded-lg pl-4 pr-10 py-2 text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                    />
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">search</span>
                  </div>
                  
                  {/* Dropdown Container */}
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-xl z-50 overflow-hidden max-h-0 group-focus-within:max-h-[300px] transition-all opacity-0 group-focus-within:opacity-100">
                    <div className="overflow-y-auto max-h-60 custom-scrollbar">
                      {filteredTryouts.map(t => (
                        <div 
                          key={t.id} 
                          className={`px-4 py-3 text-sm cursor-pointer border-b border-slate-50 last:border-0 hover:bg-primary/10 ${formData.tryoutId === t.id ? 'bg-primary/5 text-primary font-bold' : 'text-slate-700'}`}
                          onMouseDown={(e) => {
                            e.preventDefault(); // Mencegah input kehilangan fokus sebelum klik tercatat
                            handleChange('tryoutId', t.id);
                            setSearchTryout(""); // Clear search to show name via value logic
                            document.activeElement.blur(); 
                          }}
                        >
                          <div className="font-semibold">{t.name}</div>
                          <div className="text-xs text-slate-500">{t.categoryName} • {t.totalQuestions || 0} Soal</div>
                        </div>
                      ))}
                      {filteredTryouts.length === 0 && (
                        <div className="px-4 py-6 text-sm text-slate-500 text-center italic flex flex-col items-center gap-2">
                          <span className="material-symbols-outlined text-slate-300">search_off</span>
                          Tryout tidak ditemukan atau kategori tidak sesuai
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Deskripsi Singkat</label>
                <textarea 
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  className="w-full rounded-lg px-4 py-2 text-on-surface min-h-[80px] border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                  placeholder="Deskripsi event untuk halaman pendaftaran..."
                ></textarea>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Benefit Event</label>
                <textarea 
                  value={formData.benefit}
                  onChange={(e) => handleChange('benefit', e.target.value)}
                  className="w-full rounded-lg px-4 py-2 text-on-surface min-h-[120px] border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                  placeholder="- Ranking Nasional&#10;- Pembahasan Teks & Video&#10;- Sertifikat"
                ></textarea>
                <p className="text-xs text-slate-500 mt-1">Gunakan enter untuk memisahkan setiap poin benefit.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Jadwal & Kuota + Harga */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white/40 border border-white/60 rounded-xl p-6 space-y-4 shadow-sm">
            <h3 className="font-bold text-lg text-on-surface mb-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">calendar_month</span>
              Jadwal & Kuota
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Mulai Pengerjaan</label>
                <input 
                  type="datetime-local" 
                  value={formData.startDate}
                  onChange={(e) => handleChange('startDate', e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Selesai Pengerjaan</label>
                <input 
                  type="datetime-local" 
                  value={formData.endDate}
                  onChange={(e) => handleChange('endDate', e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Batas Pendaftaran</label>
                <input 
                  type="datetime-local" 
                  value={formData.registrationDeadline}
                  onChange={(e) => handleChange('registrationDeadline', e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Maksimal Kuota</label>
                <input 
                  type="number" 
                  value={formData.quota}
                  onChange={(e) => handleChange('quota', parseInt(e.target.value))}
                  className="w-full rounded-lg px-3 py-2 text-sm text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                  min="1"
                />
              </div>
            </div>
          </div>

          <div className="bg-white/40 border border-white/60 rounded-xl p-6 space-y-4 shadow-sm">
            <h3 className="font-bold text-lg text-on-surface mb-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">payments</span>
              Harga & Status
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Harga Tiket (Rp)</label>
                <input 
                  type="number" 
                  value={formData.price}
                  onChange={(e) => handleChange('price', parseInt(e.target.value))}
                  className="w-full rounded-lg px-3 py-2 text-sm text-on-surface border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none font-bold text-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Midtrans Item ID</label>
                <input 
                  type="text" 
                  value={formData.midtransItemId}
                  onChange={(e) => handleChange('midtransItemId', e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono border-2 border-slate-400 bg-white/50 focus:bg-white focus:border-primary transition-all outline-none"
                  placeholder="EVT-ID"
                />
              </div>

              <div className="pt-2">
                 <label className="block text-sm font-semibold text-slate-700 mb-2">Status Event</label>
                 <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'draft', label: 'Draft', color: 'slate' },
                      { id: 'buka', label: 'Buka', color: 'green' },
                      { id: 'berlangsung', label: 'Berlangsung', color: 'blue' },
                      { id: 'selesai', label: 'Selesai', color: 'purple' }
                    ].map((s) => (
                      <label key={s.id} className={`flex items-center justify-center p-2 rounded-lg border-2 cursor-pointer text-xs font-bold transition-all ${formData.status === s.id ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 text-slate-400'}`}>
                        <input type="radio" className="hidden" checked={formData.status === s.id} onChange={() => handleChange('status', s.id)} />
                        {s.id.toUpperCase()}
                      </label>
                    ))}
                 </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
