export const DUMMY_USERS = [
  {
    uid: "USR-8921-X",
    name: "Sarah Jenkins",
    email: "s.jenkins@example.com",
    photoURL: "https://lh3.googleusercontent.com/aida-public/AB6AXuBSYdGoUl6RjBggIfy4N2pVeFiA_ljQzrzRzMZPKa3KG9cL6mcTemVDBekfn7_ej4ZXMMnUkibdWPCls7FZpk3tNbJdubXKr2_ot1BNAoYC-s2HZ25w8Tb6xJpi6fdZaEQku7K8yxiWj0nLXdTLSOgeEKt7yk3_CIfMiqoiovrlX-pifNE2Z4wevPVCmGZbLRAdFuCsuWwdhQMBaSeqqtvzDN4Gdt7zoM2AhgjX9tzgkUdkXr_RKJih3fFZPzwSzKsqt99Br9s6oe0",
    role: "user",
    city: "Jakarta Selatan",
    province: "DKI Jakarta",
    institution: "Universitas Indonesia",
    tryoutQuota: 14,
    totalQuotaEarned: 25,
    diamondBalance: 0,
    totalDiamondEarned: 0,
    createdAt: "2023-10-12T08:00:00Z",
    isActive: true,
    stats: {
      totalTryouts: 24,
      averageScore: 86,
      currentPackage: "Premium",
    },
    activities: [
      { id: "ACT-1", type: "tryout", title: "Completed Tryout SNBT 2024 - Batch 3", details: "Score: 780 • Math focused", time: "2 hrs ago", icon: "assignment_turned_in" },
      { id: "ACT-2", type: "login", title: "System Login", details: "IP: 192.168.1.1 • Web Browser", time: "Yesterday", icon: "login" },
      { id: "ACT-3", type: "transaction", title: "Purchased Premium Package", details: "Transaction ID: TRC-992-A", time: "15 Oct 2023", icon: "shopping_cart" },
    ]
  },
  {
    uid: "USR-1024-Y",
    name: "Budi Santoso",
    email: "budi.santoso@example.com",
    photoURL: "https://lh3.googleusercontent.com/aida-public/AB6AXuArN73uyrMDcJZ8xhMDd01xt1-3iz1_ZnRB3VWaqHJiTIrM7Zwt41-mkZXhlqGLjSrPQg9M1cLYeOFWROXpYNt5itvrAtyYoETgTmUHqI8rWZmwEyYKi30l-ED0d3Yly3lrr2MhU4_ucLlBccmG8MQKhaFfthFHpZFkT83yzcjw76Q4RtX3GUHGHfGi0bqj6JmaEblF8fFKcBxN9x_wrnkRVXI7X7U7QD2rjVVZb98HuLswxn9RRbivCeFPrfD-tUo35616xBGUU4Y",
    role: "user",
    city: "Bandung",
    province: "Jawa Barat",
    institution: "ITB",
    tryoutQuota: 2,
    totalQuotaEarned: 5,
    diamondBalance: 0,
    totalDiamondEarned: 0,
    createdAt: "2024-01-15T10:30:00Z",
    isActive: true,
    stats: {
      totalTryouts: 3,
      averageScore: 75,
      currentPackage: "Basic",
    },
    activities: [
      { id: "ACT-4", type: "tryout", title: "Completed Tryout BUMN 2024", details: "Score: 750", time: "1 week ago", icon: "assignment_turned_in" },
    ]
  },
  {
    uid: "USR-5532-Z",
    name: "Rina Melati",
    email: "rina.m@example.com",
    photoURL: "",
    role: "user",
    city: "Surabaya",
    province: "Jawa Timur",
    institution: "SMAN 1 Surabaya",
    tryoutQuota: 0,
    totalQuotaEarned: 1,
    diamondBalance: 0,
    totalDiamondEarned: 0,
    createdAt: "2024-03-20T14:15:00Z",
    isActive: false, // Suspended
    stats: {
      totalTryouts: 1,
      averageScore: 60,
      currentPackage: "Free",
    },
    activities: [
      { id: "ACT-5", type: "system", title: "Account Suspended", details: "Reason: Violation of terms", time: "2 days ago", icon: "block" },
    ]
  }
];
