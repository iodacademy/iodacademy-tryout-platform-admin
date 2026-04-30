"use client";

import HasilPaketDetail from "@/components/tryout/HasilPaketDetail";

export default function HasilPaketPage({ params }) {
  return <HasilPaketDetail tryoutId={params.tryoutId} paketId={params.paketId} />;
}
