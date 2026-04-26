import ToolsPanel from "@/components/tools/ToolsPanel";
import PageHeader from "@/components/ui/PageHeader";

export default function ToolsSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="Developer Tools" 
        subtitle="Alat bantu untuk pengujian database dan simulasi pembayaran."
      />
      <ToolsPanel />
    </div>
  );
}
