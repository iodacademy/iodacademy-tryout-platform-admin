export const DUMMY_EVENTS = [
  {
    id: "evt-001",
    name: "Akbar Tryout CPNS Nasional 2026",
    description: "Tryout terbesar tahun ini untuk persiapan SKD CPNS 2026. Dapatkan analisis mendalam dan ranking nasional.",
    benefit: "- Ranking Nasional\n- Pembahasan Video\n- Rasionalisasi Jurusan",
    startDate: "2026-05-15T08:00",
    endDate: "2026-05-16T23:59",
    registrationDeadline: "2026-05-14T23:59",
    quota: 5000,
    price: 49000,
    originalPrice: 99000,
    status: "buka", // draft, buka, berlangsung, selesai
    midtransItemId: "ITEM-EVT-001",
    registrantsCount: 1250,
    subtests: [
      { id: "sub-evt-001", subtestTypeId: "st-cpns-twk", subtestTypeName: "Tes Wawasan Kebangsaan (TWK)", duration: 30, order: 1 },
      { id: "sub-evt-002", subtestTypeId: "st-cpns-tiu", subtestTypeName: "Tes Intelegensia Umum (TIU)", duration: 30, order: 2 },
      { id: "sub-evt-003", subtestTypeId: "st-cpns-tkp", subtestTypeName: "Tes Karakteristik Pribadi (TKP)", duration: 40, order: 3 },
    ]
  },
  {
    id: "evt-002",
    name: "Tryout UTBK SNBT Gelombang 1",
    description: "Simulasi UTBK SNBT dengan format terbaru (TPS & Literasi).",
    benefit: "- Penilaian IRT\n- Rekomendasi PTN",
    startDate: "2026-04-20T08:00",
    endDate: "2026-04-22T23:59",
    registrationDeadline: "2026-04-19T23:59",
    quota: 2000,
    price: 35000,
    originalPrice: null,
    status: "berlangsung",
    midtransItemId: "ITEM-EVT-002",
    registrantsCount: 1980,
    subtests: [
      { id: "sub-evt-004", subtestTypeId: "st-utbk-pu", subtestTypeName: "Penalaran Umum", duration: 30, order: 1 },
      { id: "sub-evt-005", subtestTypeId: "st-utbk-pk", subtestTypeName: "Pengetahuan Kuantitatif", duration: 20, order: 2 },
    ]
  },
  {
    id: "evt-003",
    name: "Simulasi BUMN Batch 2",
    description: "Persiapan matang untuk RBB BUMN.",
    benefit: "- Soal Standar BUMN\n- Pembahasan Teks",
    startDate: "2026-06-10T08:00",
    endDate: "2026-06-11T23:59",
    registrationDeadline: "2026-06-09T23:59",
    quota: 1000,
    price: 25000,
    originalPrice: 50000,
    status: "draft",
    midtransItemId: "ITEM-EVT-003",
    registrantsCount: 0,
    subtests: []
  }
];
