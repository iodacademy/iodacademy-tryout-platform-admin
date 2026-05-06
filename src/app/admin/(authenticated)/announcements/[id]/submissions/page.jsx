"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { announcementService } from "@/lib/announcementService";
import { showError } from "@/lib/swal";
import PageHeader from "@/components/ui/PageHeader";
import * as XLSX from "xlsx";

export default function SubmissionsPage({ params }) {
  const { id } = params;
  const router = useRouter();

  const [announcement, setAnnouncement] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [annData, subsData] = await Promise.all([
        announcementService.getAnnouncementById(id),
        announcementService.getSubmissions(id)
      ]);
      setAnnouncement(annData);
      setSubmissions(subsData);
    } catch (error) {
      console.error(error);
      showError({ text: "Gagal mengambil data submission" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportExcel = () => {
    if (submissions.length === 0) {
      showError({ text: "Tidak ada data untuk diekspor" });
      return;
    }

    try {
      // Setup columns based on form schema
      const formSchema = announcement?.formSchema || [];
      const headers = ['Tanggal', 'Email User', 'ID User', ...formSchema.map(f => f.label)];

      // Format data rows
      const rows = submissions.map(sub => {
        const row = [
          sub.submittedAt?.toLocaleString('id-ID'),
          sub.userEmail || '-',
          sub.userId || '-'
        ];

        formSchema.forEach(field => {
          row.push(sub.answers?.[field.id] || '-');
        });

        return row;
      });

      // Create Worksheet
      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      
      // Auto-size columns slightly
      const wscols = headers.map(h => ({ wch: Math.max(15, h.length + 5) }));
      worksheet['!cols'] = wscols;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Submissions");

      // Export file
      XLSX.writeFile(workbook, `Feedback_${announcement.title.replace(/[^a-z0-9]/gi, '_')}.xlsx`);
    } catch (error) {
      console.error(error);
      showError({ text: "Gagal mengekspor data ke Excel" });
    }
  };

  if (isLoading) return <div className="p-8 text-center">Memuat...</div>;

  const formSchema = announcement?.formSchema || [];

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Data Hasil Feedback" 
        description={`Melihat hasil submission untuk pengumuman: ${announcement?.title}`}
      >
        <Link 
          href="/admin/announcements"
          className="text-slate-500 hover:text-slate-700 font-medium px-4 py-2"
        >
          Kembali
        </Link>
        <button
          onClick={handleExportExcel}
          disabled={submissions.length === 0}
          className="flex items-center gap-2 bg-emerald-500 text-white px-4 py-2 rounded-xl font-bold hover:bg-emerald-600 transition-colors disabled:opacity-50"
        >
          <span className="material-symbols-outlined">download</span>
          Export Excel (.xlsx)
        </button>
      </PageHeader>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 whitespace-nowrap">
              <tr>
                <th className="px-6 py-4 font-bold">Tanggal</th>
                <th className="px-6 py-4 font-bold">User</th>
                {formSchema.map((field) => (
                  <th key={field.id} className="px-6 py-4 font-bold min-w-[150px]">{field.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={formSchema.length + 2} className="px-6 py-8 text-center text-slate-500">
                    Belum ada data hasil feedback.
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-slate-500">
                      {sub.submittedAt?.toLocaleString('id-ID')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="font-medium text-slate-800">{sub.userEmail || '-'}</p>
                      <p className="text-xs text-slate-400">{sub.userId || '-'}</p>
                    </td>
                    {formSchema.map((field) => (
                      <td key={field.id} className="px-6 py-4 text-slate-700 max-w-xs truncate" title={sub.answers?.[field.id]}>
                        {sub.answers?.[field.id] || '-'}
                      </td>
                    ))}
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
