"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";
import { showConfirm, showError, showToast } from "@/lib/swal";

export default function PacketSelector({ tryoutId, onSelectPaket }) {
  const [pakets, setPakets] = useState([]);
  const [questionCounts, setQuestionCounts] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  // Function to manually refresh if real-time fails
  const refreshPakets = async () => {
    if (!tryoutId) return;
    setIsLoading(true);
    try {
      const paketsRef = collection(db, "tryouts", tryoutId, "pakets");
      const snap = await getDocs(paketsRef);
      const list = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true }));
      setPakets(list);
      
      // Sync counts
      const counts = {};
      for (const paket of list) {
        const qSnap = await getDocs(collection(db, "tryouts", tryoutId, "pakets", paket.id, "questions"));
        counts[paket.id] = qSnap.size;
      }
      setQuestionCounts(counts);
    } catch (err) {
      console.error("Manual refresh failed:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Listen to all packets in real-time
  useEffect(() => {
    if (!tryoutId) return;

    const paketsRef = collection(db, "tryouts", tryoutId, "pakets");
    const unsub = onSnapshot(
      paketsRef,
      { includeMetadataChanges: true }, // Catch local updates faster
      (snap) => {
        const list = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true }));
        
        console.log(`Paket updated: ${list.length} found`);
        setPakets(list);
        setIsLoading(false);

        // For each packet, count questions
        list.forEach(async (paket) => {
          try {
            const qSnap = await getDocs(
              collection(db, "tryouts", tryoutId, "pakets", paket.id, "questions")
            );
            setQuestionCounts(prev => ({ ...prev, [paket.id]: qSnap.size }));
          } catch {
            setQuestionCounts(prev => ({ ...prev, [paket.id]: 0 }));
          }
        });
      },
      (error) => {
        console.error("Firestore Listen Error:", error);
        setIsLoading(false);
      }
    );
    return () => unsub();
  }, [tryoutId]);

  const handleCreatePaket = async () => {
    setIsCreating(true);
    try {
      const nextOrder = pakets.length + 1;
      const randomStr = Math.random().toString(36).substring(2, 6);
      const customId = `paket_${nextOrder}_${randomStr}`;
      await setDoc(doc(db, "tryouts", tryoutId, "pakets", customId), {
        name: `Paket ${nextOrder}`,
        orderIndex: nextOrder,
        createdAt: serverTimestamp()
      });
      showToast({ title: `Paket ${nextOrder} berhasil dibuat!`, icon: "success" });
    } catch (err) {
      showError({ title: "Gagal Membuat Paket", text: err.message });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeletePaket = async (e, paket) => {
    e.stopPropagation();
    const count = questionCounts[paket.id] || 0;
    const result = await showConfirm({
      title: `Hapus ${paket.name}?`,
      text: count > 0
        ? `Paket ini memiliki <b>${count} soal</b> yang juga akan ikut terhapus. Tindakan tidak dapat dibatalkan.`
        : `Paket ini masih kosong. Yakin ingin menghapus?`,
      confirmText: "Ya, Hapus Paket",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444"
    });
    if (!result.isConfirmed) return;

    try {
      // Delete all questions inside first
      const qSnap = await getDocs(
        collection(db, "tryouts", tryoutId, "pakets", paket.id, "questions")
      );
      const deletions = qSnap.docs.map(d => deleteDoc(d.ref));
      await Promise.all(deletions);
      // Delete the packet doc itself
      await deleteDoc(doc(db, "tryouts", tryoutId, "pakets", paket.id));
      showToast({ title: `${paket.name} dihapus`, icon: "success" });
    } catch (err) {
      showError({ title: "Gagal Menghapus", text: err.message });
    }
  };

    const router = useRouter();
    const handleSelect = (paket) => {
      router.push(`/admin/tryout/${tryoutId}?tab=questions&paketId=${paket.id}`);
    };
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-12 text-slate-400 gap-3">
        <span className="material-symbols-outlined animate-spin text-4xl text-primary">progress_activity</span>
        <p className="text-sm font-medium">Memuat daftar paket...</p>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8">
      {/* Header */}
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">Pilih Paket Soal</h2>
          <p className="text-sm text-slate-500 mt-1">
            Setiap paket memiliki bank soal yang berbeda untuk kebutuhan drilling.
          </p>
        </div>
        <button 
          onClick={refreshPakets}
          className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-primary transition-all"
          title="Refresh Daftar Paket"
        >
          <span className="material-symbols-outlined text-[20px]">sync</span>
        </button>
      </div>

      {/* Grid Paket */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {pakets.map((paket) => {
          const count = questionCounts[paket.id];
          return (
            <div
              key={paket.id}
              onClick={() => handleSelect(paket)}
              className="group relative cursor-pointer bg-white border-2 border-slate-200 rounded-2xl p-5 flex flex-col items-center gap-3 hover:border-primary hover:shadow-lg hover:shadow-primary/10 hover:-translate-y-1 transition-all duration-200"
            >
              {/* Delete button */}
              <button
                onClick={(e) => handleDeletePaket(e, paket)}
                className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-50 text-red-400 opacity-0 group-hover:opacity-100 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all"
                title={`Hapus ${paket.name}`}
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
              </button>

              {/* Icon */}
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/10 to-blue-100 flex items-center justify-center group-hover:from-primary group-hover:to-primary/80 transition-all shadow-inner">
                <span className="material-symbols-outlined text-[28px] text-primary group-hover:text-white transition-colors">layers</span>
              </div>

              {/* Name */}
              <span className="font-extrabold text-slate-700 text-sm group-hover:text-primary transition-colors tracking-tight text-center">
                {paket.name}
              </span>

              {/* Question Count */}
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                count === undefined
                  ? "bg-slate-100 text-slate-400"
                  : count === 0
                    ? "bg-amber-100 text-amber-600"
                    : "bg-green-100 text-green-700"
              }`}>
                {count === undefined ? "..." : `${count} Soal`}
              </span>

              {/* Arrow */}
              <span className="material-symbols-outlined text-[16px] text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all">
                arrow_forward
              </span>
            </div>
          );
        })}

        {/* Add Packet Card */}
        <button
          onClick={handleCreatePaket}
          disabled={isCreating}
          className="group border-2 border-dashed border-slate-300 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 hover:border-primary hover:bg-primary/5 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed min-h-[160px]"
        >
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
            <span className="material-symbols-outlined text-[28px] text-slate-400 group-hover:text-primary transition-colors">
              {isCreating ? "progress_activity" : "add"}
            </span>
          </div>
          <span className="font-bold text-slate-400 text-sm group-hover:text-primary transition-colors">
            {isCreating ? "Membuat..." : `Tambah Paket ${pakets.length + 1}`}
          </span>
        </button>
      </div>

      {pakets.length === 0 && (
        <div className="mt-6 text-center text-sm text-slate-400 italic">
          Belum ada paket. Klik tombol <strong>Tambah Paket 1</strong> untuk mulai.
        </div>
      )}
    </div>
  );
}
