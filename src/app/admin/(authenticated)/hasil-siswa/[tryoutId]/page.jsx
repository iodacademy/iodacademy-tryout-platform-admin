"use client";

import HasilTryoutDetail from "@/components/tryout/HasilTryoutDetail";

export default function HasilTryoutPage({ params }) {
  return <HasilTryoutDetail tryoutId={params.tryoutId} />;
}
