export const DUMMY_TRYOUTS = [
  {
    tryoutId: "TO-001",
    name: "Tryout CPNS SKD Premium Batch 1",
    description: "Tryout lengkap Seleksi Kompetensi Dasar (SKD) dengan materi TWK, TIU, dan TKP sesuai kisi-kisi terbaru BKN.",
    categoryId: "CAT-CPNS",
    categoryName: "CPNS",
    mode: "subtest",
    totalQuestions: 110,
    maxAttempts: 3,
    kkmEnabled: true,
    kkm: {
      "SUB-TWK": 65,
      "SUB-TIU": 80,
      "SUB-TKP": 166
    },
    status: "online",
    isUsedInEvent: false,
    createdAt: "2023-11-01T10:00:00Z",
    subtests: [
      { subtestTypeId: "SUB-TWK", subtestTypeName: "Tes Wawasan Kebangsaan", questionCount: 30, order: 1, durationMinutes: 30 },
      { subtestTypeId: "SUB-TIU", subtestTypeName: "Tes Intelegensia Umum", questionCount: 35, order: 2, durationMinutes: 40 },
      { subtestTypeId: "SUB-TKP", subtestTypeName: "Tes Karakteristik Pribadi", questionCount: 45, order: 3, durationMinutes: 30 }
    ],
    assignedPackageIds: ["PKG-GOLD", "PKG-DIAMOND"],
    questionWeights: {
      "SUB-TWK": 5,
      "SUB-TIU": 5
      // TKP is weighted, handled in questions
    }
  },
  {
    tryoutId: "TO-002",
    name: "Tryout UTBK SNBT 2024",
    description: "Persiapan lengkap UTBK-SNBT dengan 7 subtes mencakup TPS dan Literasi.",
    categoryId: "CAT-UTBK",
    categoryName: "UTBK-SNBT",
    mode: "subtest",
    totalQuestions: 155,
    maxAttempts: 3,
    kkmEnabled: false,
    kkm: null,
    status: "online",
    isUsedInEvent: false,
    createdAt: "2024-01-10T09:30:00Z",
    subtests: [
      { subtestTypeId: "SUB-PU", subtestTypeName: "Penalaran Umum", questionCount: 30, order: 1, durationMinutes: 30 },
      { subtestTypeId: "SUB-PPU", subtestTypeName: "Pengetahuan & Pemahaman Umum", questionCount: 20, order: 2, durationMinutes: 15 },
      { subtestTypeId: "SUB-LIT-IND", subtestTypeName: "Literasi Bahasa Indonesia", questionCount: 30, order: 3, durationMinutes: 45 }
    ],
    assignedPackageIds: [], // All packages
    questionWeights: {
      "SUB-PU": 1,
      "SUB-PPU": 1,
      "SUB-LIT-IND": 1
    }
  },
  {
    tryoutId: "TO-003",
    name: "Tryout BUMN TKD & Core Values",
    description: "Tryout TKD BUMN (Verbal, Numerik, Logika) digabung menjadi satu sesi tanpa tab subtes terpisah.",
    categoryId: "CAT-BUMN",
    categoryName: "BUMN",
    mode: "general",
    totalQuestions: 100,
    durationMinutes: 120, // Single duration for general mode
    maxAttempts: 1,
    kkmEnabled: false,
    kkm: null,
    status: "offline",
    isUsedInEvent: true,
    createdAt: "2024-03-05T14:00:00Z",
    subtests: [], // Empty for general mode
    assignedPackageIds: ["PKG-DIAMOND"],
    questionWeights: {
      "general": 1
    }
  }
];
