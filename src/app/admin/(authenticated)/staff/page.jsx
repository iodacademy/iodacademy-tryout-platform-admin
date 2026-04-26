import StaffManager from "@/components/settings/StaffManager";
import PageHeader from "@/components/ui/PageHeader";

export default function StaffSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="Manajemen Staff" 
        subtitle="Kelola hak akses untuk Admin LMS dan Super Admin sistem."
      />
      <StaffManager />
    </div>
  );
}
