"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { showConfirm } from "@/lib/swal";
import Logo from "@/components/ui/Logo";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";

export default function Sidebar({ role, isMinimized, setIsMinimized, isMobileOpen, setIsMobileOpen }) {
  const pathname = usePathname();
  const router = useRouter();

  // State to track which master menus are expanded
  const [expanded, setExpanded] = useState({
    tryout: pathname.startsWith('/admin/tryout') || pathname.startsWith('/admin/event'),
    sales: pathname.startsWith('/admin/transactions') || pathname.startsWith('/admin/packages') || pathname.startsWith('/admin/dashboard-sales'),
    settings: pathname.startsWith('/admin/staff') || pathname.startsWith('/admin/integration') || pathname.startsWith('/admin/developer'),
  });

  // State for floating submenu on hover (when minimized)
  const [hoveredMenu, setHoveredMenu] = useState(null);

  const toggleExpand = (key) => {
    if (isMinimized) {
      setHoveredMenu(prev => prev === key ? null : key);
    } else {
      setExpanded(prev => {
        const isCurrentlyExpanded = prev[key];
        // Create new state with all closed
        const newState = {
          tryout: false,
          sales: false,
          settings: false
        };
        // Only open the clicked one if it was previously closed
        if (!isCurrentlyExpanded) {
          newState[key] = true;
        }
        return newState;
      });
    }
  };

  const navGroups = [
    { name: "Dashboard", icon: "dashboard", href: "/admin/dashboard", roles: ["super_admin"] },
    { name: "Users", icon: "group", href: "/admin/users", roles: ["admin_lms", "super_admin"] },
    
    {
      id: "tryout",
      name: "Tryout Management",
      icon: "quiz",
      roles: ["admin_lms", "super_admin"],
      subMenus: [
        { name: "Tryout", href: "/admin/tryout" },
        { name: "Event", href: "/admin/event" },
        { name: "Hasil Siswa", href: "/admin/hasil-siswa" },
        { name: "Pengaturan Tryout", href: "/admin/tryout-setting" },
      ]
    },
    
    {
      id: "sales",
      name: "Sales",
      icon: "payments",
      roles: ["super_admin"],
      subMenus: [
        { name: "Dashboard Sales", href: "/admin/dashboard-sales" },
        { name: "Transaction", href: "/admin/transactions" },
        { name: "Paket Diamond", href: "/admin/packages" },
      ]
    },
    
    {
      id: "settings",
      name: "Setting",
      icon: "settings",
      roles: ["super_admin"],
      subMenus: [
        { name: "Tools", href: "/admin/developer" },
        { name: "Integrasi", href: "/admin/integration" },
        { name: "Staff Management", href: "/admin/staff" },
        { name: "Pengumuman", href: "/admin/announcements" },
      ]
    }
  ];

  const handleLogout = async () => {
    const result = await showConfirm({
      title: 'Keluar dari Admin Panel?',
      text: 'Sesi Anda akan diakhiri dan Anda akan diarahkan ke halaman login.',
      confirmText: 'Ya, Keluar',
      cancelText: 'Batal',
      icon: 'warning',
      confirmColor: '#ef4444',
    });
    if (result.isConfirmed) {
      try {
        await signOut(auth);
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch (error) {
        console.error("Logout error:", error);
      }
      localStorage.removeItem("isLoggedIn");
      localStorage.removeItem("userRole");
      localStorage.removeItem("userName");
      router.push("/admin/login");
    }
  };

  const isChildActive = (subMenus) => {
    return subMenus.some(sub => pathname.startsWith(sub.href));
  };

  return (
    <>
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
      <nav className={`fixed left-0 top-0 h-screen z-50 bg-white/80 backdrop-blur-xl border-r border-slate-200/50 shadow-2xl flex flex-col transition-transform duration-300 lg:transition-all ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${isMinimized ? 'lg:w-20 w-64' : 'w-64'}`}>
        <div className={`h-[88px] w-full border-b border-slate-100 flex-none flex items-center justify-center relative mb-6`}>
        <div className={`transition-all duration-300 flex items-center justify-center ${isMinimized ? 'opacity-0 scale-50 h-0 w-0' : 'opacity-100 scale-100 w-full'}`}>
          {!isMinimized && (
            <div className="w-40">
              <Logo variant="default" className="w-full h-auto" />
            </div>
          )}
        </div>
        <button 
          onClick={() => setIsMinimized(!isMinimized)}
          className={`absolute -right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center hover:bg-primary hover:text-white transition-all shadow-sm z-50`}
        >
          <span className="material-symbols-outlined text-[18px]">{isMinimized ? 'chevron_right' : 'chevron_left'}</span>
        </button>
      </div>
      
      <div className={`flex-1 space-y-1 pr-1 custom-scrollbar ${isMinimized ? 'overflow-visible px-2' : 'overflow-y-auto px-4'}`}>
        {navGroups.filter(g => g.roles.includes(role)).map((group, idx) => {
          // Flatten 'tryout' group for Admin LMS
          if (group.id === "tryout" && role === "admin_lms") {
            return group.subMenus.map((sub, sIdx) => {
              const isActive = pathname === sub.href || (pathname.startsWith(sub.href + '/') && sub.href !== '/admin');
              const icons = {
                "Tryout": "edit_note",
                "Event": "event",
                "Pengaturan Tryout": "category"
              };
              return (
                <Link
                  key={`${idx}-${sIdx}`}
                  href={sub.href}
                  title={isMinimized ? sub.name : ""}
                  className={`flex items-center rounded-xl font-sans text-sm font-bold transition-all duration-300 group ${
                    isMinimized ? 'justify-center px-0 py-3 gap-0' : 'px-4 py-3 gap-3'
                  } ${
                    isActive
                      ? "bg-gradient-to-r from-primary to-blue-500 text-white shadow-premium-hover"
                      : "text-slate-500 hover:bg-slate-100 hover:translate-x-1"
                  }`}
                >
                  <span className={`material-symbols-outlined text-[20px] ${isActive ? 'text-white' : 'group-hover:text-primary transition-colors'}`}>{icons[sub.name] || "circle"}</span>
                  {!isMinimized && <span>{sub.name}</span>}
                </Link>
              );
            });
          }

          if (!group.subMenus) {
            const isActive = pathname === group.href || (pathname.startsWith(group.href + '/') && group.href !== '/admin');
            return (
              <Link
                key={idx}
                href={group.href}
                title={isMinimized ? group.name : ""}
                className={`flex items-center rounded-xl font-sans text-sm font-bold transition-all duration-300 group ${
                  isMinimized ? 'justify-center px-0 py-3 gap-0' : 'px-4 py-3 gap-3'
                } ${
                  isActive
                    ? "bg-gradient-to-r from-primary to-blue-500 text-white shadow-premium-hover"
                    : "text-slate-500 hover:bg-slate-100 hover:translate-x-1"
                }`}
              >
                <span className={`material-symbols-outlined text-[20px] ${isActive ? 'text-white' : 'group-hover:text-primary transition-colors'}`}>{group.icon}</span>
                {!isMinimized && <span>{group.name}</span>}
              </Link>
            );
          }

          const hasActiveChild = isChildActive(group.subMenus);
          const isExpanded = expanded[group.id];
          const isHovered = hoveredMenu === group.id;

          return (
            <div 
              key={idx} 
              className="relative"
              onMouseEnter={() => isMinimized && setHoveredMenu(group.id)}
              onMouseLeave={() => isMinimized && setHoveredMenu(null)}
            >
              <button
                onClick={() => toggleExpand(group.id)}
                title={isMinimized ? group.name : ""}
                className={`w-full flex items-center rounded-xl font-sans text-sm font-bold transition-all duration-300 group ${
                  isMinimized ? 'justify-center px-0 py-3' : 'justify-between px-4 py-3'
                } ${
                  hasActiveChild
                    ? "bg-gradient-to-r from-primary to-blue-500 text-white shadow-premium-hover"
                    : "text-slate-600 hover:bg-slate-50 hover:text-primary hover:translate-x-1"
                }`}
              >
                <div className={`flex-1 flex items-center ${isMinimized ? 'justify-center gap-0' : 'gap-3'}`}>
                  <span className={`material-symbols-outlined text-[20px] transition-colors ${hasActiveChild ? 'text-white' : 'text-slate-400 group-hover:text-primary'}`}>
                    {group.icon}
                  </span>
                  {!isMinimized && <span className="text-left leading-tight">{group.name}</span>}
                </div>
                {!isMinimized && (
                  <span className={`material-symbols-outlined text-[18px] transition-transform duration-500 ${isExpanded ? 'rotate-180 text-white' : 'text-slate-300'}`}>
                    expand_more
                  </span>
                )}
              </button>

              {/* Normal expanded submenu (when NOT minimized) */}
              {!isMinimized && isExpanded && (
                <div className="ml-4 pl-4 border-l-2 border-slate-100 mt-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-200">
                  {group.subMenus.map((sub, sIdx) => {
                    const isActive = pathname === sub.href || (pathname.startsWith(sub.href + '/') && sub.href !== '/admin');
                    return (
                      <Link
                        key={sIdx}
                        href={sub.href}
                        className={`block px-4 py-2.5 rounded-lg font-sans text-[13px] transition-all duration-200 ${
                          isActive
                            ? "bg-amber-100 text-amber-700 font-bold shadow-sm translate-x-1 border-l-2 border-amber-500"
                            : "text-slate-500 hover:text-primary hover:translate-x-1 font-medium"
                        }`}
                      >
                        {sub.name}
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Floating Flyout Submenu (when minimized and hovered) */}
              {isMinimized && isHovered && (
                <div className="absolute left-full top-0 ml-2 w-64 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl z-[60] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
                  <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{group.name}</p>
                  </div>
                  <div className="p-2 space-y-1">
                    {group.subMenus.map((sub, sIdx) => {
                      const isActive = pathname === sub.href || (pathname.startsWith(sub.href + '/') && sub.href !== '/admin');
                      return (
                        <Link
                          key={sIdx}
                          href={sub.href}
                          className={`flex items-center gap-3 px-4 py-3 rounded-xl font-sans text-sm font-bold transition-all duration-200 ${
                            isActive
                              ? "bg-amber-100 text-amber-700 shadow-sm border border-amber-200"
                              : "text-slate-600 hover:bg-slate-100 hover:text-primary"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {isActive ? 'radio_button_checked' : 'radio_button_unchecked'}
                          </span>
                          {sub.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className={`pt-4 mt-2 border-t border-slate-100 ${isMinimized ? 'px-2 pb-4' : 'px-4 pb-4'}`}>
        <button
          onClick={handleLogout}
          title={isMinimized ? "Keluar" : ""}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-sans text-sm font-bold text-red-500 hover:bg-red-50 hover:text-red-600 transition-all duration-300 group ${isMinimized ? 'justify-center px-0' : ''}`}
        >
          <span className="material-symbols-outlined group-hover:rotate-12 transition-transform">
            logout
          </span>
          {!isMinimized && <span>Keluar</span>}
        </button>
      </div>
    </nav>
    </>
  );
}
