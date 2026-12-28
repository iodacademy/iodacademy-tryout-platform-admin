"use client";

import { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import { ImportProgressProvider } from "@/components/tryout/ImportProgressContext";
import ImportProgressPanel from "@/components/tryout/ImportProgressPanel";

export default function AdminLayout({ children }) {
  const [role, setRole] = useState("admin_lms"); // Default to lower role until loaded
  const [userData, setUserData] = useState(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    let unsubscribeStaff = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (unsubscribeStaff) {
        unsubscribeStaff();
        unsubscribeStaff = null;
      }

      if (user?.email) {
        const q = query(collection(db, "staff"), where("email", "==", user.email));
        unsubscribeStaff = onSnapshot(q, (snapshot) => {
          if (!snapshot.empty) {
            const data = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
            setUserData(data);
            setRole(data.role || "admin_lms");
          }
        });
      } else {
        setUserData(null);
        setRole("admin_lms");
      }
    });

    return () => {
      if (unsubscribeStaff) {
        unsubscribeStaff();
      }
      unsubscribeAuth();
    };
  }, []);

  return (
    <ImportProgressProvider>
      <div className="min-h-screen bg-background">
        <Sidebar role={role} isMinimized={isMinimized} setIsMinimized={setIsMinimized} isMobileOpen={isMobileOpen} setIsMobileOpen={setIsMobileOpen} />
        <div className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${isMinimized ? 'lg:ml-20' : 'lg:ml-64'}`}>
          <TopBar userData={userData} isMinimized={isMinimized} setIsMobileOpen={setIsMobileOpen} />
          <main className="flex-1 pt-24 px-4 lg:px-container-margin pb-container-margin animate-in fade-in duration-500">
            {children}
          </main>
        </div>
        <ImportProgressPanel />
      </div>
    </ImportProgressProvider>
  );
}
