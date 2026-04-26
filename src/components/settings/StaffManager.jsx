"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { 
  collection, 
  onSnapshot, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  query,
  orderBy,
  serverTimestamp 
} from "firebase/firestore";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { showConfirm, showSuccess, showError, showToast } from "@/lib/swal";
import Swal from "sweetalert2";

export default function StaffManager() {
  const [staff, setStaff] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  // Live Sync with Firestore
  useEffect(() => {
    const q = query(collection(db, "staff"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const staffList = snapshot.docs.map(doc => ({
        uid: doc.id,
        ...doc.data(),
        // Handle Firestore Timestamp to JS Date
        createdAt: doc.data().createdAt?.toDate()?.toISOString() || new Date().toISOString(),
        lastLogin: doc.data().lastLogin?.toDate()?.toISOString() || null,
      }));
      setStaff(staffList);
      setIsLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const compressImage = (file, maxWidth = 400) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = (maxWidth / width) * height;
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            resolve(new File([blob], file.name, { type: "image/jpeg" }));
          }, "image/jpeg", 0.7); // Kualitas 0.7 (70%)
        };
      };
    });
  };

  const handleCopyCode = (code, uid) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedId(uid);
      showToast({ title: "Kode disalin ke clipboard!", icon: "success" });
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const handleAddStaff = async () => {
    const { value: formData, isConfirmed } = await Swal.fire({
      title: "Tambah Staff Baru",
      html: `
        <div style="text-align:left; display:flex; flex-direction:column; gap:20px; padding:4px 0">
          <!-- Header Foto -->
          <div style="display:flex; align-items:center; gap:16px; background:#f8fafc; padding:16px; border-radius:16px; border:1px solid #e2e8f0">
            <div id="photo-preview" style="width:64px; height:64px; border-radius:50%; background:#fff; border:2px solid #e2e8f0; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; position:relative; box-shadow:0 1px 2px rgba(0,0,0,0.05)">
              <div id="photo-placeholder" style="display:flex; align-items:center; justify-content:center; width:100%; height:100%; border-radius:50%; overflow:hidden;">
                 <span class="material-symbols-outlined" style="font-size:52px; color:#cbd5e1">account_circle</span>
              </div>
              <img id="img-preview" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:none; position:absolute; top:0; left:0; z-index:1" />
              <div style="position:absolute; bottom:-2px; right:-2px; background:#fff; border-radius:50%; width:22px; height:22px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 4px rgba(0,0,0,0.15); z-index:2">
                <span class="material-symbols-outlined" style="font-size:16px; color:#3b82f6; font-weight:bold">add</span>
              </div>
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.05em">Foto Profil</label>
              <p style="font-size:11px; color:#94a3b8; margin-top:2px">Klik lingkaran untuk memilih foto profil staff.</p>
            </div>
            <input id="swal-photo" type="file" accept="image/*" style="display:none">
          </div>

          <!-- Main Content: 2 Columns -->
          <div style="display:flex; gap:24px;">
            <!-- Column 1: Identity -->
            <div style="flex:1.2; display:flex; flex-direction:column; gap:16px;">
              <div>
                <label style="display:block; font-size:11px; font-weight:700; color:#64748b; margin-bottom:6px; text-transform:uppercase">Nama Lengkap</label>
                <input id="swal-name" type="text" placeholder="Contoh: Budi Sudarsono" style="width:100%; border:2px solid #e2e8f0; border-radius:12px; padding:10px 14px; font-size:14px; outline:none; box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block; font-size:11px; font-weight:700; color:#64748b; margin-bottom:6px; text-transform:uppercase">Email</label>
                <input id="swal-email" type="email" placeholder="budi@ioda.academy" style="width:100%; border:2px solid #e2e8f0; border-radius:12px; padding:10px 14px; font-size:14px; outline:none; box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block; font-size:11px; font-weight:700; color:#64748b; margin-bottom:6px; text-transform:uppercase">Kode Akses (PIN)</label>
                <input id="swal-code" type="text" placeholder="Contoh: STAFF2026XYZ" style="width:100%; border:2px solid #e2e8f0; border-radius:12px; padding:10px 14px; font-size:14px; font-family:monospace; font-weight:700; letter-spacing:2px; outline:none; box-sizing:border-box; color:#3b82f6;">
                <p style="font-size:10px; color:#94a3b8; margin-top:4px">Minimal 6 karakter.</p>
              </div>
            </div>

            <!-- Column 2: Role -->
            <div style="flex:1; display:flex; flex-direction:column; gap:12px;">
              <label style="display:block; font-size:11px; font-weight:700; color:#64748b; margin-bottom:0px; text-transform:uppercase">Role / Hak Akses</label>
              <label id="label-lms" style="display:block; border:2px solid #e2e8f0; border-radius:12px; padding:12px; cursor:pointer; transition:all 0.2s">
                <input type="radio" name="swal-role" value="admin_lms" checked style="display:none">
                <div style="font-weight:700; font-size:13px; color:#1e293b; margin-bottom:2px">📋 Admin LMS</div>
                <div style="font-size:10px; color:#94a3b8; line-height:1.4">Kelola User & Tryout. Terbatas pada finansial.</div>
              </label>
              <label id="label-sa" style="display:block; border:2px solid #e2e8f0; border-radius:12px; padding:12px; cursor:pointer; transition:all 0.2s">
                <input type="radio" name="swal-role" value="super_admin" style="display:none">
                <div style="font-weight:700; font-size:13px; color:#1e293b; margin-bottom:2px">🔑 Super Admin</div>
                <div style="font-size:10px; color:#94a3b8; line-height:1.4">Akses penuh ke seluruh sistem & staff.</div>
              </label>
            </div>
          </div>
        </div>
      `,
      width: '650px',
      customClass: {
        popup: '!rounded-2xl !shadow-2xl !font-sans !max-w-[95vw] !max-h-[90vh] !overflow-y-auto',
        title: '!text-slate-800 !font-extrabold !text-xl !pb-4',
        confirmButton: '!rounded-xl !font-bold !px-6 !py-2.5 !text-sm',
        cancelButton: '!rounded-xl !font-bold !px-6 !py-2.5 !text-sm !bg-white !text-slate-500 !border !border-slate-200',
      },
      showCancelButton: true,
      confirmButtonText: "Simpan Staff",
      cancelButtonText: "Batal",
      confirmButtonColor: "#3b82f6",
      reverseButtons: true,
      focusConfirm: false,
      didOpen: () => {
        const photoPreview = document.getElementById('photo-preview');
        const photoInput = document.getElementById('swal-photo');
        const imgPreview = document.getElementById('img-preview');
        const photoIcon = document.getElementById('photo-icon');

        if (photoPreview && photoInput) {
          photoPreview.addEventListener('click', () => photoInput.click());
          photoInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (re) => {
                if (imgPreview) {
                  imgPreview.src = re.target.result;
                  imgPreview.style.display = 'block';
                }
                const placeholder = document.getElementById('photo-placeholder');
                if (placeholder) placeholder.style.display = 'none';
                photoPreview.style.borderColor = '#3b82f6';
              };
              reader.readAsDataURL(file);
            }
          });
        }

        const radios = document.querySelectorAll('input[name="swal-role"]');
        const labelLms = document.getElementById('label-lms');
        const labelSa = document.getElementById('label-sa');
        
        labelLms.style.borderColor = "#3b82f6";
        labelLms.style.background = "#eff6ff";

        radios.forEach(radio => {
          radio.addEventListener('change', () => {
            labelLms.style.borderColor = "#e2e8f0";
            labelLms.style.background = "white";
            labelSa.style.borderColor = "#e2e8f0";
            labelSa.style.background = "white";
            if (radio.value === "admin_lms") {
              labelLms.style.borderColor = "#3b82f6";
              labelLms.style.background = "#eff6ff";
            } else {
              labelSa.style.borderColor = "#3b82f6";
              labelSa.style.background = "#eff6ff";
            }
          });
        });
      },
      preConfirm: () => {
        const name = document.getElementById("swal-name").value.trim();
        const email = document.getElementById("swal-email").value.trim();
        const code = document.getElementById("swal-code").value.trim();
        const role = document.querySelector('input[name="swal-role"]:checked')?.value || "admin_lms";
        const photoFile = document.getElementById("swal-photo").files[0];
        
        if (!name || !email || !code) {
          Swal.showValidationMessage("Semua field wajib diisi!");
          return false;
        }
        if (code.length < 6) {
          Swal.showValidationMessage("Kode Akses minimal 6 karakter!");
          return false;
        }
        return { name, email, role, accessCode: code, photoFile };
      }
    });

    if (isConfirmed && formData) {
      try {
        showToast({ title: "Sedang memproses...", icon: "info" });
        let photoURL = null;

        if (formData.photoFile) {
          const compressed = await compressImage(formData.photoFile);
          const { storage } = await import("@/lib/firebase");
          const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");
          const fileName = `staff/${Date.now()}_${formData.photoFile.name}`;
          const storageRef = ref(storage, fileName);
          const uploadResult = await uploadBytes(storageRef, compressed);
          photoURL = await getDownloadURL(uploadResult.ref);
        }

        const { photoFile, ...cleanData } = formData;
        await addDoc(collection(db, "staff"), {
          ...cleanData,
          photoURL,
          createdAt: serverTimestamp(),
          lastLogin: null,
        });
        
        showSuccess({ 
          title: "Staff Berhasil Ditambah", 
          text: `Staff <strong>${formData.name}</strong> telah terdaftar dengan kode akses <strong>${formData.accessCode}</strong>.` 
        });
      } catch (error) {
        showError({ title: "Gagal Menambah Staff", text: error.message });
      }
    }
  };

  const handleEditRole = async (s) => {
    const { value: formData, isConfirmed } = await Swal.fire({
      title: "Edit Staff",
      html: `
        <div style="text-align:left; display:flex; flex-direction:column; gap:16px; padding:4px 0">
          <div style="display:flex; flex-direction:column; align-items:center; gap:12px; margin-bottom:10px;">
            <label style="display:block; font-size:12px; font-weight:700; color:#64748b; text-transform:uppercase; text-align:center">Foto Profil</label>
            <div style="display:flex; justify-content:center;">
              <div id="edit-photo-preview" style="width:80px; height:80px; border-radius:50%; background:#fff; border:2px solid ${s.photoURL ? '#3b82f6' : '#e2e8f0'}; display:flex; align-items:center; justify-content:center; cursor:pointer; position:relative; box-shadow:0 1px 2px rgba(0,0,0,0.05)">
                <div id="edit-photo-placeholder" style="display:${s.photoURL ? 'none' : 'flex'}; align-items:center; justify-content:center; width:100%; height:100%; border-radius:50%; overflow:hidden;">
                   <span class="material-symbols-outlined" style="font-size:68px; color:#cbd5e1">account_circle</span>
                </div>
                <img id="edit-img-preview" src="${s.photoURL || ''}" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:${s.photoURL ? 'block' : 'none'}; position:absolute; top:0; left:0; z-index:1" />
                <div style="position:absolute; bottom:0px; right:0px; background:#fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 4px rgba(0,0,0,0.15); z-index:2">
                  <span class="material-symbols-outlined" style="font-size:18px; color:#3b82f6; font-weight:bold">add</span>
                </div>
              </div>
            </div>
            <input id="swal-edit-photo" type="file" accept="image/*" style="display:none">
            <p style="font-size:10px; color:#94a3b8; text-align:center">Klik foto untuk mengganti.</p>
          </div>
          <div style="background:#f8fafc; padding:12px; border-radius:12px; border:1px solid #e2e8f0">
             <div style="font-size:11px; color:#64748b; font-weight:700; text-transform:uppercase">Identitas</div>
             <div style="font-weight:800; color:#1e293b">${s.name}</div>
             <div style="font-size:12px; color:#94a3b8">${s.email}</div>
          </div>
          <div>
            <label style="display:block; font-size:12px; font-weight:700; color:#64748b; margin-bottom:10px; text-transform:uppercase; letter-spacing:0.05em">Hak Akses</label>
            <div style="display:flex; flex-direction:row; gap:12px;">
              <label id="edit-label-lms" style="flex:1; display:block; border:2px solid ${s.role === 'admin_lms' ? '#3b82f6' : '#e2e8f0'}; border-radius:12px; padding:12px; cursor:pointer; transition:all 0.2s; background:${s.role === 'admin_lms' ? '#eff6ff' : 'white'}">
                <input type="radio" name="swal-edit-role" value="admin_lms" ${s.role === 'admin_lms' ? 'checked' : ''} style="display:none">
                <div style="font-weight:700; font-size:13px; color:#1e293b; margin-bottom:2px">📋 Admin LMS</div>
                <div style="font-size:10px; color:#94a3b8; line-height:1.4">Kelola User & TO.</div>
              </label>
              <label id="edit-label-sa" style="flex:1; display:block; border:2px solid ${s.role === 'super_admin' ? '#3b82f6' : '#e2e8f0'}; border-radius:12px; padding:12px; cursor:pointer; transition:all 0.2s; background:${s.role === 'super_admin' ? '#eff6ff' : 'white'}">
                <input type="radio" name="swal-edit-role" value="super_admin" ${s.role === 'super_admin' ? 'checked' : ''} style="display:none">
                <div style="font-weight:700; font-size:13px; color:#1e293b; margin-bottom:2px">🔑 Super Admin</div>
                <div style="font-size:10px; color:#94a3b8; line-height:1.4">Akses penuh sistem.</div>
              </label>
            </div>
          </div>
        </div>
      `,
      width: '600px',
      customClass: {
        popup: '!rounded-2xl !shadow-2xl !font-sans !max-w-[95vw] !max-h-[90vh] !overflow-y-auto',
        title: '!text-slate-800 !font-extrabold !text-xl !pb-4',
        confirmButton: '!rounded-xl !font-bold !px-6 !py-2.5 !text-sm',
        cancelButton: '!rounded-xl !font-bold !px-6 !py-2.5 !text-sm !bg-white !text-slate-500 !border !border-slate-200',
      },
      showCancelButton: true,
      confirmButtonText: "Simpan Perubahan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#3b82f6",
      reverseButtons: true,
      didOpen: () => {
        const photoPreview = document.getElementById('edit-photo-preview');
        const photoInput = document.getElementById('swal-edit-photo');
        const imgPreview = document.getElementById('edit-img-preview');
        const photoIcon = document.getElementById('edit-photo-icon');

        if (photoPreview && photoInput) {
          photoPreview.addEventListener('click', () => photoInput.click());
          photoInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (re) => {
                if (imgPreview) {
                  imgPreview.src = re.target.result;
                  imgPreview.style.display = 'block';
                }
                const placeholder = document.getElementById('edit-photo-placeholder');
                if (placeholder) placeholder.style.display = 'none';
                photoPreview.style.borderColor = '#3b82f6';
              };
              reader.readAsDataURL(file);
            }
          });
        }

        const radios = document.querySelectorAll('input[name="swal-edit-role"]');
        const labelLms = document.getElementById('edit-label-lms');
        const labelSa = document.getElementById('edit-label-sa');

        radios.forEach(radio => {
          radio.addEventListener('change', () => {
            labelLms.style.borderColor = "#e2e8f0";
            labelLms.style.background = "white";
            labelSa.style.borderColor = "#e2e8f0";
            labelSa.style.background = "white";
            if (radio.value === "admin_lms") {
              labelLms.style.borderColor = "#3b82f6";
              labelLms.style.background = "#eff6ff";
            } else {
              labelSa.style.borderColor = "#3b82f6";
              labelSa.style.background = "#eff6ff";
            }
          });
        });
      },
      preConfirm: () => {
        const role = document.querySelector('input[name="swal-edit-role"]:checked')?.value;
        const photoFile = document.getElementById("swal-edit-photo").files[0];
        return { role, photoFile };
      }
    });

    if (isConfirmed && formData) {
      try {
        showToast({ title: "Menyimpan perubahan...", icon: "info" });
        let newPhotoURL = s.photoURL;

        if (formData.photoFile) {
          const compressed = await compressImage(formData.photoFile);
          const { storage } = await import("@/lib/firebase");
          const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");
          const fileName = `staff/${Date.now()}_${formData.photoFile.name}`;
          const storageRef = ref(storage, fileName);
          const uploadResult = await uploadBytes(storageRef, compressed);
          newPhotoURL = await getDownloadURL(uploadResult.ref);
        }

        const staffRef = doc(db, "staff", s.uid);
        await updateDoc(staffRef, { 
          role: formData.role,
          photoURL: newPhotoURL 
        });
        showToast({ title: "Data staff berhasil diperbarui", icon: "success" });
      } catch (error) {
        showError({ title: "Gagal Update Staff", text: error.message });
      }
    }
  };

  const handleDelete = async (s) => {
    const result = await showConfirm({
      title: `Hapus Akses: ${s.name}?`,
      text: `Staff ini akan kehilangan seluruh akses ke Admin Panel. Aksi ini tidak dapat dibatalkan.`,
      confirmText: "Ya, Hapus Akses",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });
    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "staff", s.uid));
        showToast({ title: `Akses ${s.name} telah dihapus.`, icon: "success" });
      } catch (error) {
        showError({ title: "Gagal Menghapus", text: error.message });
      }
    }
  };

  const handleUpdateCode = async (s) => {
    const { value: newCode, isConfirmed } = await Swal.fire({
      title: "Ganti Kode Akses",
      input: "text",
      inputLabel: `Masukkan kode akses baru untuk ${s.name}`,
      inputPlaceholder: "Ketik kode akses baru di sini...",
      inputValue: s.accessCode,
      showCancelButton: true,
      confirmButtonText: "Update Kode",
      cancelButtonText: "Batal",
      confirmButtonColor: "#3b82f6",
      inputValidator: (v) => {
        if (!v) return "Kode tidak boleh kosong!";
        if (v.trim().length < 6) return "Kode minimal 6 karakter!";
      },
      customClass: {
        popup: '!rounded-2xl !font-sans',
        input: '!rounded-xl !border-2 !border-slate-200 !font-mono !font-bold !tracking-widest !text-primary',
        confirmButton: '!rounded-xl !font-bold',
        cancelButton: '!rounded-xl !font-bold',
      }
    });
    
    if (isConfirmed) {
      const cleanCode = newCode.trim();
      try {
        const staffRef = doc(db, "staff", s.uid);
        await updateDoc(staffRef, { accessCode: cleanCode });
        showSuccess({ title: "Kode Berhasil Diubah", text: `Kode akses baru untuk <strong>${s.name}</strong> adalah <strong>${cleanCode}</strong>.` });
      } catch (error) {
        showError({ title: "Gagal Update Kode", text: error.message });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center">
        <Button variant="primary" onClick={handleAddStaff}>
          <span className="material-symbols-outlined mr-2">person_add</span>
          Tambah Staff
        </Button>
      </div>

      <div className="glass-panel rounded-xl overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-white/40 text-slate-600 font-semibold border-b border-white/60">
            <tr>
              <th className="px-6 py-4">Nama & Email</th>
              <th className="px-6 py-4">Role</th>
              <th className="px-6 py-4">Kode Akses</th>
              <th className="px-6 py-4">Login Terakhir</th>
              <th className="px-6 py-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {isLoading ? (
              <tr>
                <td colSpan="5" className="px-6 py-10 text-center">
                   <div className="flex flex-col items-center gap-2">
                     <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                     <p className="text-slate-400 text-xs">Memuat data staff...</p>
                   </div>
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-6 py-10 text-center text-slate-400 text-sm italic">
                  Belum ada data staff.
                </td>
              </tr>
            ) : staff.map((s) => (
              <tr 
                key={s.uid} 
                onClick={() => handleEditRole(s)}
                className="hover:bg-primary/5 transition-colors cursor-pointer group"
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary-fixed text-primary flex items-center justify-center font-bold text-sm overflow-hidden shrink-0 border border-white/50 shadow-sm">
                      {s.photoURL ? (
                        <img src={s.photoURL} alt={s.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{s.name?.charAt(0) || "?"}</span>
                      )}
                    </div>
                    <div>
                      <p className="font-bold text-on-surface leading-tight">{s.name}</p>
                      <p className="text-[11px] text-slate-500">{s.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <Badge variant={s.role === 'super_admin' ? 'primary' : 'neutral'}>
                    {s.role === 'super_admin' ? '🔑 Super Admin' : '📋 Admin LMS'}
                  </Badge>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <code className="text-xs bg-slate-900 text-green-400 px-2 py-1 rounded-lg font-mono tracking-wider">
                      {s.accessCode}
                    </code>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleCopyCode(s.accessCode, s.uid); }}
                      className="text-slate-400 hover:text-primary transition-colors"
                      title="Salin kode"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {copiedId === s.uid ? "check" : "content_copy"}
                      </span>
                    </button>
                  </div>
                </td>
                <td className="px-6 py-4 text-slate-500 text-xs">
                  {s.lastLogin ? new Date(s.lastLogin).toLocaleString('id-ID') : '-'}
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handleEditRole(s)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-white border border-primary text-primary hover:bg-primary hover:text-white transition-all"
                      title="Edit Role"
                    >
                      <span className="material-symbols-outlined text-[16px]">manage_accounts</span>
                    </button>
                    <button
                      onClick={() => handleUpdateCode(s)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-white border border-orange-400 text-orange-500 hover:bg-orange-500 hover:text-white transition-all"
                      title="Update Kode"
                    >
                      <span className="material-symbols-outlined text-[16px]">key</span>
                    </button>
                    {s.uid !== 'staff-001' && (
                      <button
                        onClick={() => handleDelete(s)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg bg-white border border-danger text-danger hover:bg-danger hover:text-white transition-all"
                        title="Hapus Akses"
                      >
                        <span className="material-symbols-outlined text-[16px]">person_remove</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
