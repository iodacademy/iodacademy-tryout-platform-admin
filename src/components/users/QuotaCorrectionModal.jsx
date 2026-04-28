"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { showError } from "@/lib/swal";

export default function QuotaCorrectionModal({ isOpen, onClose, user, onSave }) {
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  if (!user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) return showError({ title: "Alasan wajib diisi" });
    if (amount === 0) return showError({ title: "Jumlah koreksi tidak boleh 0" });

    setIsSaving(true);
    try {
      await onSave({ amount, reason });
      setAmount(0);
      setReason("");
      onClose();
    } catch (err) {
      showError({ title: "Gagal Koreksi Diamond", text: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Koreksi Diamond Manual">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* User Info */}
        <div className="bg-blue-50/50 rounded-lg p-4 border border-blue-100 flex justify-between items-center">
          <div>
            <p className="text-sm text-slate-600">Pengguna</p>
            <p className="font-semibold text-primary">{user.name || user.email}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-600">Diamond Saat Ini</p>
            <p className="font-bold text-xl text-on-surface">{user.tryoutQuota ?? 0} 💎</p>
          </div>
        </div>

        {/* Preview */}
        {amount !== 0 && (
          <div className={`rounded-lg p-3 text-center text-sm font-semibold ${amount > 0 ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
            Diamond akan menjadi: <span className="text-lg font-bold">{(user.tryoutQuota ?? 0) + amount} 💎</span>
          </div>
        )}

        {/* Amount Input */}
        <div>
          <label className="block text-sm font-semibold text-slate-600 mb-1.5 ml-1">
            Penambahan / Pengurangan Diamond
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(parseInt(e.target.value) || 0)}
            className="glass-input w-full rounded-lg px-4 py-2.5 text-on-surface placeholder-slate-400 font-medium"
            placeholder="Contoh: 5 atau -2"
          />
          <p className="text-xs text-slate-500 mt-1.5 ml-1">
            Gunakan angka negatif untuk mengurangi Diamond (contoh: -1).
          </p>
        </div>

        {/* Reason */}
        <div>
          <label className="block text-sm font-semibold text-slate-600 mb-1.5 ml-1">
            Alasan Koreksi <span className="text-danger">*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="glass-input w-full rounded-lg px-4 py-2.5 text-on-surface placeholder-slate-400 resize-none"
            rows="3"
            placeholder="Contoh: Kompensasi error sistem, bonus promo, dll."
            required
          />
        </div>

        <div className="flex gap-3 pt-4 mt-2 border-t border-slate-100">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose} disabled={isSaving}>
            Batal
          </Button>
          <Button type="submit" variant="primary" className="flex-1" disabled={isSaving}>
            {isSaving ? (
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                Menyimpan...
              </span>
            ) : "Simpan Koreksi"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
