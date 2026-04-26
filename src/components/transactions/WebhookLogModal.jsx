"use client";

import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";

const formatDate = (val) => {
  if (!val) return "-";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return d.toLocaleString("id-ID", {
    day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  });
};

const STATUS_BADGE = {
  settlement: "success",
  pending:    "warning",
  deny:       "danger",
  cancel:     "danger",
  expire:     "neutral",
};

export default function WebhookLogModal({ isOpen, onClose, transaction }) {
  if (!transaction) return null;

  const webhookLogs = transaction.webhookLog || [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Detail & Webhook Log" size="lg">
      <div className="space-y-4">
        {/* Info Transaksi */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block text-slate-500 mb-1">Order ID</span>
              <span className="font-semibold font-mono text-slate-700">{transaction.id}</span>
            </div>
            <div>
              <span className="block text-slate-500 mb-1">Status Saat Ini</span>
              <Badge variant={STATUS_BADGE[transaction.status] || "slate"}>
                {transaction.status}
              </Badge>
            </div>
            <div>
              <span className="block text-slate-500 mb-1">Email Pembeli</span>
              <span className="font-semibold text-slate-700">{transaction.userEmail}</span>
            </div>
            <div>
              <span className="block text-slate-500 mb-1">Item</span>
              <span className="font-semibold text-slate-700">{transaction.itemName}</span>
            </div>
            <div>
              <span className="block text-slate-500 mb-1">Metode Bayar</span>
              <span className="font-semibold text-slate-700 uppercase">{transaction.midtransPaymentType || "-"}</span>
            </div>
            <div>
              <span className="block text-slate-500 mb-1">Tanggal Buat</span>
              <span className="font-semibold text-slate-700">{formatDate(transaction.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Webhook Log */}
        <div>
          <span className="block text-slate-600 mb-2 text-sm font-semibold">
            Riwayat Webhook ({webhookLogs.length} entri)
          </span>
          {webhookLogs.length === 0 ? (
            <div className="bg-slate-900 rounded-md p-4 text-center">
              <p className="text-slate-500 text-sm italic">Belum ada log webhook yang diterima.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[280px] overflow-y-auto custom-scrollbar">
              {webhookLogs.map((log, idx) => (
                <div key={idx} className="bg-slate-900 rounded-md p-3 overflow-x-auto">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-slate-400">{formatDate(log.timestamp)}</span>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-slate-700 text-green-400 rounded-full font-mono">
                      {log.event || log.transaction_status || "webhook"}
                    </span>
                  </div>
                  {log.note ? (
                    <p className="text-xs text-yellow-300 font-mono">{log.note}</p>
                  ) : (
                    <pre className="text-xs text-green-400 font-mono">
                      {JSON.stringify(log, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <Button variant="ghost" onClick={onClose}>Tutup</Button>
        </div>
      </div>
    </Modal>
  );
}
