"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { announcementService } from "@/lib/announcementService";
import { showSuccess, showError } from "@/lib/swal";
import PageHeader from "@/components/ui/PageHeader";

// Dynamically import ReactQuill to avoid SSR issues
const ReactQuill = dynamic(() => import("react-quill"), { ssr: false });
import "react-quill/dist/quill.snow.css";

const LOCATIONS = [
  { id: "all", label: "Semua Halaman" },
  { id: "/dashboard", label: "Dashboard / Beranda" },
  { id: "/tryout-saya", label: "Tryout Saya" },
  { id: "/katalog-tryout", label: "Katalog Tryout" },
];

const POPUP_STYLES = [
  { id: "center", label: "Tengah Layar (Modal)" },
  { id: "full-screen", label: "Satu Layar Penuh" },
  { id: "bottom-right", label: "Pojok Kanan Bawah" },
  { id: "top-right", label: "Pojok Kanan Atas" },
  { id: "alert", label: "Banner Alert Atas" },
];

const CONTENT_TYPES = [
  { id: "info", label: "Informasi / Pengumuman Biasa" },
  { id: "feedback", label: "Formulir Feedback" },
  { id: "event", label: "Promosi Event" },
];

const FIELD_TYPES = [
  { id: "text", label: "Teks Pendek" },
  { id: "textarea", label: "Teks Panjang" },
  { id: "radio", label: "Pilihan Tunggal (Radio)" },
  { id: "select", label: "Pilihan Dropdown" },
];

export default function AnnouncementFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get('id');

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    content: "",
    isActive: true,
    startTime: "",
    endTime: "",
    locations: ["/dashboard"],
    popupStyle: "center",
    contentType: "info",
    isDismissible: true,
    reappearDuration: 24, // in hours
    actionText: "",
    actionLink: "",
    formSchema: [],
  });

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const data = await announcementService.getAnnouncementById(id);
      if (data) {
        // Format dates for input[type="datetime-local"]
        const formatDateTime = (date) => {
          if (!date) return "";
          const d = new Date(date);
          d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
          return d.toISOString().slice(0, 16);
        };

        setFormData({
          ...data,
          startTime: formatDateTime(data.startTime),
          endTime: formatDateTime(data.endTime),
          locations: data.locations || [],
          formSchema: data.formSchema || [],
        });
      }
    } catch (error) {
      console.error(error);
      showError({ text: "Gagal mengambil data" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === 'checkbox' && name !== 'locations') {
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleLocationToggle = (locId) => {
    setFormData(prev => {
      const isSelected = prev.locations.includes(locId);
      if (locId === 'all') {
        return { ...prev, locations: isSelected ? [] : ['all'] };
      }
      
      let newLocations = isSelected 
        ? prev.locations.filter(id => id !== locId)
        : [...prev.locations.filter(id => id !== 'all'), locId];
      
      return { ...prev, locations: newLocations };
    });
  };

  const handleContentChange = (content) => {
    setFormData(prev => ({ ...prev, content }));
  };

  // --- Dynamic Form Builder ---
  const addFormField = () => {
    setFormData(prev => ({
      ...prev,
      formSchema: [
        ...prev.formSchema,
        { id: Date.now().toString(), type: 'text', label: '', required: false, options: '' }
      ]
    }));
  };

  const updateFormField = (index, field, value) => {
    setFormData(prev => {
      const newSchema = [...prev.formSchema];
      newSchema[index][field] = value;
      return { ...prev, formSchema: newSchema };
    });
  };

  const removeFormField = (index) => {
    setFormData(prev => {
      const newSchema = [...prev.formSchema];
      newSchema.splice(index, 1);
      return { ...prev, formSchema: newSchema };
    });
  };

  const handleSave = async () => {
    if (!formData.title || !formData.startTime || !formData.endTime) {
      showError({ text: "Mohon lengkapi data yang wajib diisi" });
      return;
    }

    setIsSaving(true);
    try {
      // Process form schema if feedback type
      const processedSchema = formData.contentType === 'feedback' 
        ? formData.formSchema.map(field => ({
            ...field,
            options: typeof field.options === 'string' 
              ? field.options.split(',').map(o => o.trim()).filter(Boolean) 
              : field.options
          }))
        : [];

      const payload = {
        ...formData,
        formSchema: processedSchema
      };

      if (id) {
        await announcementService.updateAnnouncement(id, payload);
        showSuccess({ text: "Pengumuman berhasil diubah" });
      } else {
        await announcementService.createAnnouncement(payload);
        showSuccess({ text: "Pengumuman berhasil ditambahkan" });
      }
      router.push("/admin/announcements");
    } catch (error) {
      console.error(error);
      showError({ text: "Terjadi kesalahan saat menyimpan" });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center">Memuat...</div>;

  return (
    <div className="space-y-6 pb-24">
      <PageHeader 
        title={id ? "Edit Pengumuman" : "Tambah Pengumuman"} 
        description="Atur konten, jadwal, dan lokasi pop-up pengumuman."
      >
        <Link 
          href="/admin/announcements"
          className="text-slate-500 hover:text-slate-700 font-medium px-4 py-2"
        >
          Batal
        </Link>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 bg-primary text-white px-6 py-2 rounded-xl font-bold hover:bg-blue-600 transition-colors disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[20px]">save</span>
          {isSaving ? "Menyimpan..." : "Simpan"}
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Kolom Kiri: Pengaturan Utama & Konten */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Judul Pengumuman <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                placeholder="Contoh: Maintenance Server, Survey Kepuasan..."
              />
              <p className="text-xs text-slate-500 mt-1">Hanya untuk identifikasi di panel admin.</p>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Isi Pengumuman <span className="text-red-500">*</span></label>
              <div className="rounded-xl overflow-hidden border border-slate-200">
                <ReactQuill 
                  theme="snow" 
                  value={formData.content} 
                  onChange={handleContentChange}
                  className="bg-white h-[250px] pb-10"
                />
              </div>
            </div>

            {/* Tombol CTA Tambahan (Opsional) */}
            {(formData.contentType === 'info' || formData.contentType === 'event') && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Teks Tombol CTA (Opsional)</label>
                  <input
                    type="text"
                    name="actionText"
                    value={formData.actionText}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
                    placeholder="Contoh: Daftar Sekarang"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Link Tombol CTA (Opsional)</label>
                  <input
                    type="url"
                    name="actionLink"
                    value={formData.actionLink}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
                    placeholder="https://..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* Form Builder (Khusus Tipe Feedback) */}
          {formData.contentType === 'feedback' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6 border-l-4 border-l-amber-500">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Pembuat Form Dinamis</h3>
                  <p className="text-sm text-slate-500">Buat pertanyaan untuk mendapatkan feedback dari peserta.</p>
                </div>
                <button
                  onClick={addFormField}
                  className="flex items-center gap-1 text-sm font-bold text-primary hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span> Tambah Kolom
                </button>
              </div>

              <div className="space-y-4">
                {formData.formSchema.length === 0 && (
                  <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-500">
                    Belum ada pertanyaan. Klik tombol tambah untuk memulai.
                  </div>
                )}
                
                {formData.formSchema.map((field, index) => (
                  <div key={field.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex gap-4 items-start relative">
                    <div className="flex-1 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Pertanyaan / Label</label>
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) => updateFormField(index, 'label', e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                            placeholder="Tulis pertanyaan..."
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Tipe Input</label>
                          <select
                            value={field.type}
                            onChange={(e) => updateFormField(index, 'type', e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                          >
                            {FIELD_TYPES.map(t => (
                              <option key={t.id} value={t.id}>{t.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Options input for radio/select */}
                      {(field.type === 'radio' || field.type === 'select') && (
                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Pilihan (Pisahkan dengan koma)</label>
                          <input
                            type="text"
                            value={typeof field.options === 'object' ? field.options.join(', ') : field.options}
                            onChange={(e) => updateFormField(index, 'options', e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                            placeholder="Sangat Baik, Baik, Cukup, Kurang"
                          />
                        </div>
                      )}

                      <div>
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) => updateFormField(index, 'required', e.target.checked)}
                            className="rounded text-primary focus:ring-primary"
                          />
                          <span className="font-medium text-slate-600">Wajib Diisi</span>
                        </label>
                      </div>
                    </div>
                    <button
                      onClick={() => removeFormField(index)}
                      className="text-slate-400 hover:text-red-500 transition-colors p-2"
                      title="Hapus"
                    >
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Kolom Kanan: Pengaturan Jadwal, Lokasi, Tampilan */}
        <div className="space-y-6">
          {/* Jadwal */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 border-b border-slate-100 pb-2">Jadwal Penayangan</h3>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Waktu Mulai <span className="text-red-500">*</span></label>
              <input
                type="datetime-local"
                name="startTime"
                value={formData.startTime}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Waktu Berakhir <span className="text-red-500">*</span></label>
              <input
                type="datetime-local"
                name="endTime"
                value={formData.endTime}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Konfigurasi Tampilan */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <h3 className="font-bold text-slate-800 border-b border-slate-100 pb-2">Pengaturan Pop-up</h3>
            
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Tipe Konten</label>
              <select
                name="contentType"
                value={formData.contentType}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
              >
                {CONTENT_TYPES.map(type => (
                  <option key={type.id} value={type.id}>{type.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Gaya Tampilan</label>
              <select
                name="popupStyle"
                value={formData.popupStyle}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary bg-white"
              >
                {POPUP_STYLES.map(style => (
                  <option key={style.id} value={style.id}>{style.label}</option>
                ))}
              </select>

              {/* Preview Ilustrasi Pop-up */}
              <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-4">
                <div className="relative w-32 h-20 bg-slate-200 rounded-md overflow-hidden border border-slate-300 shadow-inner flex-shrink-0">
                  {/* Header Skeleton */}
                  <div className="absolute top-0 left-0 right-0 h-2 bg-slate-300 border-b border-slate-300/50"></div>
                  
                  {formData.popupStyle === 'center' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <div className="w-16 h-10 bg-white rounded shadow-sm border border-slate-200"></div>
                    </div>
                  )}
                  {formData.popupStyle === 'full-screen' && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <div className="w-28 h-16 bg-white rounded shadow-sm border border-slate-200"></div>
                    </div>
                  )}
                  {formData.popupStyle === 'bottom-right' && (
                    <div className="absolute bottom-1 right-1 w-12 h-8 bg-white rounded shadow-sm border border-slate-200"></div>
                  )}
                  {formData.popupStyle === 'top-right' && (
                    <div className="absolute top-3 right-1 w-12 h-8 bg-white rounded shadow-sm border border-slate-200"></div>
                  )}
                  {formData.popupStyle === 'alert' && (
                    <div className="absolute top-0 left-0 right-0 h-4 bg-primary shadow-sm"></div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700">Preview Tampilan</p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Ilustrasi letak dan ukuran pop-up saat dilihat oleh peserta di layar mereka.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPreviewModal(true)}
                    className="mt-2 text-xs font-bold text-primary hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">visibility</span>
                    Lihat Preview Asli
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                <div className="flex items-center h-5 mt-0.5">
                  <input
                    type="checkbox"
                    name="isDismissible"
                    checked={formData.isDismissible}
                    onChange={handleChange}
                    className="w-4 h-4 rounded text-primary focus:ring-primary border-slate-300"
                  />
                </div>
                <div className="flex-1">
                  <span className="block text-sm font-bold text-slate-700">Bisa Ditutup (Dismissible)</span>
                  <span className="block text-xs text-slate-500 mt-0.5">Jika di-uncheck, user wajib merespons dan tidak ada tombol X.</span>
                </div>
              </label>
            </div>

            {formData.isDismissible && (
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Munculkan Lagi Setelah (Jam)</label>
                <input
                  type="number"
                  name="reappearDuration"
                  min="0"
                  value={formData.reappearDuration}
                  onChange={handleChange}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
                <p className="text-xs text-slate-500 mt-1">Waktu agar pop-up tampil kembali (setelah ditutup) selama masih dalam periode aktif. Isi 0 jika tidak ingin dimunculkan lagi selamanya.</p>
              </div>
            )}
          </div>

          {/* Lokasi */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 border-b border-slate-100 pb-2">Lokasi Penayangan</h3>
            <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
              {LOCATIONS.map(loc => (
                <label key={loc.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.locations.includes(loc.id)}
                    onChange={() => handleLocationToggle(loc.id)}
                    className="w-4 h-4 rounded text-primary focus:ring-primary border-slate-300"
                  />
                  <span className="text-sm font-medium text-slate-700">{loc.label}</span>
                </label>
              ))}
            </div>
          </div>
          
        </div>
      </div>

      {/* Real Preview Modal */}
      {showPreviewModal && (
        <PreviewRenderer 
          popup={formData} 
          onClose={() => setShowPreviewModal(false)} 
        />
      )}
    </div>
  );
}

function PreviewRenderer({ popup, onClose }) {
  const renderContent = () => (
    <div className="space-y-4">
      {popup.title && <h2 className="text-xl font-bold text-slate-800">{popup.title}</h2>}
      
      <div 
        className="prose prose-sm max-w-none text-slate-600"
        dangerouslySetInnerHTML={{ __html: popup.content || '<p class="text-slate-400 italic">Konten kosong...</p>' }}
      />

      {(popup.contentType === 'info' || popup.contentType === 'event') && popup.actionLink && (
        <div className="pt-4 mt-4 border-t border-slate-100">
          <a 
            href="#"
            onClick={(e) => e.preventDefault()}
            className="inline-block w-full text-center bg-primary text-white px-6 py-2.5 rounded-xl font-bold transition-colors shadow-md shadow-blue-500/20 opacity-80 cursor-not-allowed"
          >
            {popup.actionText || 'Klik Disini'}
          </a>
        </div>
      )}

      {popup.contentType === 'feedback' && popup.formSchema && popup.formSchema.length > 0 && (
        <form onSubmit={(e) => { e.preventDefault(); alert("Ini hanya preview"); }} className="pt-4 mt-4 border-t border-slate-100 space-y-4">
          {popup.formSchema.map((field) => (
            <div key={field.id} className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                {field.label || 'Pertanyaan Baru'} {field.required && <span className="text-red-500">*</span>}
              </label>
              
              {field.type === 'text' && (
                <input
                  type="text"
                  disabled
                  placeholder="Input Teks..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 cursor-not-allowed"
                />
              )}
              
              {field.type === 'textarea' && (
                <textarea
                  disabled
                  placeholder="Input Teks Panjang..."
                  rows="3"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 cursor-not-allowed"
                />
              )}
              
              {field.type === 'select' && (
                <select
                  disabled
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 cursor-not-allowed"
                >
                  <option value="">-- Pilih --</option>
                  {(typeof field.options === 'string' ? field.options.split(',') : field.options || []).map((opt, i) => (
                    <option key={i} value={opt}>{opt.trim()}</option>
                  ))}
                </select>
              )}

              {field.type === 'radio' && (
                <div className="space-y-2 mt-2">
                  {(typeof field.options === 'string' ? field.options.split(',') : field.options || []).map((opt, i) => (
                    <label key={i} className="flex items-center gap-2 cursor-not-allowed opacity-70">
                      <input
                        type="radio"
                        disabled
                        className="text-primary"
                      />
                      <span className="text-sm text-slate-600">{opt.trim()}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}

          <button
            type="button"
            className="w-full mt-4 bg-primary text-white px-6 py-2.5 rounded-xl font-bold opacity-50 cursor-not-allowed shadow-md"
          >
            Kirim Tanggapan
          </button>
        </form>
      )}
    </div>
  );

  const Wrapper = ({ children, className = "" }) => (
    <div className={`bg-white shadow-2xl overflow-hidden relative ${className}`}>
      <div className="absolute top-0 left-0 bg-amber-500 text-white text-[10px] font-bold px-2 py-1 rounded-br-lg z-20 shadow-sm">
        MODE PREVIEW
      </div>
      {popup.isDismissible && (
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-1 rounded-full transition-colors z-10"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      )}
      {/* If not dismissible, add a close button anyway JUST FOR PREVIEW so admin is not stuck */}
      {!popup.isDismissible && (
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-white bg-red-500 hover:bg-red-600 text-[10px] font-bold px-2 py-1 rounded transition-colors z-10"
        >
          Tutup Preview
        </button>
      )}
      {children}
    </div>
  );

  switch (popup.popupStyle) {
    case 'full-screen':
      return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 animate-in fade-in duration-300">
          <Wrapper className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-8">
            {renderContent()}
          </Wrapper>
        </div>
      );
      
    case 'alert':
      return (
        <div className="fixed top-0 left-0 right-0 z-[100] animate-in slide-in-from-top duration-300">
          <Wrapper className="w-full p-4 border-b-4 border-primary">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex-1 mt-6">
                {renderContent()}
              </div>
            </div>
          </Wrapper>
        </div>
      );

    case 'bottom-right':
      return (
        <div className="fixed bottom-6 right-6 z-[100] animate-in slide-in-from-bottom-8 duration-300">
          <Wrapper className="w-full max-w-sm rounded-2xl p-6 border border-slate-100">
            <div className="mt-4">{renderContent()}</div>
          </Wrapper>
        </div>
      );

    case 'top-right':
      return (
        <div className="fixed top-6 right-6 z-[100] animate-in slide-in-from-top-8 duration-300">
          <Wrapper className="w-full max-w-sm rounded-2xl p-6 border border-slate-100">
            <div className="mt-4">{renderContent()}</div>
          </Wrapper>
        </div>
      );

    case 'center':
    default:
      return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-300">
          <Wrapper className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-6 animate-in zoom-in-95 duration-300">
            <div className="mt-4">{renderContent()}</div>
          </Wrapper>
        </div>
      );
  }
}
