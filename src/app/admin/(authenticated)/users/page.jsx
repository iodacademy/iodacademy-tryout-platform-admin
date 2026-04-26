import UserTable from "@/components/users/UserTable";
import PageHeader from "@/components/ui/PageHeader";

export default function UsersPage() {
  return (
    <div className="flex flex-col">
      <PageHeader 
        title="Manajemen Pengguna" 
        subtitle="Kelola data peserta, periksa riwayat, dan lakukan tindakan korektif jika diperlukan."
      />

      <UserTable />
    </div>
  );
}
