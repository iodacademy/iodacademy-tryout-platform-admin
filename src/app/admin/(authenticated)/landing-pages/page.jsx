"use client";

import { useState, useEffect } from "react";
import { collection, getDocs, doc, deleteDoc, setDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { showToast, showConfirm, showError } from "@/lib/swal";
import PageHeader from "@/components/ui/PageHeader";

export default function LandingPagesList() {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchPages = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "landing_pages"));
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPages(data);
    } catch (err) {
      console.error(err);
      showToast({ title: "Gagal memuat data landing page", icon: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPages();
  }, []);

  const handleDelete = async (id) => {
    const result = await showConfirm({
      title: "Hapus Landing Page?",
      text: `Yakin ingin menghapus landing page "<b>${id}</b>"?<br/>Aksi ini tidak dapat dibatalkan.`,
      icon: "warning",
      confirmText: "Ya, Hapus",
      confirmColor: "#ef4444",
    });

    if (!result.isConfirmed) return;

    try {
      await deleteDoc(doc(db, "landing_pages", id));
      showToast({ title: "Berhasil dihapus!", icon: "success" });
      fetchPages();
    } catch (err) {
      console.error(err);
      showToast({ title: "Gagal menghapus", icon: "error" });
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      await setDoc(doc(db, "landing_pages", id), { status: newStatus }, { merge: true });
      showToast({ title: "Status berhasil diubah!", icon: "success" });
      fetchPages();
    } catch (err) {
      console.error(err);
      showToast({ title: "Gagal mengubah status", icon: "error" });
    }
  };

  const handleSetMain = async (id, isMain) => {
    try {
      if (isMain) {
        // Find if there's already a main page
        const currentMains = pages.filter(p => p.isMain === true && p.id !== id);
        
        // Turn off others gracefully
        const updatePromises = currentMains.map(async (p) => {
          try {
            await setDoc(doc(db, "landing_pages", p.id), { isMain: false }, { merge: true });
          } catch (e) {
            console.warn("Failed to update old main page", p.id, e);
          }
        });
        await Promise.all(updatePromises);
      }
      
      await setDoc(doc(db, "landing_pages", id), { isMain }, { merge: true });
      showToast({ title: isMain ? "Berhasil diatur sebagai Utama" : "Status Utama dihapus", icon: "success" });
      fetchPages();
    } catch (err) {
      console.error(err);
      showError({ title: "Gagal mengubah status utama", text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Daftar Landing Page" 
        actionLabel="+ Buat Landing Page Baru"
        onAction={() => window.open('/admin/generator', '_blank')}
      />

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-xs font-bold">
              <tr>
                <th className="px-6 py-4">Nama & Slug</th>
                <th className="px-6 py-4">Tema</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-center">LP Utama</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-500">
                    <span className="material-symbols-outlined animate-spin text-3xl">progress_activity</span>
                    <p className="mt-2 text-xs">Memuat data...</p>
                  </td>
                </tr>
              ) : pages.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-500">
                    Belum ada Landing Page yang dibuat.
                  </td>
                </tr>
              ) : (
                pages.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{p.name || 'Tanpa Nama'}</div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">link</span>
                        <a 
                          href={`${process.env.NEXT_PUBLIC_USER_APP_URL || 'http://localhost:3001'}/promo/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-blue-600 hover:underline transition-colors"
                        >
                          /promo/{p.slug}
                        </a>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md text-xs font-bold capitalize">
                        {p.theme || 'BUMN'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <select 
                        value={p.status || (p.isActive !== false ? 'published' : 'inactive')}
                        onChange={(e) => handleStatusChange(p.id, e.target.value)}
                        className={`text-xs font-bold rounded-lg px-2.5 py-1.5 outline-none border cursor-pointer ${
                          (p.status || (p.isActive !== false ? 'published' : 'inactive')) === 'published' ? 'bg-green-50 text-green-700 border-green-200' :
                          p.status === 'archived' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-slate-100 text-slate-600 border-slate-300'
                        }`}
                      >
                        <option value="published">🟢 Published (Aktif)</option>
                        <option value="inactive">⚪ Inactive (Nonaktif)</option>
                        <option value="archived">📦 Archived (Arsip)</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          className="sr-only peer" 
                          checked={p.isMain === true}
                          onChange={(e) => handleSetMain(p.id, e.target.checked)}
                        />
                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => window.open(`/admin/generator?id=${p.id}`, '_blank')}
                          className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 flex items-center justify-center transition-colors"
                          title="Edit Landing Page"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button 
                          onClick={() => handleDelete(p.id)}
                          className="w-8 h-8 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center transition-colors"
                          title="Hapus Landing Page"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
