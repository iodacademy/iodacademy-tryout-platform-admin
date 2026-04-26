export const DUMMY_CATEGORIES = [
  {
    id: "cat-001",
    name: "CPNS",
    description: "Kategori untuk Calon Pegawai Negeri Sipil",
    subtestCount: 3
  },
  {
    id: "cat-002",
    name: "BUMN",
    description: "Kategori untuk Rekrutmen Bersama BUMN",
    subtestCount: 2
  },
  {
    id: "cat-003",
    name: "UTBK SNBT",
    description: "Kategori untuk Ujian Tulis Berbasis Komputer SNBT",
    subtestCount: 4
  }
];

export const DUMMY_SUBTEST_TYPES = [
  {
    id: "st-cpns-twk",
    categoryId: "cat-001",
    name: "Tes Wawasan Kebangsaan",
    code: "TWK",
    scoringType: "binary" // binary (Benar=5, Salah=0)
  },
  {
    id: "st-cpns-tiu",
    categoryId: "cat-001",
    name: "Tes Intelegensia Umum",
    code: "TIU",
    scoringType: "binary" // binary (Benar=5, Salah=0)
  },
  {
    id: "st-cpns-tkp",
    categoryId: "cat-001",
    name: "Tes Karakteristik Pribadi",
    code: "TKP",
    scoringType: "weighted" // weighted (1-5 poin)
  },
  {
    id: "st-bumn-akhlak",
    categoryId: "cat-002",
    name: "Core Values AKHLAK",
    code: "AKHLAK",
    scoringType: "binary"
  },
  {
    id: "st-bumn-tkd",
    categoryId: "cat-002",
    name: "Tes Kemampuan Dasar",
    code: "TKD",
    scoringType: "binary"
  },
  {
    id: "st-utbk-pu",
    categoryId: "cat-003",
    name: "Penalaran Umum",
    code: "PU",
    scoringType: "binary"
  },
  {
    id: "st-utbk-pk",
    categoryId: "cat-003",
    name: "Pengetahuan Kuantitatif",
    code: "PK",
    scoringType: "binary"
  }
];
