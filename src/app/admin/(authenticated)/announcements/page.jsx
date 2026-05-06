"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { announcementService } from "@/lib/announcementService";
import { showConfirm, showSuccess, showError } from "@/lib/swal";
import PageHeader from "@/components/ui/PageHeader";

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    setIsLoading(true);
    try {
      const data = await announcementService.getAllAnnouncements();
      setAnnouncements(data);
    } catch (error) {
      console.error(error);
      showError({ text: "Gagal mengambil data pengumuman" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      await announcementService.toggleActiveStatus(id, currentStatus);
      showSuccess({ text: `Pengumuman berhasil di${!currentStatus ? 'aktifkan' : 'nonaktifkan'}` });
      fetchAnnouncements();
    } catch (error) {
      console.error(error);
      showError({ text: "Gagal mengubah status pengumuman" });
    }
  };

  const handleDelete = async (id) => {
    const result = await showConfirm({
      title: 'Hapus Pengumuman?',
      text: 'Data yang dihapus tidak dapat dikembalikan.',
      confirmText: 'Ya, Hapus',
      icon: 'warning'
    });

    if (result.isConfirmed) {
      try {
        await announcementService.deleteAnnouncement(id);
        showSuccess({ text: "Pengumuman berhasil dihapus" });
        fetchAnnouncements();
      } catch (error) {
        console.error(error);
        showError({ text: "Gagal menghapus pengumuman" });
      }
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Manajemen Pengumuman" 
        description="Kelola pop-up pengumuman dan form feedback untuk peserta."
      >
        <Link 
          href="/admin/announcements/form"
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl font-bold hover:bg-blue-600 transition-colors"
        >
          <span className="material-symbols-outlined">add</span>
          Tambah Pengumuman
        </Link>
      </PageHeader>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-6 py-4 font-bold">Judul</th>
                <th className="px-6 py-4 font-bold">Tipe & Lokasi</th>
                <th className="px-6 py-4 font-bold">Periode Tayang</th>
                <th className="px-6 py-4 font-bold text-center">Status</th>
                <th className="px-6 py-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-500">
                    <span className="material-symbols-outlined animate-spin text-4xl text-slate-300 mb-2">progress_activity</span>
                    <p>Memuat data...</p>
                  </td>
                </tr>
              ) : announcements.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-500">
                    Belum ada data pengumuman.
                  </td>
                </tr>
              ) : (
                announcements.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-1 capitalize">{item.popupStyle?.replace('-', ' ')}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-bold mb-1 capitalize">
                        {item.contentType}
                      </span>
                      <p className="text-xs text-slate-500 truncate max-w-[200px]" title={item.locations?.join(', ')}>
                        {item.locations?.includes('all') ? 'Semua Halaman' : item.locations?.join(', ')}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs text-slate-600">
                        <p><span className="font-medium">Mulai:</span> {item.startTime?.toLocaleString('id-ID')}</p>
                        <p><span className="font-medium">Selesai:</span> {item.endTime?.toLocaleString('id-ID')}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleToggleStatus(item.id, item.isActive)}
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                          item.isActive 
                            ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {item.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {item.contentType === 'feedback' && (
                          <Link
                            href={`/admin/announcements/${item.id}/submissions`}
                            className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center hover:bg-amber-100 transition-colors"
                            title="Lihat Feedback"
                          >
                            <span className="material-symbols-outlined text-[18px]">forum</span>
                          </Link>
                        )}
                        <Link
                          href={`/admin/announcements/form?id=${item.id}`}
                          className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors"
                          title="Edit"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </Link>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-100 transition-colors"
                          title="Hapus"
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
