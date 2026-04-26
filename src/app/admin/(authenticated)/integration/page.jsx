import MidtransConfig from "@/components/integration/MidtransConfig";
import PageHeader from "@/components/ui/PageHeader";

export default function IntegrationSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="Integrasi Midtrans" 
        subtitle="Konfigurasi API Keys dan URL Webhook untuk mengaktifkan alur pembayaran otomatis."
      />
      <MidtransConfig />
    </div>
  );
}
