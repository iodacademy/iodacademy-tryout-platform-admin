"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";

export default function TryoutSettingLayout({ children }) {
  const pathname = usePathname();

  return (
    <div className="space-y-6 h-[calc(100vh-100px)] flex flex-col">


      <div className="flex-1 overflow-hidden relative">
        {children}
      </div>
    </div>
  );
}
