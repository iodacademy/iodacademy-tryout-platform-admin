"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, updateDoc, addDoc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { showToast, showError, showConfirm } from "@/lib/swal";
import Button from "@/components/ui/Button";
import PackageCard from "@/components/packages/PackageCard";
import PackageEditPanel from "@/components/packages/PackageEditPanel";
import BulkImportPackagesModal from "@/components/packages/BulkImportPackagesModal";
import PageHeader from "@/components/ui/PageHeader";

export default function PackagesSettingsPage() {
  const [packages, setPackages] = useState([]);
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);

  // Fetch Packages dari Firestore
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "packages"), (snapshot) => {
      const pkgList = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      
      // Sorting khusus berdasarkan nama (Silver -> Gold -> Diamond -> lainnya)
      const sortOrder = { "Silver": 1, "Gold": 2, "Diamond": 3 };
      pkgList.sort((a, b) => (sortOrder[a.name] || 99) - (sortOrder[b.name] || 99));
      
      setPackages(pkgList);
      setIsLoading(false);
    }, (error) => {
      console.error("Error fetching packages:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAddNew = () => {
    setSelectedPkg({
      name: "Paket Baru",
      badgeLabel: "",
      quotaAmount: 5,
      price: 0,
      originalPrice: 0,
      midtransItemId: "",
      isFeatured: false,
      isActive: false,
      color: "blue",
      description: "",
      features: [""],
      phase: "mvp"
    });
  };

  const handleSave = async (updatedPkg) => {
    try {
      const payload = { ...updatedPkg };
      
      if (updatedPkg.id) {
        // Mode Update
        delete payload.id; 
        payload.updatedAt = serverTimestamp();
        await updateDoc(doc(db, "packages", updatedPkg.id), payload);
        showToast({ title: `Paket "${updatedPkg.name}" diperbarui!`, icon: "success" });
      } else {
        // Mode Create (Baru)
        payload.createdAt = serverTimestamp();
        payload.updatedAt = serverTimestamp();
        
        // Generate Human-Readable ID: pkg_{slug}_{random4}
        const slug = payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
        const randomStr = Math.random().toString(36).substring(2, 6);
        const customId = `pkg_${slug || 'new'}_${randomStr}`;
        
        await setDoc(doc(db, "packages", customId), payload);
        updatedPkg.id = customId;
        showToast({ title: "Paket baru berhasil ditambahkan!", icon: "success" });
      }
      
      setSelectedPkg(updatedPkg);
    } catch (error) {
      showError({ title: "Gagal Menyimpan", text: error.message });
    }
  };

  const handleDelete = async (pkgToDelete) => {
    const result = await showConfirm({
      title: `Hapus Paket: ${pkgToDelete.name}?`,
      text: "Data paket langganan ini akan dihapus permanen.",
      confirmText: "Ya, Hapus Permanen",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "packages", pkgToDelete.id));
        showToast({ title: "Paket berhasil dihapus", icon: "success" });
        setSelectedPkg(null);
      } catch (error) {
        showError({ title: "Gagal Menghapus", text: error.message });
      }
    }
  };

  return (
    <div className="space-y-6 h-[calc(100vh-100px)] flex flex-col">
      {/* Page Header Global */}
      <PageHeader 
        title="Manajemen Paket" 
        subtitle="Konfigurasi paket langganan. Klik kartu untuk mengedit atau tambah paket baru."
      >
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => setShowImportModal(true)} className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">upload_file</span>
            Import Excel
          </Button>
          <Button variant="primary" onClick={handleAddNew} className="shadow-lg shadow-primary/30 flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">add_circle</span>
            Tambah Paket Baru
          </Button>
        </div>
      </PageHeader>

      {/* Split Layout */}
      <div className="flex-1 flex gap-6 overflow-hidden min-h-0">
        {/* Left: Package Cards Grid */}
        <div
          className={`flex flex-col gap-4 overflow-y-auto custom-scrollbar transition-all duration-300 ${
            selectedPkg ? "w-full lg:w-1/2 xl:w-2/5" : "w-full"
          }`}
        >
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <span className="material-symbols-outlined animate-spin text-4xl text-primary mb-4">progress_activity</span>
              <p>Memuat paket...</p>
            </div>
          ) : packages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 glass-panel rounded-2xl">
              <span className="material-symbols-outlined text-4xl mb-4 opacity-50">inventory_2</span>
              <p>Belum ada paket. Silakan tambah paket baru.</p>
            </div>
          ) : (
            packages.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                isSelected={selectedPkg?.id === pkg.id}
                onSelect={setSelectedPkg}
              />
            ))
          )}
        </div>

        {/* Right: Inline Edit Panel */}
        {selectedPkg && (
          <div className="flex-1 overflow-hidden animate-in slide-in-from-right-5 duration-300">
            <PackageEditPanel
              pkg={selectedPkg}
              onClose={() => setSelectedPkg(null)}
              onSave={handleSave}
              onDelete={handleDelete}
            />
          </div>
        )}
      </div>

      <BulkImportPackagesModal 
        isOpen={showImportModal} 
        onClose={() => setShowImportModal(false)} 
      />
    </div>
  );
}
