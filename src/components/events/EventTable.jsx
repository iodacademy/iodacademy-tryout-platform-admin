"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, onSnapshot, doc, deleteDoc } from "firebase/firestore";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { showConfirm, showToast, showError } from "@/lib/swal";

export default function EventTable() {
  const router = useRouter();
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const q = query(collection(db, "events"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const eventList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setEvents(eventList);
      setIsLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleDelete = async (evt) => {
    const result = await showConfirm({
      title: `Hapus Event: ${evt.name}?`,
      text: "Data event ini akan dihapus permanen.",
      confirmText: "Ya, Hapus Permanen",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "events", evt.id));
        showToast({ title: "Event berhasil dihapus", icon: "success" });
      } catch (error) {
        showError({ title: "Gagal Menghapus", text: error.message });
      }
    }
  };

  const filteredEvents = events.filter(evt => {
    const matchSearch = evt.name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || evt.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const getStatusBadge = (evt) => {
    switch(evt.status) {
      case 'draft': return <Badge variant="warning">Draft</Badge>;
      case 'buka': return <Badge variant="success">Pendaftaran Buka</Badge>;
      case 'berlangsung': return <Badge variant="primary">Sedang Berlangsung</Badge>;
      case 'selesai': return <Badge variant="neutral">Selesai</Badge>;
      default: return <Badge variant="slate">Tidak Diketahui</Badge>;
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    // Handle Firestore timestamp or ISO string
    const date = typeof dateString?.toDate === 'function' ? dateString.toDate() : new Date(dateString);
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const formatRupiah = (number) => {
    if (number === undefined || number === null) return 'Rp 0';
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(number);
  };

  return (
    <div className="glass-panel rounded-xl overflow-hidden">
      <div className="p-6 border-b border-white/40 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-4 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
            <input 
              type="text" 
              placeholder="Cari nama event..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input w-full pl-10 pr-4 py-2 rounded-lg text-sm"
            />
          </div>
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="glass-input rounded-lg px-4 py-2 text-sm text-slate-600 outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="buka">Buka</option>
            <option value="berlangsung">Berlangsung</option>
            <option value="selesai">Selesai</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-white/40 text-slate-600 font-semibold border-b border-white/60">
            <tr>
              <th className="px-6 py-4 rounded-tl-xl">Nama Event</th>
              <th className="px-6 py-4">Pelaksanaan</th>
              <th className="px-6 py-4">Harga</th>
              <th className="px-6 py-4">Kuota/Peserta</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right rounded-tr-xl">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {isLoading ? (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                    <p className="text-slate-400 text-sm">Memuat daftar event...</p>
                  </div>
                </td>
              </tr>
            ) : filteredEvents.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                  <span className="material-symbols-outlined text-4xl mb-2 opacity-50">event_busy</span>
                  <p>Tidak ada event yang ditemukan.</p>
                </td>
              </tr>
            ) : (
              filteredEvents.map((evt) => (
                <tr 
                  key={evt.id} 
                  onClick={() => router.push(`/admin/event/${evt.id}`)}
                  className="hover:bg-primary/5 transition-colors group cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <p className="font-bold text-on-surface text-base">{evt.name}</p>
                    <p className="text-xs text-slate-500 line-clamp-1">{evt.description}</p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-slate-700 bg-white/50 px-2 py-1 rounded inline-block w-max">
                        {formatDate(evt.eventDate || evt.startDate)}
                      </span>
                      <span className="text-xs text-slate-500 ml-1">sampai</span>
                      <span className="text-xs font-semibold text-slate-700 bg-white/50 px-2 py-1 rounded inline-block w-max">
                        {formatDate(evt.accessWindowEnd || evt.endDate)}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-primary">{formatRupiah(evt.price)}</p>
                    {evt.originalPrice && (
                      <p className="text-xs text-slate-400 line-through">{formatRupiah(evt.originalPrice)}</p>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-end gap-1">
                      <span className="font-bold text-on-surface text-lg">{evt.currentRegistrants || 0}</span>
                      <span className="text-slate-500 text-xs mb-1">/ {evt.quota || '∞'}</span>
                    </div>
                    {evt.quota && (
                      <div className="w-full bg-slate-200 rounded-full h-1.5 mt-1">
                        <div className="bg-primary h-1.5 rounded-full" style={{ width: `${Math.min(((evt.currentRegistrants || 0) / evt.quota) * 100, 100)}%` }}></div>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {getStatusBadge(evt)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2 transition-opacity" onClick={(e) => e.stopPropagation()}>
                      <Link href={`/admin/event/${evt.id}`}>
                        <Button variant="ghost" className="w-8 h-8 p-0 flex items-center justify-center bg-white text-primary border-primary rounded-lg" title="Edit">
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </Button>
                      </Link>
                      <Button variant="danger" onClick={() => handleDelete(evt)} className="w-8 h-8 p-0 flex items-center justify-center rounded-lg" title="Hapus">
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
    </div>
  );
}
