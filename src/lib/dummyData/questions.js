export const DUMMY_QUESTIONS = [
  {
    id: "Q-101",
    tryoutId: "TO-001",
    subtestId: "SUB-TWK",
    text: "Siapakah pencipta lagu kebangsaan Indonesia Raya?",
    images: [],
    scoringType: "binary", // binary (benar/salah) atau weighted (1-5 point, misal TKP)
    options: [
      { id: "O-1", text: "Ismail Marzuki", image: null, isCorrect: false, score: 0 },
      { id: "O-2", text: "W.R. Supratman", image: null, isCorrect: true, score: 5 },
      { id: "O-3", text: "Ibu Sud", image: null, isCorrect: false, score: 0 },
      { id: "O-4", text: "H. Mutahar", image: null, isCorrect: false, score: 0 },
      { id: "O-5", text: "Kusbini", image: null, isCorrect: false, score: 0 }
    ],
    explanation: "Lagu kebangsaan Indonesia Raya diciptakan oleh Wage Rudolf Supratman dan pertama kali dikumandangkan pada Kongres Pemuda II tanggal 28 Oktober 1928."
  },
  {
    id: "Q-102",
    tryoutId: "TO-001",
    subtestId: "SUB-TIU",
    text: "Jika 3x + 5 = 20, berapakah nilai dari 2x?",
    images: [],
    scoringType: "binary",
    options: [
      { id: "O-6", text: "10", image: null, isCorrect: true, score: 5 },
      { id: "O-7", text: "5", image: null, isCorrect: false, score: 0 },
      { id: "O-8", text: "15", image: null, isCorrect: false, score: 0 },
      { id: "O-9", text: "12", image: null, isCorrect: false, score: 0 },
      { id: "O-10", text: "8", image: null, isCorrect: false, score: 0 }
    ],
    explanation: "3x = 15, sehingga x = 5. Nilai 2x = 2(5) = 10."
  },
  {
    id: "Q-103",
    tryoutId: "TO-001",
    subtestId: "SUB-TKP",
    text: "Anda ditugaskan untuk memimpin tim yang anggotanya memiliki latar belakang yang berbeda-beda. Bagaimana Anda akan membangun kerjasama dalam tim?",
    images: [],
    scoringType: "weighted", // 1 to 5 points
    options: [
      { id: "O-11", text: "Membagi tugas sesuai keahlian dan mengadakan rapat koordinasi rutin", image: null, score: 5 },
      { id: "O-12", text: "Mengenal setiap anggota secara personal untuk membangun kedekatan", image: null, score: 4 },
      { id: "O-13", text: "Memberikan instruksi yang jelas dan tegas agar tidak ada yang bingung", image: null, score: 3 },
      { id: "O-14", text: "Menunggu anggota tim berinisiatif mengambil peran masing-masing", image: null, score: 2 },
      { id: "O-15", text: "Mengerjakan bagian yang penting sendiri agar hasilnya memuaskan", image: null, score: 1 }
    ],
    explanation: "Delegasi tugas sesuai kompetensi yang diiringi dengan komunikasi rutin adalah cara paling profesional dan efektif untuk memimpin tim yang beragam."
  }
];
