"use client";

import Link from "next/link";
import TryoutTable from "@/components/tryout/TryoutTable";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";

export default function TryoutPage() {
  return (
    <div className="flex flex-col">
      <PageHeader 
        title="Manajemen Tryout" 
        subtitle="Kelola daftar tryout, atur subtes, susun soal, dan konfigurasikan pengaturan kelulusan."
      >
        <Link href="/admin/tryout/new">
          <Button variant="primary" className="shadow-lg shadow-primary/30">
            <span className="material-symbols-outlined mr-2">add</span>
            Buat Tryout Baru
          </Button>
        </Link>
      </PageHeader>

      <TryoutTable />
    </div>
  );
}
