"use client";

import StatCard from "@/components/ui/StatCard";
import Badge from "@/components/ui/Badge";
import PageHeader from "@/components/ui/PageHeader";
import { useRouter } from "next/navigation";

export default function Dashboard() {
  const router = useRouter();

  return (
    <div className="flex flex-col gap-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <PageHeader 
        title="Dashboard Overview" 
        subtitle="Welcome back to the Tryoutin Admin Panel. Here is what is happening today."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Total Users" 
          value="1,248" 
          subtitle="+12 this week"
          icon="group" 
          colorClass="bg-primary/10 text-primary" 
        />
        <StatCard 
          title="Active Tryouts" 
          value="15" 
          subtitle="3 offline"
          icon="edit_note" 
          colorClass="bg-brand-green/10 text-brand-green" 
        />
        <StatCard 
          title="Monthly Revenue" 
          value="Rp 4.2M" 
          subtitle="↑ 8%"
          icon="payments" 
          colorClass="bg-brand-red/10 text-brand-red" 
        />
        <StatCard 
          title="Active Events" 
          value="2" 
          subtitle="Ending soon"
          icon="event" 
          colorClass="bg-brand-amber/10 text-brand-amber" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel rounded-xl p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-on-surface">Recent Transactions</h2>
            <button 
              onClick={() => router.push('/admin/transactions')}
              className="text-primary text-sm font-semibold hover:underline"
            >
              View All
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Order ID</th>
                  <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">User</th>
                  <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Item</th>
                  <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount</th>
                  <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/20">
                {[
                  { id: "TRX-101", name: "Budi Santoso", item: "Paket Gold", amount: "Rp 150.000", status: "Settlement", variant: "success" },
                  { id: "TRX-102", name: "Siti Aminah", item: "Tiket Tryout Nasional", amount: "Rp 35.000", status: "Pending", variant: "warning" },
                  { id: "TRX-103", name: "Andi Wijaya", item: "Paket Silver", amount: "Rp 50.000", status: "Settlement", variant: "success" },
                  { id: "TRX-104", name: "Rina Melati", item: "Paket Diamond", amount: "Rp 300.000", status: "Failed", variant: "danger" },
                ].map((row, i) => (
                  <tr key={i} className="hover:bg-white/40 transition-colors">
                    <td className="py-4 text-sm font-medium">{row.id}</td>
                    <td className="py-4 text-sm">{row.name}</td>
                    <td className="py-4 text-sm text-slate-500">{row.item}</td>
                    <td className="py-4 text-sm font-medium">{row.amount}</td>
                    <td className="py-4">
                      <Badge variant={row.variant}>
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-6">
          <h2 className="text-xl font-bold text-on-surface mb-6">Quick Actions</h2>
          <div className="flex flex-col gap-3">
            <button 
              onClick={() => router.push('/admin/tryout/new')}
              className="flex items-center gap-3 w-full p-4 rounded-xl bg-gradient-to-r from-primary to-blue-600 text-white hover:shadow-premium-hover hover:scale-[1.02] transition-all duration-300 shadow-md group text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center group-hover:rotate-12 transition-transform">
                <span className="material-symbols-outlined text-[20px]">add_circle</span>
              </div>
              <span className="font-bold text-sm">Create New Tryout</span>
            </button>
            <button 
              onClick={() => router.push('/admin/users')}
              className="flex items-center gap-3 w-full p-4 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-primary/30 transition-all duration-300 shadow-sm group text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined text-[20px]">person_add</span>
              </div>
              <span className="font-bold text-sm">Invite User</span>
            </button>
            <button 
              onClick={() => router.push('/admin/event/new')}
              className="flex items-center gap-3 w-full p-4 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-primary/30 transition-all duration-300 shadow-sm group text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-brand-amber/10 text-brand-amber flex items-center justify-center group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined text-[20px]">campaign</span>
              </div>
              <span className="font-bold text-sm">Create Event</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
