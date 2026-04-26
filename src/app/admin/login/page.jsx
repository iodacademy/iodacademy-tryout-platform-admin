"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { showError } from "@/lib/swal";

import { auth } from "@/lib/firebase";
import { signInWithCustomToken } from "firebase/auth";

export default function LoginPage() {
  const router = useRouter();
  const [code, setCode] = useState(["", "", "", "", "", "", "", "", "", "", "", "", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const inputRef = useRef(null);

  const fullCode = code.join("");

  const handleLogin = async () => {
    if (!fullCode.trim()) {
      await showError({ title: "Kode Kosong", text: "Masukkan kode akses Anda terlebih dahulu." });
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: fullCode }),
      });

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await res.text();
        console.error("Non-JSON response:", text);
        throw new Error(`Server Error (${res.status}): Respons bukan JSON. Cek terminal server.`);
      }

      const data = await res.json();

      if (res.ok && data.customToken) {
        // Sign in with Firebase Client Auth using the custom token
        const userCredential = await signInWithCustomToken(auth, data.customToken);
        const idToken = await userCredential.user.getIdToken();

        // Send ID token to set session cookie
        const loginRes = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });

        if (loginRes.ok) {
          // For compatibility with Phase 1 components that check localStorage
          localStorage.setItem("isLoggedIn", "true");
          localStorage.setItem("userRole", data.staffData.role);
          localStorage.setItem("userName", data.staffData.name);
          router.push("/admin/dashboard");
        } else {
          throw new Error('Gagal membuat sesi login');
        }
      } else {
        throw new Error(data.error || 'Kode akses salah');
      }
    } catch (error) {
      setIsLoading(false);
      setCode(Array(13).fill(""));
      inputRef.current?.focus();
      
      let errorMsg = error.message;
      try {
        // Try to parse error message if it's a JSON string from the server
        const parsed = JSON.parse(error.message);
        if (parsed.details) errorMsg = `${parsed.error}: ${parsed.details}`;
      } catch(e) {}

      await showError({
        title: "Login Gagal",
        text: errorMsg || "Kode akses yang Anda masukkan salah atau sudah tidak aktif."
      });
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100">
      {/* Decorative blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[120px] animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-400/10 blur-[150px] animate-pulse" style={{ animationDelay: '1s' }} />

      <div className="w-full max-w-md px-6 relative z-10">
        <div className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] p-10 shadow-2xl border border-white/60">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl shadow-primary/30 rotate-3">
              <span className="material-symbols-outlined text-white text-3xl">lock</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-800">Admin Access</h1>
            <p className="text-slate-400 text-sm mt-1">Tryoutin · IODA Academy</p>
          </div>

          {/* Input */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Kode Akses</label>
              <div className="relative">
                <input
                  ref={inputRef}
                  type={showCode ? "text" : "password"}
                  value={fullCode}
                  onChange={(e) => {
                    const val = e.target.value.slice(0, 20);
                    setCode(val.split(""));
                  }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleLogin(); }}
                  placeholder="Masukkan kode akses Anda..."
                  disabled={isLoading}
                  className="w-full rounded-xl px-4 py-3.5 pr-12 text-slate-800 font-mono text-sm tracking-widest border-2 border-slate-200 bg-white/60 focus:bg-white focus:border-primary transition-all outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowCode(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <span className="material-symbols-outlined text-[20px]">{showCode ? "visibility_off" : "visibility"}</span>
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2">Kode akses diberikan oleh Super Admin. Hubungi admin jika tidak memiliki kode.</p>
            </div>

            <button
              onClick={handleLogin}
              disabled={isLoading}
              className="w-full py-3.5 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/30 hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                  Memverifikasi...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[20px]">login</span>
                  Masuk ke Panel Admin
                </>
              )}
            </button>
          </div>

          <p className="text-center text-xs text-slate-300 mt-8">
            &copy; 2026 IODA Academy · Admin Panel v1.0
          </p>
        </div>
      </div>
    </div>
  );
}
