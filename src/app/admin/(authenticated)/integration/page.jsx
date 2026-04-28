import PaymentGatewayConfig from "@/components/integration/MidtransConfig";
import PageHeader from "@/components/ui/PageHeader";

export default function IntegrationSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="Integrasi Pembayaran" 
        subtitle="Pilih Payment Gateway aktif dan atur mode (Sandbox/Production) untuk masing-masing gateway."
      />
      <PaymentGatewayConfig />
    </div>
  );
}
