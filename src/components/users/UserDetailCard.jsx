"use client";

import Badge from "@/components/ui/Badge";

export default function UserDetailCard({ user }) {
  if (!user) return null;

  return (
    <div className="glass-panel rounded-xl p-6 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
      {/* Abstract decorative glow */}
      <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/10 rounded-full blur-3xl pointer-events-none"></div>
      
      <div className="w-32 h-32 rounded-full mb-6 border-4 border-white shadow-lg overflow-hidden relative z-10 bg-primary-fixed flex items-center justify-center">
        {user.photoURL ? (
          <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" />
        ) : (
          <span className="text-4xl font-bold text-primary">{user.name.charAt(0)}</span>
        )}
      </div>
      
      <Badge variant={user.isActive ? "success" : "danger"} className="mb-3 z-10">
        <span className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></span>
          {user.isActive ? "Active" : "Suspended"}
        </span>
      </Badge>
      
      <h2 className="font-h2 text-2xl text-on-surface mb-1 z-10">{user.name}</h2>
      <p className="font-body-md text-on-surface-variant mb-6 z-10">ID: {user.id}</p>
      
      <div className="w-full space-y-4 text-left z-10">
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-outline mt-0.5">mail</span>
          <div>
            <p className="font-sans text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Email Address</p>
            <p className="font-medium text-on-surface">{user.email}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-outline mt-0.5">business</span>
          <div>
            <p className="font-sans text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Institution</p>
            <p className="font-medium text-on-surface">{user.institution || "-"}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-outline mt-0.5">location_on</span>
          <div>
            <p className="font-sans text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Location</p>
            <p className="font-medium text-on-surface">{user.city ? `${user.city}, ${user.province}` : "-"}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-outline mt-0.5">calendar_today</span>
          <div>
            <p className="font-sans text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Joined Date</p>
            <p className="font-medium text-on-surface">
              {user.createdAt?.toDate 
                ? user.createdAt.toDate().toLocaleDateString("id-ID", { day: 'numeric', month: 'short', year: 'numeric' })
                : user.createdAt 
                  ? new Date(user.createdAt).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', year: 'numeric' })
                  : "-"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
