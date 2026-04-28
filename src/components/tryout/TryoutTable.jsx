import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  deleteDoc, 
  doc,
  addDoc,
  getDocs,
  serverTimestamp 
} from "firebase/firestore";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { showConfirm, showToast, showError } from "@/lib/swal";

export default function TryoutTable() {
  const router = useRouter();
  const [tryouts, setTryouts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const [activeTab, setActiveTab] = useState('mandiri');

  useEffect(() => {
    const q = query(collection(db, "tryouts"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tryoutList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setTryouts(tryoutList);
      setIsLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleDelete = async (to) => {
    const result = await showConfirm({
      title: `Hapus Tryout: ${to.name}?`,
      text: "Data tryout, subtes, dan soal di dalamnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.",
      confirmText: "Ya, Hapus Permanen",
      cancelText: "Batal",
      icon: "warning",
      confirmColor: "#ef4444",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "tryouts", to.id));
        showToast({ title: "Tryout berhasil dihapus", icon: "success" });
      } catch (error) {
        showError({ title: "Gagal Menghapus", text: error.message });
      }
    }
  };

  const handleDuplicate = async (to) => {
    const result = await showConfirm({
      title: `Duplikat Tryout?`,
      text: `Seluruh data tryout "${to.name}" termasuk subtes dan seluruh bank soal di dalamnya akan disalin.`,
      confirmText: "Ya, Duplikat",
      icon: "info",
    });

    if (result.isConfirmed) {
      setIsLoading(true);
      showToast({ title: "Sedang menduplikat data...", icon: "info" });
      
      try {
        // 1. Copy Main Document
        const newTryoutData = {
          ...to,
          name: `(Copy) ${to.name}`,
          status: "offline",
          isDuplicateDraft: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        delete newTryoutData.id; // Remove old ID

        const newDocRef = await addDoc(collection(db, "tryouts"), newTryoutData);
        const newId = newDocRef.id;

        // 2. Copy Questions Sub-collection
        const questionsSnap = await getDocs(collection(db, `tryouts/${to.id}/questions`));
        const copyPromises = questionsSnap.docs.map(qDoc => {
          const qData = qDoc.data();
          return addDoc(collection(db, `tryouts/${newId}/questions`), qData);
        });

        await Promise.all(copyPromises);

        showToast({ title: "Tryout berhasil diduplikasi!", icon: "success" });
        // Redirect to edit the new copy so they can change name/type
        router.push(`/admin/tryout/${newId}?tab=info`);
      } catch (error) {
        showError({ title: "Gagal Duplikasi", text: error.message });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const filteredTryouts = tryouts.filter((to) => {
    const matchSearch = to.name?.toLowerCase().includes(search.toLowerCase()) || 
                      to.categoryName?.toLowerCase().includes(search.toLowerCase());
    const matchMode = filterMode === "all" || to.mode === filterMode;
    const matchStatus = filterStatus === "all" || to.status === filterStatus;
    const matchTab = activeTab === 'nasional' ? to.isUsedInEvent === true : !to.isUsedInEvent;
    
    return matchSearch && matchMode && matchStatus && matchTab;
  });

  return (
    <div className="glass-panel rounded-xl flex flex-col overflow-hidden">
      {/* Header with Tabs & Filters */}
      <div className="border-b border-white/40 bg-white/20 px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-2">
        {/* Left: Tabs */}
        <div className="flex gap-6 self-end -mb-[2px]">
          <button
            onClick={() => setActiveTab('mandiri')}
            className={`pb-4 pt-4 font-semibold text-sm transition-all border-b-2 ${
              activeTab === 'mandiri' 
                ? 'border-primary text-primary' 
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Tryout Mandiri
          </button>
          <button
            onClick={() => setActiveTab('nasional')}
            className={`pb-4 pt-4 font-semibold text-sm transition-all border-b-2 ${
              activeTab === 'nasional' 
                ? 'border-primary text-primary' 
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Tryout Nasional (Event)
          </button>
        </div>

        {/* Right: Filters */}
        <div className="flex flex-col sm:flex-row gap-3 py-2">
          <div className="relative w-full sm:w-64">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
            <input
              type="text"
              placeholder="Cari nama atau kategori..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full glass-input rounded-lg py-2 pl-9 pr-4 text-xs text-on-surface placeholder-slate-400"
            />
          </div>
          <select 
            value={filterMode} 
            onChange={(e) => setFilterMode(e.target.value)}
            className="glass-input rounded-lg py-2 px-3 text-xs text-on-surface"
          >
            <option value="all">Semua Mode</option>
            <option value="subtest">Dengan Subtes</option>
            <option value="general">General</option>
          </select>
          <select 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
            className="glass-input rounded-lg py-2 px-3 text-xs text-on-surface"
          >
            <option value="all">Semua Status</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left responsive-table">
          <thead className="bg-surface-container/30">
            <tr>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Nama Tryout</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Kategori</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Mode</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Total Soal</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Status</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/20">
            {isLoading ? (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                    <p className="text-slate-400 text-sm">Memproses data...</p>
                  </div>
                </td>
              </tr>
            ) : filteredTryouts.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center text-slate-500 font-medium italic">
                  Tidak ada tryout yang ditemukan.
                </td>
              </tr>
            ) : (
              filteredTryouts.map((to) => (
                <tr 
                  key={to.id} 
                  onClick={() => router.push(`/admin/tryout/${to.id}?tab=info`)}
                  className="hover:bg-primary/5 transition-colors group cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <p className="font-semibold text-on-surface group-hover:text-primary transition-colors">{to.name}</p>
                    <p className="text-xs text-slate-500 line-clamp-1 mt-1 max-w-xs">{to.description || 'Tidak ada deskripsi'}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wide">
                      {to.categorySlug || to.categoryName || 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-slate-600">
                      {to.mode === "subtest" ? "Dengan Subtes" : "General"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-on-surface text-center">{to.totalQuestions || 0}</td>
                  <td className="px-6 py-4 text-center">
                    <Badge variant={to.status === "online" ? "success" : "neutral"}>
                      {to.status === "online" ? "Online" : "Offline"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                      <Button 
                        variant="ghost" 
                        className="w-8 h-8 p-0 flex items-center justify-center bg-white text-blue-600 border-blue-200 rounded-lg shadow-sm hover:shadow-md hover:bg-blue-50" 
                        title="Duplikat"
                        onClick={() => handleDuplicate(to)}
                      >
                        <span className="material-symbols-outlined text-[18px]">content_copy</span>
                      </Button>
                      <Link href={`/admin/tryout/${to.id}?tab=info`}>
                        <Button variant="ghost" className="w-8 h-8 p-0 flex items-center justify-center bg-white text-primary border-primary rounded-lg shadow-sm hover:shadow-md" title="Edit">
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </Button>
                      </Link>
                      <Button 
                        variant="danger" 
                        className="w-8 h-8 p-0 flex items-center justify-center rounded-lg shadow-sm hover:shadow-md" 
                        title="Hapus"
                        onClick={() => handleDelete(to)}
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
