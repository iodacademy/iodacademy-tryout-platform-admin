
import EventTable from "@/components/events/EventTable";
import Link from "next/link";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";

export default function EventListPage() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="Manajemen Event" 
        subtitle="Kelola event tryout berjadwal, tiket pendaftaran, dan penjadwalan."
      >
        <Link href="/admin/event/new">
          <Button variant="primary" className="shadow-lg shadow-primary/30">
            <span className="material-symbols-outlined mr-2">add</span>
            Buat Event Baru
          </Button>
        </Link>
      </PageHeader>

      <EventTable />
    </div>
  );
}
