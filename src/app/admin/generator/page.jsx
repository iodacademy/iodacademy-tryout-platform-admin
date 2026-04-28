"use client";

import { useState, useEffect, Suspense } from "react";
import { collection, getDocs, doc, setDoc, getDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { showToast } from "@/lib/swal";
import { useRouter, useSearchParams } from "next/navigation";

const SECTION_TYPES = [
  { id: 'hero', name: 'Hero Banner', icon: 'view_agenda' },
  { id: 'features', name: 'Keunggulan (Features)', icon: 'grid_view' },
  { id: 'stats', name: 'Statistik Angka', icon: 'bar_chart' },
  { id: 'testimonials', name: 'Testimoni', icon: 'reviews' },
  { id: 'pricing', name: 'Daftar Harga (Otomatis)', icon: 'sell' },
  { id: 'cta_card', name: 'CTA Card', icon: 'call_to_action' },
  { id: 'promo_card', name: 'Promo Card', icon: 'local_offer' },
  { id: 'image_upload', name: 'Upload Foto (Kisi-kisi)', icon: 'image' },
  { id: 'uvp', name: 'Unique Value Proposition', icon: 'verified' },
  { id: 'countdown', name: 'Countdown Timer', icon: 'timer' }
];

export default function LandingGeneratorPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center bg-slate-100">Loading Generator...</div>}>
      <GeneratorContent />
    </Suspense>
  );
}

function GeneratorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('id');
  
  const [loading, setLoading] = useState(false);
  const [tryouts, setTryouts] = useState([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  
  // Dragging state for split pane
  const [leftPaneWidth, setLeftPaneWidth] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging) return;
      const newWidth = (e.clientX / window.innerWidth) * 100;
      if (newWidth >= 25 && newWidth <= 75) {
        setLeftPaneWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const [formData, setFormData] = useState({
    slug: "",
    name: "",
    isMain: false,
    isActive: true,
    status: "published",
    targetTryoutId: "",
    theme: "bumn",
    sections: []
  });

  useEffect(() => {
    const fetchTryouts = async () => {
      try {
        const snapshot = await getDocs(collection(db, "tryouts"));
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setTryouts(data);
      } catch (err) {
        console.error("Gagal load tryouts", err);
      }
    };
    fetchTryouts();
  }, []);

  useEffect(() => {
    if (editId) {
      const fetchExisting = async () => {
        try {
          const docRef = doc(db, "landing_pages", editId);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            setFormData({ ...snap.data(), slug: snap.id }); // ensure slug matches id
          } else {
            showToast.error("Landing page tidak ditemukan!");
          }
        } catch(err) {
          console.error(err);
          showToast.error("Gagal memuat landing page!");
        }
      };
      fetchExisting();
    }
  }, [editId]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const generateSlug = (name) => {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  };

  const addSection = (type) => {
    const newSection = {
      id: `sec_${Date.now()}`,
      type,
      config: {}
    };

    // Initialize default configs based on type
    if (type === 'hero') {
      newSection.config = { title: 'Judul Hero', subtitle: 'Deskripsi...', ctaText: 'Daftar' };
    } else if (type === 'features') {
      newSection.config = { title: 'Kenapa Memilih Kami?', subtitle: '', items: [] };
    } else if (type === 'stats') {
      newSection.config = { title: '', items: [] };
    } else if (type === 'testimonials') {
      newSection.config = { title: 'Apa Kata Mereka?', items: [] };
    } else if (type === 'cta_card') {
      newSection.config = { title: 'Siap Lulus?', subtitle: 'Ayo mulai!', ctaText: 'Daftar' };
    } else if (type === 'promo_card') {
      newSection.config = { badge: 'Promo', title: 'Diskon', subtitle: 'Deskripsi', ctaText: 'Ambil' };
    } else if (type === 'uvp') {
      newSection.config = { title: 'Nilai Lebih Kami', subtitle: 'Deskripsi', items: [] };
    } else if (type === 'countdown') {
      newSection.config = { title: 'Waktu Terbatas', subtitle: 'Segera berakhir!', targetDate: '' };
    }

    setFormData(prev => ({ ...prev, sections: [...prev.sections, newSection] }));
  };

  const updateSectionConfig = (index, field, value) => {
    const newSections = [...formData.sections];
    newSections[index].config[field] = value;
    setFormData(prev => ({ ...prev, sections: newSections }));
  };

  const removeSection = (index) => {
    const newSections = [...formData.sections];
    newSections.splice(index, 1);
    setFormData(prev => ({ ...prev, sections: newSections }));
  };

  const moveSection = (index, direction) => {
    const newSections = [...formData.sections];
    if (direction === 'up' && index > 0) {
      const temp = newSections[index];
      newSections[index] = newSections[index - 1];
      newSections[index - 1] = temp;
    } else if (direction === 'down' && index < newSections.length - 1) {
      const temp = newSections[index];
      newSections[index] = newSections[index + 1];
      newSections[index + 1] = temp;
    }
    setFormData(prev => ({ ...prev, sections: newSections }));
  };

  const handleImageUpload = async (e, sectionIndex) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const storageRef = ref(storage, `landing_pages/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      updateSectionConfig(sectionIndex, 'imageUrl', url);
      showToast({ title: "Gambar berhasil diunggah!", icon: "success" });
    } catch (err) {
      console.error(err);
      showToast({ title: "Gagal unggah gambar", icon: "error" });
    } finally {
      setUploadingImage(false);
    }
  };

  const [activeTab, setActiveTab] = useState('structure'); // 'structure' | 'preview'

  const handleSave = async () => {
    if (!formData.slug || !formData.name) {
      showToast({ title: "Slug dan Nama wajib diisi!", icon: "error" });
      return;
    }
    
    setLoading(true);
    try {
      const docRef = doc(db, "landing_pages", formData.slug);
      
      if (formData.isMain) {
        const snapshot = await getDocs(collection(db, "landing_pages"));
        const updatePromises = [];
        snapshot.forEach(docSnap => {
          if (docSnap.id !== formData.slug && docSnap.data().isMain) {
            updatePromises.push(setDoc(doc(db, "landing_pages", docSnap.id), { isMain: false }, { merge: true }));
          }
        });
        await Promise.all(updatePromises);
      }

      await setDoc(docRef, {
        ...formData,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      showToast({ title: "Landing Page berhasil disimpan!", icon: "success" });
    } catch (err) {
      console.error(err);
      showToast({ title: "Gagal menyimpan", icon: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Send data to iframe when tab is 'preview'
  useEffect(() => {
    if (activeTab === 'preview') {
      const iframe = document.getElementById('preview-iframe');
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage({ type: 'UPDATE_PREVIEW', data: formData }, '*');
      }
    }
  }, [formData, activeTab]);

  return (
    <div className={`flex h-screen bg-slate-100 overflow-hidden font-sans ${isDragging ? 'select-none pointer-events-none cursor-col-resize' : ''}`}>
      
      {/* LEFT PANE: Editor Form */}
      <div 
        style={{ width: `${leftPaneWidth}%` }} 
        className="bg-white flex flex-col h-full shadow-xl z-10 relative"
      >
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-20">
          <div>
            <h1 className="text-lg font-bold text-slate-800">LP Generator (Block Builder)</h1>
            <p className="text-[11px] text-slate-500">Susun halaman promo dengan drag & drop</p>
          </div>
          <button onClick={() => window.close()} className="text-slate-400 hover:text-slate-600 px-3 py-1 bg-slate-100 rounded-lg text-xs font-bold pointer-events-auto">
            Tutup
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar pointer-events-auto">
          
          <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h3 className="font-bold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">settings</span>
              Pengaturan Utama
            </h3>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nama Internal</label>
                <input 
                  type="text" 
                  value={formData.name}
                  onChange={e => {
                    handleChange("name", e.target.value);
                    if (!formData.slug) handleChange("slug", generateSlug(e.target.value));
                  }}
                  className="w-full min-w-0 text-xs p-2 border border-slate-300 rounded-lg outline-none"
                  placeholder="Contoh: Promo BUMN 2026"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">URL Slug</label>
                <div className="flex items-center min-w-0">
                  <span className="text-[11px] text-slate-500 bg-slate-200 p-2 rounded-l-lg border border-r-0 border-slate-300 whitespace-nowrap">/promo/</span>
                  <input 
                    type="text" 
                    value={formData.slug}
                    onChange={e => handleChange("slug", e.target.value)}
                    disabled={!!editId}
                    className="flex-1 min-w-0 text-xs p-2 border border-slate-300 rounded-r-lg outline-none disabled:bg-slate-100 disabled:text-slate-500"
                    placeholder="seleksi-bumn"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Pilih Tema</label>
                <select 
                  value={formData.theme}
                  onChange={e => handleChange("theme", e.target.value)}
                  className="w-full min-w-0 text-xs p-2 border border-slate-300 rounded-lg outline-none"
                >
                  <option value="bumn">Tema BUMN (Biru & Oranye)</option>
                  <option value="sma">Tema SMA (Biru Muda & Emerald)</option>
                  <option value="cpns">Tema Kedinasan / CPNS (Navy & Kuning)</option>
                  <option value="merah">Tema Merah Putih (Merah & Hitam)</option>
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Redirect Setelah Top-up</label>
                <select 
                  value={formData.targetTryoutId}
                  onChange={e => handleChange("targetTryoutId", e.target.value)}
                  className="w-full min-w-0 text-xs p-2 border border-slate-300 rounded-lg outline-none"
                >
                  <option value="">-- Tidak ada redirect khusus --</option>
                  {tryouts.map(t => (
                    <option key={t.id} value={t.id}>{t.title || t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-3 p-2.5 bg-white border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <input 
                type="checkbox" 
                checked={formData.isMain}
                onChange={e => handleChange("isMain", e.target.checked)}
                className="w-4 h-4 text-primary rounded border-slate-300"
              />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-800">Jadikan Halaman Utama (Beranda)</span>
                <span className="text-[10px] text-slate-500">Jika aktif, akan menimpa landing page default di halaman awal aplikasi User.</span>
              </div>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">view_stream</span>
                Susunan Section
              </h3>
            </div>

            <div className="space-y-3">
              {formData.sections.map((section, index) => {
                const typeInfo = SECTION_TYPES.find(t => t.id === section.type);
                return (
                  <div key={section.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                    <div className="bg-slate-50 p-2.5 border-b border-slate-200 flex items-center justify-between cursor-pointer">
                      <div className="flex items-center gap-2">
                        <span className="bg-white border border-slate-200 w-5 h-5 flex items-center justify-center rounded text-[10px] font-bold text-slate-400">{index + 1}</span>
                        <span className="material-symbols-outlined text-slate-400 text-[18px]">{typeInfo?.icon}</span>
                        <h4 className="font-bold text-slate-700 text-xs">{typeInfo?.name}</h4>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => moveSection(index, 'up')} disabled={index === 0} className="w-6 h-6 flex items-center justify-center hover:bg-slate-200 rounded disabled:opacity-30">
                          <span className="material-symbols-outlined text-[14px]">arrow_upward</span>
                        </button>
                        <button onClick={() => moveSection(index, 'down')} disabled={index === formData.sections.length - 1} className="w-6 h-6 flex items-center justify-center hover:bg-slate-200 rounded disabled:opacity-30">
                          <span className="material-symbols-outlined text-[14px]">arrow_downward</span>
                        </button>
                        <button onClick={() => removeSection(index)} className="w-6 h-6 flex items-center justify-center hover:bg-red-100 text-red-500 rounded ml-1">
                          <span className="material-symbols-outlined text-[14px]">delete</span>
                        </button>
                      </div>
                    </div>
                    
                    <div className="p-3 space-y-2.5">
                      {/* Editor Fields based on Type */}
                      {['hero', 'cta_card', 'promo_card'].includes(section.type) && (
                        <>
                          <input type="text" placeholder="Judul (Headline)" value={section.config.title || ''} onChange={e => updateSectionConfig(index, 'title', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs" />
                          <textarea placeholder="Sub-judul / Deskripsi" value={section.config.subtitle || ''} onChange={e => updateSectionConfig(index, 'subtitle', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs h-14" />
                          <input type="text" placeholder="Teks Tombol (CTA)" value={section.config.ctaText || ''} onChange={e => updateSectionConfig(index, 'ctaText', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs" />
                        </>
                      )}

                      {section.type === 'features' && (
                        <>
                          <input type="text" placeholder="Judul Section" value={section.config.title || ''} onChange={e => updateSectionConfig(index, 'title', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs mb-1" />
                          <div className="space-y-1.5">
                            {(section.config.items || []).map((item, i) => (
                              <div key={i} className="flex gap-1.5 items-center bg-slate-50 p-1.5 rounded border border-slate-200">
                                <select 
                                  value={item.icon || 'Sparkles'} 
                                  onChange={e => {
                                    const newItems = [...section.config.items]; newItems[i].icon = e.target.value; updateSectionConfig(index, 'items', newItems);
                                  }} 
                                  className="w-1/4 p-1 border border-slate-200 rounded text-[11px] bg-white cursor-pointer"
                                >
                                  <option value="Sparkles">✨ Sparkles</option>
                                  <option value="ShieldCheck">🛡️ Keamanan</option>
                                  <option value="Zap">⚡ Cepat (Zap)</option>
                                  <option value="BookOpen">📖 Belajar (Book)</option>
                                  <option value="Target">🎯 Target</option>
                                  <option value="Award">🏆 Juara (Award)</option>
                                </select>
                                <input type="text" placeholder="Judul" value={item.title || ''} onChange={e => {
                                  const newItems = [...section.config.items]; newItems[i].title = e.target.value; updateSectionConfig(index, 'items', newItems);
                                }} className="w-1/4 p-1 border border-slate-200 rounded text-[11px]" />
                                <input type="text" placeholder="Deskripsi" value={item.desc || ''} onChange={e => {
                                  const newItems = [...section.config.items]; newItems[i].desc = e.target.value; updateSectionConfig(index, 'items', newItems);
                                }} className="flex-1 p-1 border border-slate-200 rounded text-[11px]" />
                                <button onClick={() => {
                                  const newItems = [...section.config.items]; newItems.splice(i, 1); updateSectionConfig(index, 'items', newItems);
                                }} className="text-red-500"><span className="material-symbols-outlined text-[14px]">close</span></button>
                              </div>
                            ))}
                            <button onClick={() => updateSectionConfig(index, 'items', [...(section.config.items || []), { icon: 'Sparkles', title: 'Fitur', desc: 'Penjelasan' }])} className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded">
                              + Tambah Fitur
                            </button>
                          </div>
                        </>
                      )}

                      {section.type === 'image_upload' && (
                        <div className="text-center p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50">
                          {section.config.imageUrl ? (
                            <div className="mb-3">
                              <img src={section.config.imageUrl} alt="Uploaded" className="h-24 object-contain mx-auto rounded" />
                            </div>
                          ) : (
                            <span className="material-symbols-outlined text-3xl text-slate-300 mb-1">image</span>
                          )}
                          <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, index)} className="hidden" id={`upload-${index}`} />
                          <label htmlFor={`upload-${index}`} className="cursor-pointer bg-white px-3 py-1.5 border border-slate-200 rounded shadow-sm text-xs font-bold text-slate-600 hover:bg-slate-100 inline-block">
                            {uploadingImage ? 'Mengunggah...' : 'Pilih Foto / Gambar'}
                          </label>
                        </div>
                      )}

                      {section.type === 'pricing' && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] text-center font-medium">
                          Daftar Harga Diamond otomatis akan dimunculkan di sini berdasarkan data Paket yang aktif.
                        </div>
                      )}

                      {section.type === 'stats' && (
                        <>
                           <input type="text" placeholder="Judul (Opsional)" value={section.config.title || ''} onChange={e => updateSectionConfig(index, 'title', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs mb-1" />
                           <div className="grid grid-cols-2 gap-1.5">
                             {(section.config.items || []).map((item, i) => (
                               <div key={i} className="flex gap-1.5 bg-slate-50 p-1.5 rounded border border-slate-200">
                                 <input type="text" placeholder="Angka (10K+)" value={item.value || ''} onChange={e => {
                                   const newItems = [...section.config.items]; newItems[i].value = e.target.value; updateSectionConfig(index, 'items', newItems);
                                 }} className="w-1/3 p-1 border border-slate-200 rounded text-[11px] font-bold" />
                                 <input type="text" placeholder="Label (Pendaftar)" value={item.label || ''} onChange={e => {
                                   const newItems = [...section.config.items]; newItems[i].label = e.target.value; updateSectionConfig(index, 'items', newItems);
                                 }} className="flex-1 p-1 border border-slate-200 rounded text-[11px]" />
                                 <button onClick={() => {
                                  const newItems = [...section.config.items]; newItems.splice(i, 1); updateSectionConfig(index, 'items', newItems);
                                }} className="text-red-500"><span className="material-symbols-outlined text-[14px]">close</span></button>
                               </div>
                             ))}
                           </div>
                           <button onClick={() => updateSectionConfig(index, 'items', [...(section.config.items || []), { label: 'Statistik', value: '100' }])} className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded mt-1">
                              + Tambah Angka
                            </button>
                        </>
                      )}

                      {section.type === 'testimonials' && (
                        <>
                           <div className="space-y-1.5">
                             {(section.config.items || []).map((item, i) => (
                               <div key={i} className="flex flex-col gap-1.5 bg-slate-50 p-2 rounded border border-slate-200">
                                 <div className="flex gap-1.5">
                                  <input type="text" placeholder="Nama Siswa" value={item.name || ''} onChange={e => {
                                    const newItems = [...section.config.items]; newItems[i].name = e.target.value; updateSectionConfig(index, 'items', newItems);
                                  }} className="flex-1 p-1 border border-slate-200 rounded text-[11px] font-bold" />
                                  <input type="text" placeholder="Asal/Role" value={item.role || ''} onChange={e => {
                                    const newItems = [...section.config.items]; newItems[i].role = e.target.value; updateSectionConfig(index, 'items', newItems);
                                  }} className="flex-1 p-1 border border-slate-200 rounded text-[11px]" />
                                  <button onClick={() => {
                                    const newItems = [...section.config.items]; newItems.splice(i, 1); updateSectionConfig(index, 'items', newItems);
                                  }} className="text-red-500"><span className="material-symbols-outlined text-[14px]">close</span></button>
                                 </div>
                                 <textarea placeholder="Kutipan Ulasan" value={item.quote || ''} onChange={e => {
                                   const newItems = [...section.config.items]; newItems[i].quote = e.target.value; updateSectionConfig(index, 'items', newItems);
                                 }} className="w-full p-1 border border-slate-200 rounded text-[11px] h-10" />
                               </div>
                             ))}
                           </div>
                           <button onClick={() => updateSectionConfig(index, 'items', [...(section.config.items || []), { name: 'Nama', role: 'Siswa', quote: 'Platform terbaik!' }])} className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded mt-1">
                              + Tambah Testimoni
                            </button>
                        </>
                      )}

                      {section.type === 'uvp' && (
                        <>
                          <input type="text" placeholder="Judul UVP" value={section.config.title || ''} onChange={e => updateSectionConfig(index, 'title', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs mb-1" />
                          <textarea placeholder="Deskripsi" value={section.config.subtitle || ''} onChange={e => updateSectionConfig(index, 'subtitle', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs h-10 mb-1" />
                          <div className="space-y-1">
                             {(section.config.items || []).map((item, i) => (
                               <div key={i} className="flex gap-1.5">
                                 <input type="text" placeholder="Poin Penjelasan" value={item || ''} onChange={e => {
                                   const newItems = [...section.config.items]; newItems[i] = e.target.value; updateSectionConfig(index, 'items', newItems);
                                 }} className="flex-1 p-1 border border-slate-200 rounded text-[11px]" />
                                 <button onClick={() => {
                                   const newItems = [...section.config.items]; newItems.splice(i, 1); updateSectionConfig(index, 'items', newItems);
                                 }} className="text-red-500"><span className="material-symbols-outlined text-[14px]">close</span></button>
                               </div>
                             ))}
                          </div>
                          <button onClick={() => updateSectionConfig(index, 'items', [...(section.config.items || []), 'Poin Baru'])} className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded mt-1">
                            + Tambah Poin
                          </button>
                        </>
                      )}

                      {section.type === 'countdown' && (
                        <>
                          <input type="text" placeholder="Label/Judul (Opsional)" value={section.config.title || ''} onChange={e => updateSectionConfig(index, 'title', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs mb-1" />
                          <input type="text" placeholder="Teks Utama (Promo akan berakhir)" value={section.config.subtitle || ''} onChange={e => updateSectionConfig(index, 'subtitle', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs mb-1" />
                          <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Pilih Tanggal Berakhir</label>
                          <input type="datetime-local" value={section.config.targetDate || ''} onChange={e => updateSectionConfig(index, 'targetDate', e.target.value)} className="w-full p-2 border border-slate-200 rounded text-xs" />
                        </>
                      )}

                    </div>
                  </div>
                );
              })}
              
              {/* Tambah Section Placeholder at the bottom */}
              <div className="relative pt-2 pointer-events-auto">
                <button 
                  onClick={() => setShowAddMenu(true)}
                  className="w-full border-2 border-dashed border-slate-300 hover:border-blue-500 text-slate-500 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-xl py-4 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <span className="material-symbols-outlined text-[24px]">add_circle</span>
                  <span className="text-xs font-bold">Tambah Section Baru</span>
                </button>
              </div>

              {formData.sections.length === 0 && (
                <div className="text-center p-8">
                  <p className="text-slate-500 text-xs font-medium">Belum ada section yang ditambahkan.</p>
                </div>
              )}
            </div>

          </div>

        </div>

        <div className="p-3 bg-white border-t border-slate-200 pointer-events-auto">
          <button 
            onClick={handleSave}
            disabled={loading}
            className="w-full py-2.5 bg-primary hover:bg-primary/90 text-white text-sm font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">save</span>}
            Simpan Landing Page
          </button>
        </div>

        {/* Bottom Sheet Modal (Confined to Left Pane) */}
        {showAddMenu && (
          <div className="absolute inset-0 z-50 flex items-end pointer-events-none overflow-hidden">
            {/* Backdrop */}
            <div 
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm pointer-events-auto transition-opacity" 
              onClick={() => setShowAddMenu(false)}
            ></div>
            
            {/* Drawer */}
            <div className="bg-white w-full rounded-t-3xl shadow-2xl p-6 pb-8 pointer-events-auto transform transition-transform animate-in slide-in-from-bottom duration-300 relative z-10 max-h-[70vh] flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800 text-sm">Pilih Jenis Section</h3>
                <button onClick={() => setShowAddMenu(false)} className="text-slate-400 hover:text-slate-600 bg-slate-100 p-1.5 rounded-lg">
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
              
              <div className="overflow-y-auto custom-scrollbar flex-1 grid grid-cols-2 gap-3 pr-2">
                {SECTION_TYPES.map(type => (
                  <button 
                    key={type.id}
                    onClick={() => { addSection(type.id); setShowAddMenu(false); }}
                    className="flex flex-col items-start gap-2 p-3 text-left border border-slate-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-colors group"
                  >
                    <span className="material-symbols-outlined text-slate-400 group-hover:text-blue-500 text-[24px]">{type.icon}</span>
                    <span className="text-xs font-bold text-slate-700 group-hover:text-blue-700">{type.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* DRAGGABLE DIVIDER */}
      <div 
        className="w-1.5 md:w-2 bg-slate-200 hover:bg-blue-400 cursor-col-resize flex flex-col items-center justify-center relative z-30 group transition-colors flex-shrink-0"
        onMouseDown={() => setIsDragging(true)}
      >
        <div className="h-10 w-1 bg-slate-400 group-hover:bg-white rounded-full transition-colors" />
      </div>

      {/* RIGHT PANE: Live Preview Summary */}
      <div className="flex-1 bg-slate-800 flex flex-col relative z-0 min-w-0">
        
        {/* Tabs Header */}
        <div className="flex bg-slate-900 px-4 pt-4 gap-2">
          <button 
            onClick={() => setActiveTab('structure')}
            className={`px-6 py-2.5 rounded-t-xl text-xs font-bold transition-colors pointer-events-auto ${activeTab === 'structure' ? 'bg-slate-800 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'}`}
          >
            Struktur Halaman
          </button>
          <button 
            onClick={() => setActiveTab('preview')}
            className={`px-6 py-2.5 rounded-t-xl text-xs font-bold transition-colors pointer-events-auto flex items-center gap-2 ${activeTab === 'preview' ? 'bg-slate-800 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'}`}
          >
            Live Preview <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 text-[10px]">Beta</span>
          </button>
        </div>

        {/* Tab Content: Structure */}
        {activeTab === 'structure' && (
          <div className="flex-1 p-8 flex flex-col items-center justify-center overflow-y-auto custom-scrollbar pointer-events-auto">
            <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-6">Struktur Halaman Saat Ini</h3>
            <div className="w-full max-w-sm space-y-2">
               {formData.sections.map((section, idx) => {
                 const t = SECTION_TYPES.find(x => x.id === section.type);
                 return (
                   <div key={idx} className="bg-slate-700/50 border border-slate-600 rounded-lg p-3 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
                     <div className="w-8 h-8 rounded-md bg-slate-600 flex items-center justify-center text-slate-300">
                       <span className="material-symbols-outlined text-[18px]">{t?.icon}</span>
                     </div>
                     <div className="min-w-0 flex-1">
                       <h4 className="text-slate-200 font-bold text-xs truncate">{t?.name}</h4>
                       <p className="text-slate-400 text-[10px] truncate">
                         {section.config.title || section.config.subtitle || 'Blok dinamis'}
                       </p>
                     </div>
                   </div>
                 )
               })}
               {formData.sections.length === 0 && (
                 <p className="text-center text-slate-500 text-xs italic">Belum ada blok visual.</p>
               )}
            </div>
          </div>
        )}

        {/* Tab Content: Preview Iframe */}
        {activeTab === 'preview' && (
          <div className="flex-1 bg-white relative">
            <div className="absolute inset-0 flex items-center justify-center bg-slate-800 pointer-events-none">
              <span className="material-symbols-outlined animate-spin text-white text-3xl opacity-50">progress_activity</span>
            </div>
            <iframe 
              id="preview-iframe"
              src={`${process.env.NEXT_PUBLIC_USER_APP_URL || 'http://localhost:3001'}/promo/preview-iframe`} 
              className={`absolute inset-0 w-full h-full z-10 bg-white ${isDragging ? 'pointer-events-none' : 'pointer-events-auto'}`}
              frameBorder="0"
            />
          </div>
        )}

      </div>

    </div>
  );
}
