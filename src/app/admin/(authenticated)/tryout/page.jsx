"use client";

import { useState } from "react";
import Link from "next/link";
import TryoutTable from "@/components/tryout/TryoutTable";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import BulkImportTryoutModal from "@/components/tryout/BulkImportTryoutModal";

export default function TryoutPage() {
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

  return (
    <div className="flex flex-col">
      <PageHeader 
        title="Manajemen Tryout" 
        subtitle="Kelola daftar tryout, atur subtes, susun soal, dan konfigurasikan pengaturan kelulusan."
      >
        <div className="flex items-center gap-3">
          <Button variant="outline" className="bg-white" onClick={() => setIsBulkModalOpen(true)}>
            <span className="material-symbols-outlined mr-2">upload_file</span>
            Import Excel
          </Button>
          <Link href="/admin/tryout/new">
            <Button variant="primary" className="shadow-lg shadow-primary/30">
              <span className="material-symbols-outlined mr-2">add</span>
              Buat Tryout Baru
            </Button>
          </Link>
        </div>
      </PageHeader>

      <TryoutTable />

      <BulkImportTryoutModal 
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
      />
    </div>
  );
}
