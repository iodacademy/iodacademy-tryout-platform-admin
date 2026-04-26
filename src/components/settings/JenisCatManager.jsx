"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc,
  updateDoc, 
  deleteDoc,
  query,
  orderBy,
  serverTimestamp 
} from "firebase/firestore";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import PageHeader from "@/components/ui/PageHeader";
import { showConfirm, showError, showToast } from "@/lib/swal";

export default function JenisCatManager() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Expanded states
  const [expandedCats, setExpandedCats] = useState({});
  const [expandedTests, setExpandedTests] = useState({});

  // Modals state
  const [modalType, setModalType] = useState(null); // 'cat', 'test', 'subtest'
  const [editingItem, setEditingItem] = useState(null);
  const [parentData, setParentData] = useState(null); 
  const [formData, setFormData] = useState({});

  // Lock check states
  const [isTestLocked, setIsTestLocked] = useState(false);
  const [isCheckingLock, setIsCheckingLock] = useState(false);
  const [lockReason, setLockReason] = useState("");

  useEffect(() => {
    const q = query(collection(db, "tryoutSettings/master/jenisCat"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const catList = snapshot.docs.map(doc => ({
        id: doc.id,
        jenisTests: [], 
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

  const toggleExpand = (setter, id) => {
    setter(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const checkLockStatus = async (testId) => {
    if (!testId) return;
    setIsCheckingLock(true);
    setIsTestLocked(false);
    setLockReason("");
    
    try {
      import("firebase/firestore").then(async ({ getDocs, collection }) => {
        let locked = false;
        let reason = "";
        const tryoutsWithTest = [];
        
        // 1. Cek Tryouts
        const tryoutsSnap = await getDocs(collection(db, "tryouts"));
        for (const tDoc of tryoutsSnap.docs) {
          const tData = tDoc.data();
          if (tData.jenisTests && tData.jenisTests.some(t => t.id === testId)) {
            tryoutsWithTest.push(tDoc.id);
            if (tData.status === "online") {
              locked = true;
              reason = `Digunakan di Tryout aktif: ${tData.name}`;
              break;
            }
          }
        }

        // 2. Cek Events jika belum terkunci
        if (!locked && tryoutsWithTest.length > 0) {
          const eventsSnap = await getDocs(collection(db, "events"));
          for (const eDoc of eventsSnap.docs) {
            const eData = eDoc.data();
            if (eData.status !== "draft" && tryoutsWithTest.includes(eData.tryoutId)) {
              locked = true;
              reason = `Digunakan di Event aktif: ${eData.title}`;
              break;
            }
          }
        }

        setIsTestLocked(locked);
        setLockReason(reason);
        setIsCheckingLock(false);
      });
    } catch (err) {
      console.error(err);
      setIsCheckingLock(false);
    }
  };

  const openModal = (type, item = null, parent = null) => {
    setModalType(type);
    setEditingItem(item);
    setParentData(parent);

    if (type === 'cat') {
      setFormData({
        name: item?.name || '',
        slug: item?.slug || '',
        description: item?.description || '',
        iconSlug: item?.iconSlug || 'category'
      });
    } else if (type === 'test') {
      setFormData({
        name: item?.name || '',
        code: item?.code || '',
        hasSubtests: item ? item.hasSubtests : true,
        scoringType: item?.scoringType || 'fixed',
        passingGradeEnabled: item?.passingGradeEnabled || false,
        passingGradeValue: item?.passingGradeValue || 0,
        passingGradeVisible: item?.passingGradeVisible !== false
      });
      if (item) {
        checkLockStatus(item.id);
      } else {
        setIsTestLocked(false);
        setLockReason("");
      }
    } else if (type === 'subtest') {
      setFormData({
        name: item?.name || '',
        code: item?.code || ''
      });
    }
  };

  const closeModal = () => {
    setModalType(null);
    setEditingItem(null);
    setParentData(null);
    setFormData({});
  };

  const handleSaveCat = async () => {
    if (!formData.name || !formData.slug) return showError({ title: "Gagal", text: "Nama dan Singkatan wajib diisi." });
    try {
      if (editingItem) {
        await updateDoc(doc(db, "tryoutSettings/master/jenisCat", editingItem.id), { ...formData });
        showToast({ title: "Jenis CAT diperbarui", icon: "success" });
      } else {
        const randomStr = Math.random().toString(36).substring(2, 6);
        const customId = `cat_${formData.slug.toLowerCase().replace(/[^a-z0-9]+/g, '')}_${randomStr}`;
        await setDoc(doc(db, "tryoutSettings/master/jenisCat", customId), {
          ...formData,
          jenisTests: [],
          createdAt: serverTimestamp()
        });
        showToast({ title: "Jenis CAT ditambahkan", icon: "success" });
      }
      closeModal();
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    }
  };

  const handleSaveTest = async () => {
    if (!formData.name || !formData.code) return showError({ title: "Gagal", text: "Nama dan Kode wajib diisi." });
    try {
      const catRef = doc(db, "tryoutSettings/master/jenisCat", parentData.id);
      let updatedTests = [...(parentData.jenisTests || [])];
      
      const testToSave = {
        name: formData.name,
        code: formData.code,
        hasSubtests: formData.hasSubtests,
        scoringType: formData.scoringType,
        passingGradeEnabled: formData.passingGradeEnabled,
        passingGradeValue: parseFloat(formData.passingGradeValue) || 0,
        passingGradeVisible: formData.passingGradeVisible,
      };

      if (editingItem) {
        const index = updatedTests.findIndex(t => t.id === editingItem.id);
        if (index > -1) updatedTests[index] = { ...updatedTests[index], ...testToSave };
      } else {
        const testSlug = formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
        const randomStr = Math.random().toString(36).substring(2, 6);
        updatedTests.push({
          id: `jt_${testSlug || 'test'}_${randomStr}`,
          ...testToSave,
          subtests: []
        });
      }
      await updateDoc(catRef, { jenisTests: updatedTests });
      showToast({ title: "Jenis Test disimpan", icon: "success" });
      closeModal();
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    }
  };

  const handleSaveSubtest = async () => {
    if (!formData.name || !formData.code) return showError({ title: "Gagal", text: "Nama dan Kode wajib diisi." });
    try {
      const catRef = doc(db, "tryoutSettings/master/jenisCat", parentData.catId);
      const catData = categories.find(c => c.id === parentData.catId);
      let updatedTests = [...(catData.jenisTests || [])];
      const testIndex = updatedTests.findIndex(t => t.id === parentData.testId);
      if (testIndex > -1) {
        let updatedSubtests = [...(updatedTests[testIndex].subtests || [])];
        if (editingItem) {
          const subIndex = updatedSubtests.findIndex(s => s.id === editingItem.id);
          if (subIndex > -1) updatedSubtests[subIndex] = { ...updatedSubtests[subIndex], ...formData };
        } else {
          const subSlug = formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
          const randomStr = Math.random().toString(36).substring(2, 6);
          updatedSubtests.push({ id: `st_${subSlug || 'sub'}_${randomStr}`, ...formData });
        }
        updatedTests[testIndex].subtests = updatedSubtests;
        await updateDoc(catRef, { jenisTests: updatedTests });
        showToast({ title: "Subtest disimpan", icon: "success" });
        closeModal();
      }
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    }
  };

  const handleSave = () => {
    if (modalType === 'cat') handleSaveCat();
    if (modalType === 'test') handleSaveTest();
    if (modalType === 'subtest') handleSaveSubtest();
  };

  const handleDeleteCat = async (cat) => {
    const result = await showConfirm({ title: `Hapus ${cat.name}?`, text: `Akan menghapus semua Jenis Test di dalamnya.`, confirmColor: "#ef4444" });
    if (result.isConfirmed) {
      await deleteDoc(doc(db, "tryoutSettings/master/jenisCat", cat.id));
      showToast({ title: "Dihapus", icon: "success" });
    }
  };

  const handleDeleteTest = async (cat, testId) => {
    const result = await showConfirm({ title: `Hapus Jenis Test?`, text: `Akan menghapus subtest di dalamnya.`, confirmColor: "#ef4444" });
    if (result.isConfirmed) {
      const updatedTests = cat.jenisTests.filter(t => t.id !== testId);
      await updateDoc(doc(db, "tryoutSettings/master/jenisCat", cat.id), { jenisTests: updatedTests });
      showToast({ title: "Dihapus", icon: "success" });
    }
  };

  const handleDeleteSubtest = async (cat, testId, subtestId) => {
    const result = await showConfirm({ title: `Hapus Subtest?`, text: `Tindakan ini tidak dapat dibatalkan.`, confirmColor: "#ef4444" });
    if (result.isConfirmed) {
      const updatedTests = [...cat.jenisTests];
      const tIdx = updatedTests.findIndex(t => t.id === testId);
      updatedTests[tIdx].subtests = updatedTests[tIdx].subtests.filter(s => s.id !== subtestId);
      await updateDoc(doc(db, "tryoutSettings/master/jenisCat", cat.id), { jenisTests: updatedTests });
      showToast({ title: "Dihapus", icon: "success" });
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <PageHeader
        title="Pengaturan Jenis CAT"
        subtitle="Kelola hierarki Jenis CAT, Jenis Test, dan Subtest secara terpusat."
      >
        <Button variant="primary" onClick={() => openModal('cat')} className="shadow-lg shadow-primary/30 text-sm py-2.5 px-6 rounded-xl hover:scale-105 transition-transform">
          <span className="material-symbols-outlined mr-2 text-[20px]">add_circle</span>
          Tambah Jenis CAT
        </Button>
      </PageHeader>

      <div className="glass-panel rounded-xl overflow-hidden flex flex-col flex-1 bg-white/40 border border-white/60 shadow-xl backdrop-blur-xl">
        <div className="overflow-y-auto flex-1 p-6 space-y-5 custom-scrollbar">
          {isLoading ? (
          <div className="flex flex-col items-center justify-center p-12 gap-3 text-slate-400">
            <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
            <p className="text-sm font-medium">Sinkronisasi data hierarki...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-6">
            <button 
              onClick={() => openModal('cat')}
              className="group w-full max-w-xl py-12 border-2 border-dashed border-slate-300 rounded-3xl flex flex-col items-center justify-center gap-4 text-slate-400 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all"
            >
              <span className="material-symbols-outlined text-5xl group-hover:scale-110 transition-transform">add_circle</span>
              <div className="text-center">
                <p className="text-lg font-bold">Tambah Jenis CAT Pertama</p>
                <p className="text-sm font-medium opacity-70">Belum ada data hierarki, klik di sini untuk memulai.</p>
              </div>
            </button>
          </div>
        ) : (
          <>
            {categories.map(cat => (
              <div key={cat.id} className="border border-white/60 bg-white/70 backdrop-blur-sm rounded-2xl shadow-sm overflow-hidden transition-all hover:shadow-md hover:border-primary/30 group">
                <div className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-4 cursor-pointer flex-1" onClick={() => toggleExpand(setExpandedCats, cat.id)}>
                    <button className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${expandedCats[cat.id] ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'}`}>
                      <span className="material-symbols-outlined text-[24px] transition-transform duration-300" style={{ transform: expandedCats[cat.id] ? 'rotate(90deg)' : 'rotate(0)' }}>chevron_right</span>
                    </button>
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-100 to-white border border-slate-200 flex items-center justify-center text-primary shadow-sm">
                      <span className="material-symbols-outlined text-[28px]">{cat.iconSlug || 'category'}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 text-lg leading-tight">{cat.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded tracking-wider uppercase">{cat.slug}</code>
                        <span className="text-[11px] text-slate-400 font-medium">•</span>
                        <span className="text-[11px] text-slate-500 font-bold uppercase tracking-tight">{cat.jenisTests?.length || 0} Jenis Test</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" className="w-10 h-10 p-0 bg-primary/5 text-primary hover:bg-primary hover:text-white rounded-xl shadow-sm" onClick={() => openModal('test', null, cat)} title="Tambah Jenis Test">
                      <span className="material-symbols-outlined text-[20px]">add_box</span>
                    </Button>
                    <Button variant="ghost" className="w-10 h-10 p-0 bg-slate-100 text-slate-500 hover:bg-slate-200 rounded-xl" onClick={() => openModal('cat', cat)}>
                      <span className="material-symbols-outlined text-[20px]">edit</span>
                    </Button>
                    <Button variant="ghost" className="w-10 h-10 p-0 bg-red-50 text-red-400 hover:bg-red-500 hover:text-white rounded-xl" onClick={() => handleDeleteCat(cat)}>
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </Button>
                  </div>
                </div>

                {expandedCats[cat.id] && (
                  <div className="bg-slate-50/50 border-t border-white/60 p-4 pl-16 space-y-4">
                    {(!cat.jenisTests || cat.jenisTests.length === 0) ? (
                      <div className="flex items-center gap-3 p-4 bg-white/40 rounded-xl border border-dashed border-slate-300">
                        <span className="material-symbols-outlined text-slate-300">info</span>
                        <p className="text-sm text-slate-400 italic font-medium">Belum ada Jenis Test dalam kategori ini.</p>
                      </div>
                    ) : (
                      cat.jenisTests.map(test => (
                        <div key={test.id} className="border border-slate-200 bg-white/80 rounded-xl shadow-sm hover:border-primary/20 transition-all">
                          <div className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4 cursor-pointer flex-1" onClick={() => toggleExpand(setExpandedTests, test.id)}>
                              {test.hasSubtests ? (
                                <button className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${expandedTests[test.id] ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                  <span className="material-symbols-outlined text-[20px] transition-transform duration-300" style={{ transform: expandedTests[test.id] ? 'rotate(90deg)' : 'rotate(0)' }}>chevron_right</span>
                                </button>
                              ) : (
                                <div className="w-8 h-8 flex items-center justify-center">
                                  <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
                                </div>
                              )}
                              <div>
                                <div className="flex items-center gap-3">
                                  <h4 className="font-bold text-slate-700">{test.name}</h4>
                                  <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-mono font-bold tracking-wider">{test.code}</span>
                                </div>
                                <div className="flex gap-2 mt-1.5">
                                  <Badge variant={test.scoringType === 'weighted' ? 'info' : test.scoringType === 'penalty' ? 'warning' : 'success'} className="text-[9px] py-0.5 px-2 rounded-md uppercase tracking-tighter">
                                    {test.scoringType === 'weighted' ? 'Skoring Bobot' : test.scoringType === 'penalty' ? 'Sistem Minus' : 'Biner (Fixed)'}
                                  </Badge>
                                  {test.passingGradeEnabled && (
                                    <Badge variant="error" className="text-[9px] py-0.5 px-2 rounded-md uppercase tracking-tighter ml-1 border-red-200">
                                      PG: {test.passingGradeValue}
                                    </Badge>
                                  )}
                                  {!test.hasSubtests && <Badge variant="neutral" className="text-[9px] py-0.5 px-2 rounded-md uppercase tracking-tighter ml-1">Tanpa Subtest</Badge>}
                                </div>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              {test.hasSubtests && (
                                <Button variant="ghost" className="w-9 h-9 p-0 bg-green-50 text-green-600 hover:bg-green-500 hover:text-white rounded-lg shadow-sm" onClick={() => openModal('subtest', null, {catId: cat.id, testId: test.id})} title="Tambah Subtest">
                                  <span className="material-symbols-outlined text-[18px]">playlist_add</span>
                                </Button>
                              )}
                              <Button variant="ghost" className="w-9 h-9 p-0 bg-slate-50 text-slate-400 hover:text-primary rounded-lg" onClick={() => openModal('test', test, cat)}>
                                <span className="material-symbols-outlined text-[18px]">edit_note</span>
                              </Button>
                              <Button variant="ghost" className="w-9 h-9 p-0 bg-slate-50 text-slate-400 hover:text-red-500 rounded-lg" onClick={() => handleDeleteTest(cat, test.id)}>
                                <span className="material-symbols-outlined text-[18px]">delete_sweep</span>
                              </Button>
                            </div>
                          </div>

                          {test.hasSubtests && expandedTests[test.id] && (
                            <div className="bg-slate-50/80 border-t border-slate-100 p-3 pl-16 space-y-2">
                              {(!test.subtests || test.subtests.length === 0) ? (
                                <p className="text-xs text-slate-400 italic py-1 font-medium ml-4">— Belum ada subtest terdaftar —</p>
                              ) : (
                                test.subtests.map(sub => (
                                  <div key={sub.id} className="p-3 flex items-center justify-between bg-white border border-slate-100 rounded-xl hover:border-primary/40 transition-all hover:shadow-sm">
                                    <div className="flex items-center gap-3">
                                      <div className="w-2 h-2 rounded-full bg-primary/30"></div>
                                      <span className="text-sm font-bold text-slate-700">{sub.name}</span>
                                      <code className="text-[10px] bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md text-slate-500 font-mono font-bold">{sub.code}</code>
                                    </div>
                                    <div className="flex gap-2">
                                      <Button variant="ghost" className="w-8 h-8 p-0 text-slate-300 hover:text-primary transition-colors" onClick={() => openModal('subtest', sub, {catId: cat.id, testId: test.id})}>
                                        <span className="material-symbols-outlined text-[18px]">edit</span>
                                      </Button>
                                      <Button variant="ghost" className="w-8 h-8 p-0 text-slate-300 hover:text-red-500 transition-colors" onClick={() => handleDeleteSubtest(cat, test.id, sub.id)}>
                                        <span className="material-symbols-outlined text-[18px]">close</span>
                                      </Button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}

            <div className="pt-2">
               <button 
                onClick={() => openModal('cat')}
                className="w-full py-6 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all flex flex-col items-center justify-center gap-2 font-semibold group"
               >
                  <span className="material-symbols-outlined group-hover:scale-110 transition-transform">add_circle</span>
                  <span>Tambah Jenis CAT Lainnya</span>
               </button>
            </div>
          </>
        )}
      </div>
    </div>

      {/* Shared Modal for Add/Edit */}
      <Modal isOpen={!!modalType} onClose={closeModal} title={
        modalType === 'cat' ? (editingItem ? 'Edit Jenis CAT' : 'Tambah Jenis CAT') :
        modalType === 'test' ? (editingItem ? 'Edit Jenis Test' : `Tambah Jenis Test di ${parentData?.name}`) :
        (editingItem ? 'Edit Subtest' : `Tambah Subtest`)
      }>
        <div className="space-y-4">
          {modalType === 'cat' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Nama CAT</label>
                  <input type="text" value={formData.name || ''} onChange={(e) => setFormData({...formData, name: e.target.value})} className="glass-input w-full rounded-lg px-4 py-2 border-2" placeholder="Contoh: Seleksi CPNS" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Singkatan</label>
                  <input type="text" value={formData.slug || ''} onChange={(e) => setFormData({...formData, slug: e.target.value.toUpperCase()})} className="glass-input w-full rounded-lg px-4 py-2 border-2 font-bold" placeholder="Contoh: CPNS" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Deskripsi</label>
                <textarea value={formData.description || ''} onChange={(e) => setFormData({...formData, description: e.target.value})} className="glass-input w-full rounded-lg px-4 py-2 border-2 min-h-[80px]" placeholder="Deskripsi..." />
              </div>
            </>
          )}

          {modalType === 'test' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Jenis Test</label>
                  <input type="text" value={formData.name || ''} onChange={(e) => setFormData({...formData, name: e.target.value})} className="glass-input w-full rounded-lg px-4 py-2 border-2" placeholder="Contoh: Tes Karakteristik Pribadi" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Kode Test</label>
                  <input type="text" value={formData.code || ''} onChange={(e) => setFormData({...formData, code: e.target.value.toUpperCase()})} className="glass-input w-full rounded-lg px-4 py-2 border-2 font-bold" placeholder="Contoh: TKP" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-100 pb-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1 flex items-center justify-between">
                    <span>Sistem Penilaian</span>
                    {isCheckingLock && <span className="material-symbols-outlined animate-spin text-[14px] text-primary">progress_activity</span>}
                  </label>
                  <select 
                    value={formData.scoringType || 'fixed'} 
                    onChange={(e) => setFormData({...formData, scoringType: e.target.value})} 
                    className="glass-input w-full rounded-lg px-4 py-2 border-2 bg-white"
                    disabled={isTestLocked || isCheckingLock}
                  >
                    <option value="fixed">Opsi 1: Fixed Point (Biner)</option>
                    <option value="weighted">Opsi 2: Scaled Weighting (Berbobot)</option>
                    <option value="penalty">Opsi 3: Penalty System (Minus)</option>
                  </select>
                  {isTestLocked && (
                    <p className="text-[10px] text-red-500 mt-1 font-semibold flex items-start gap-1">
                      <span className="material-symbols-outlined text-[12px]">lock</span>
                      Terkunci: {lockReason}. Ubah ke draft untuk mengedit.
                    </p>
                  )}
                </div>
                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={formData.hasSubtests !== false} onChange={(e) => setFormData({...formData, hasSubtests: e.target.checked})} className="w-5 h-5 accent-primary" />
                    <span className="text-sm font-semibold text-slate-700">Memiliki Subtest?</span>
                  </label>
                </div>
              </div>
              
              {/* Passing Grade Settings */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-2">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-slate-700 text-sm">Pengaturan Passing Grade</h4>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-500">Aktifkan PG</span>
                    <div className="relative flex items-center">
                      <input type="checkbox" className="sr-only" checked={formData.passingGradeEnabled} onChange={(e) => setFormData({...formData, passingGradeEnabled: e.target.checked})} />
                      <div className={`w-9 h-5 rounded-full transition-colors ${formData.passingGradeEnabled ? 'bg-primary' : 'bg-slate-300'}`}></div>
                      <div className={`absolute w-3.5 h-3.5 rounded-full bg-white shadow top-1 transition-transform ${formData.passingGradeEnabled ? 'translate-x-5' : 'translate-x-1'}`}></div>
                    </div>
                  </label>
                </div>
                
                {formData.passingGradeEnabled ? (
                  <div className="flex flex-col sm:flex-row gap-4 items-end animate-in fade-in zoom-in-95">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-slate-500 mb-1">Nilai Batas Lulus (Gugur jika di bawah ini)</label>
                      <input 
                        type="number" 
                        step="0.01"
                        value={formData.passingGradeValue || ''} 
                        onChange={(e) => setFormData({...formData, passingGradeValue: e.target.value})} 
                        className="glass-input w-full rounded-lg px-4 py-2 border-2 text-primary font-bold" 
                        placeholder="Contoh: 65.5" 
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer pb-2.5">
                      <input type="checkbox" checked={formData.passingGradeVisible} onChange={(e) => setFormData({...formData, passingGradeVisible: e.target.checked})} className="w-4 h-4 accent-primary" />
                      <span className="text-sm font-medium text-slate-700">Tampilkan ke Peserta</span>
                    </label>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">Peserta tidak akan mendapat status Gugur pada tes ini meskipun nilainya kecil.</p>
                )}
              </div>
            </>
          )}

          {modalType === 'subtest' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Subtest</label>
                <input type="text" value={formData.name || ''} onChange={(e) => setFormData({...formData, name: e.target.value})} className="glass-input w-full rounded-lg px-4 py-2 border-2" placeholder="Contoh: Penalaran Numerik" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Kode Subtest</label>
                <input type="text" value={formData.code || ''} onChange={(e) => setFormData({...formData, code: e.target.value.toUpperCase()})} className="glass-input w-full rounded-lg px-4 py-2 border-2 font-bold" placeholder="Contoh: NUM" />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-6">
            <Button variant="ghost" onClick={closeModal}>Batal</Button>
            <Button variant="primary" onClick={handleSave} disabled={isCheckingLock}>
              {isCheckingLock ? 'Memeriksa...' : 'Simpan'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
