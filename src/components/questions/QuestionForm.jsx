"use client";

import { useState, useEffect } from "react";
import { db, storage } from "@/lib/firebase";
import { collection, doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import Button from "@/components/ui/Button";
import OptionInput from "./OptionInput";
import MediaUploader from "./MediaUploader";
import { showToast, showError, showConfirm } from "@/lib/swal";
import { compressImage } from "@/lib/imageUtils";

export default function QuestionForm({ tryoutId, paketId, jenisTestId, subtestId, testSlug = "general", subtestScoringType, question, onSave, onCancel }) {
  const [formData, setFormData] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  // Keep track of raw File objects to upload upon saving
  const [pendingFiles, setPendingFiles] = useState({});

  useEffect(() => {
    if (question === 'new') {
      setFormData({
        text: "",
        images: [],
        scoringType: subtestScoringType || "binary",
        options: [
          { id: "new-A", text: "", image: null, imageUrl: null, isCorrect: true, score: 5 },
          { id: "new-B", text: "", image: null, imageUrl: null, isCorrect: false, score: 0 },
          { id: "new-C", text: "", image: null, imageUrl: null, isCorrect: false, score: 0 },
          { id: "new-D", text: "", image: null, imageUrl: null, isCorrect: false, score: 0 },
          { id: "new-E", text: "", image: null, imageUrl: null, isCorrect: false, score: 0 },
        ],
        explanation: "",
        explanationMedia: { image: null, video: null, document: null }
      });
      setPendingFiles({});
    } else if (question) {
      // Normalisasi: konversi format "correctIndex" (dari import) ke format "isCorrect" (editor)
      const normalizeOptions = (opts, correctIndex, weightedScores) => {
        if (!opts || opts.length === 0) return [];
        return opts.map((opt, i) => {
          const normalized = { ...opt };
          // Normalisasi nama field gambar (import pakai imageUrl, editor pakai image)
          if (!normalized.image && normalized.imageUrl) {
            normalized.image = normalized.imageUrl;
          }
          if (!normalized.imageUrl && normalized.image) {
            normalized.imageUrl = normalized.image;
          }

          // Jika belum punya isCorrect, derive dari correctIndex
          if (normalized.isCorrect === undefined || normalized.isCorrect === null) {
            if (correctIndex !== undefined && correctIndex !== null) {
              normalized.isCorrect = i === correctIndex;
              normalized.score = i === correctIndex ? 5 : 0;
            } else if (weightedScores && weightedScores[i] !== undefined) {
              normalized.score = weightedScores[i];
              normalized.isCorrect = false;
            }
          }
          return normalized;
        });
      };

      const normalizedOptions = normalizeOptions(
        question.options, 
        question.correctIndex, 
        question.weightedScores
      );

      setFormData({ 
        ...question,
        options: normalizedOptions,
        images: question.images || [],
      });
      setPendingFiles({});
    }
  }, [question]);

  useEffect(() => {
    const handleSaveTrigger = (e) => {
      if (e.detail.tab === 'questions' && !isSaving) {
        performSave();
      }
    };
    window.addEventListener('trigger-save', handleSaveTrigger);
    return () => window.removeEventListener('trigger-save', handleSaveTrigger);
  }, [formData, isSaving, tryoutId, jenisTestId, subtestId, pendingFiles]);

  // Removed auto-reset to True/False for binary scoring 
  // since Fixed Point usually uses Multiple Choice (A-B-C-D-E).

  useEffect(() => {
    const handleDeleteTrigger = async (e) => {
      if (e.detail.tab === 'questions') {
        try {
          if (formData.id) {
            await deleteDoc(doc(db, "tryouts", tryoutId, "questions", formData.id));
            showToast({ title: "Soal dihapus", icon: "success" });
          }
          onCancel();
        } catch (err) {
          showError({ title: "Gagal Menghapus", text: err.message });
        }
      }
    };
    window.addEventListener('trigger-delete', handleDeleteTrigger);
    return () => window.removeEventListener('trigger-delete', handleDeleteTrigger);
  }, [formData, tryoutId, onCancel]);

  if (!formData) return null;

  // --- Helper: Upload File ---
  const uploadFileIfPending = async (fileKey, pathPrefix) => {
    const file = pendingFiles[fileKey];
    if (file) {
      const ext = file.name.split('.').pop();
      const storageRef = ref(storage, `${pathPrefix}_${Date.now()}.${ext}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      return url;
    }
    return null;
  };

  const performSave = async () => {
    if (!formData.text && formData.images.length === 0) {
      return showError({ title: "Validasi Gagal", text: "Pertanyaan tidak boleh kosong sama sekali." });
    }

    setIsSaving(true);
    showToast({ title: "Menyimpan...", icon: "info" });

    try {
      const finalData = { ...formData, jenisTestId, subtestId: subtestId || null };
      const qId = formData.id || `q-${Date.now()}`; // fallback ID for storage path
      const basePath = paketId
        ? `tryouts/${tryoutId}/pakets/${paketId}`
        : `tryouts/${tryoutId}`;
      const qDocPath = paketId
        ? `tryouts/${tryoutId}/pakets/${paketId}/questions`
        : `tryouts/${tryoutId}/questions`;
      
      // Upload Main Image
      if (pendingFiles['mainImage']) {
        const url = await uploadFileIfPending('mainImage', `${basePath}/questions/${qId}/main`);
        if (url) finalData.images[0] = url;
      }

      // Upload Option Images
      for (let i = 0; i < finalData.options.length; i++) {
        const key = `optImage_${i}`;
        if (pendingFiles[key]) {
          const url = await uploadFileIfPending(key, `${basePath}/questions/${qId}/opt_${i}`);
          if (url) {
            finalData.options[i].image = url;
            finalData.options[i].imageUrl = url;
          }
        }
      }

      // Upload Explanation Media
      for (const mediaType of ['image', 'video', 'document']) {
        if (pendingFiles[`exp_${mediaType}`]) {
          const url = await uploadFileIfPending(`exp_${mediaType}`, `${basePath}/questions/${qId}/exp_${mediaType}`);
          if (url) finalData.explanationMedia[mediaType] = url;
        }
      }

      // Save to Firestore
      if (formData.id) {
        // Update existing question
        const docRefPath = paketId
          ? doc(db, "tryouts", tryoutId, "pakets", paketId, "questions", formData.id)
          : doc(db, "tryouts", tryoutId, "questions", formData.id);
        await updateDoc(docRefPath, {
          ...finalData,
          updatedAt: serverTimestamp()
        });
        showToast({ title: "Soal diperbarui", icon: "success" });
        onSave(finalData);
      } else {
        const qOrder = Date.now();
        const randomStr = Math.random().toString(36).substring(2, 6);
        const customId = `q_${testSlug}_${qOrder}_${randomStr}`;
        const colRef = paketId
          ? doc(db, "tryouts", tryoutId, "pakets", paketId, "questions", customId)
          : doc(db, "tryouts", tryoutId, "questions", customId);
        await setDoc(colRef, {
          ...finalData,
          orderIndex: qOrder,
          createdAt: serverTimestamp()
        });
        finalData.id = customId;
        showToast({ title: "Soal ditambahkan", icon: "success" });
        onSave(finalData);
      }
    } catch (err) {
      showError({ title: "Gagal Menyimpan", text: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleOptionChange = (index, field, value) => {
    const newOptions = [...formData.options];
    newOptions[index][field] = value;
    setFormData({ ...formData, options: newOptions });
  };

  const handleSetCorrect = (index) => {
    const newOptions = formData.options.map((opt, i) => ({
      ...opt,
      isCorrect: i === index,
      score: i === index ? 5 : 0 // Default binary scoring
    }));
    setFormData({ ...formData, options: newOptions });
  };

  const handleScoreChange = (index, score) => {
    const newOptions = [...formData.options];
    newOptions[index].score = score;
    setFormData({ ...formData, options: newOptions });
  };

  const handleAddOption = () => {
    const nextLabel = String.fromCharCode(65 + formData.options.length); // A, B, C...
    const newOption = {
      id: `opt-${Date.now()}`,
      text: "",
      image: null,
      isCorrect: false,
      score: 0
    };
    setFormData(prev => ({ ...prev, options: [...prev.options, newOption] }));
  };

  const handleRemoveOption = (index) => {
    if (formData.options.length <= 2) return alert("Minimal harus ada 2 opsi jawaban.");
    const newOptions = [...formData.options];
    newOptions.splice(index, 1);
    setFormData({ ...formData, options: newOptions });
  };

  const optionLabels = ['A', 'B', 'C', 'D', 'E'];

  return (
    <div className="flex flex-col h-full bg-white/10 relative">
      {isSaving && (
        <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
          <span className="material-symbols-outlined animate-spin text-primary text-4xl mb-4">progress_activity</span>
          <p className="font-bold text-slate-700">Menyimpan Soal...</p>
        </div>
      )}

      <div className="p-4 border-b border-white/60 flex justify-end items-center bg-white/30 backdrop-blur-md sticky top-0 z-10">
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {/* Soal Section */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="font-semibold text-slate-700">Teks Pertanyaan</h4>
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-slate-600">Sistem Penilaian:</label>
              <div className="bg-primary/10 text-primary border border-primary/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                {formData.scoringType === 'weighted' ? 'Skoring Berbobot' : formData.scoringType === 'penalty' ? 'Sistem Minus' : 'Fixed Point'}
              </div>
            </div>
          </div>
          
          <textarea
            value={formData.text}
            onChange={(e) => handleChange('text', e.target.value)}
            className="w-full rounded-xl px-4 py-3 text-on-surface min-h-[140px] border-2 border-slate-800 bg-white/50 focus:bg-white focus:border-primary transition-all shadow-sm outline-none"
            placeholder="Ketik pertanyaan soal di sini..."
          ></textarea>

          <div>
            <p className="text-sm font-semibold text-slate-600 mb-2">Gambar Pendukung Pertanyaan</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <MediaUploader 
                key={formData.id + (formData.images[0] || 'empty')}
                type="image"
                label="Tambah Gambar 1" 
                currentFile={formData.images[0] ? { url: formData.images[0] } : null} 
                onUpload={async (file, data) => {
                  const compressed = await compressImage(file);
                  const newImages = [...formData.images];
                  newImages[0] = data?.url || null; // local preview url
                  handleChange('images', newImages);
                  setPendingFiles(prev => ({ ...prev, mainImage: compressed }));
                }} 
              />
            </div>
          </div>
        </div>

        {/* Options Section */}
        <div className="space-y-4">
          <h4 className="font-semibold text-slate-700">Pilihan Jawaban</h4>
          <div className="space-y-3">
            {formData.options.map((opt, i) => (
              <div key={opt.id || i} className="relative group/opt">
                <OptionInput 
                  optionLabel={String.fromCharCode(65 + i)}
                  value={opt}
                  isCorrect={opt.isCorrect}
                  scoringType={formData.scoringType}
                  score={opt.score}
                  onChange={(field, val) => handleOptionChange(i, field, val)}
                  onSetCorrect={() => handleSetCorrect(i)}
                  onScoreChange={(score) => handleScoreChange(i, score)}
                  onImageUpload={async (file) => {
                    const compressed = await compressImage(file);
                    setPendingFiles(prev => ({ ...prev, [`optImage_${i}`]: compressed }));
                  }}
                />
                {formData.options.length > 2 && (
                  <button 
                    onClick={() => handleRemoveOption(i)}
                    className="absolute -right-2 -top-2 w-6 h-6 rounded-full bg-red-100 text-red-600 border border-red-200 flex items-center justify-center opacity-0 group-hover/opt:opacity-100 transition-opacity shadow-sm hover:bg-red-500 hover:text-white"
                  >
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                )}
              </div>
            ))}
          </div>
          
          <button 
            type="button"
            onClick={handleAddOption}
            className="w-full py-3 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 hover:text-primary hover:border-primary hover:bg-blue-50/50 transition-all flex items-center justify-center gap-2 group"
          >
            <span className="material-symbols-outlined text-[20px] group-hover:scale-125 transition-transform">add_circle</span>
            <span className="text-sm font-bold">Tambah Opsi {String.fromCharCode(65 + formData.options.length)}</span>
          </button>
        </div>

        {/* Explanation Section */}
        <div className="space-y-2 pb-8">
          <h4 className="font-semibold text-slate-700">Pembahasan (Opsional)</h4>
          <textarea
            value={formData.explanation}
            onChange={(e) => handleChange('explanation', e.target.value)}
            className="w-full rounded-xl px-4 py-3 text-on-surface min-h-[120px] border-2 border-slate-800 bg-white/50 focus:bg-white focus:border-primary transition-all shadow-sm outline-none"
            placeholder="Tuliskan pembahasan atau cara penyelesaian soal..."
          ></textarea>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-3">
            <MediaUploader 
              type="image" 
              label="Gambar Pembahasan" 
              accept="image/*"
              currentFile={formData.explanationMedia?.image ? { url: formData.explanationMedia.image } : null}
              onUpload={async (file, data) => {
                const compressed = await compressImage(file);
                const media = { ...formData.explanationMedia, image: data?.url || null };
                handleChange('explanationMedia', media);
                setPendingFiles(prev => ({ ...prev, exp_image: compressed }));
              }}
            />
            <MediaUploader 
              type="video" 
              label="Video Pembahasan" 
              accept="video/*"
              currentFile={formData.explanationMedia?.video ? { url: formData.explanationMedia.video } : null}
              onUpload={(file, data) => {
                const media = { ...formData.explanationMedia, video: data?.url || null };
                handleChange('explanationMedia', media);
                setPendingFiles(prev => ({ ...prev, exp_video: file }));
              }}
            />
            <MediaUploader 
              type="document" 
              label="Dokumen PDF/Word" 
              accept=".pdf,.doc,.docx"
              currentFile={formData.explanationMedia?.document ? { url: formData.explanationMedia.document } : null}
              onUpload={(file, data) => {
                const media = { ...formData.explanationMedia, document: data?.url || null };
                handleChange('explanationMedia', media);
                setPendingFiles(prev => ({ ...prev, exp_document: file }));
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
