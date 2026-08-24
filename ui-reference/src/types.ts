export enum CandidateStage {
  LAMARAN_MASUK = 'LAMARAN_MASUK',                  // 1. Belum Screening
  SCREENING_CV = 'SCREENING_CV',                    // 2. Lolos CV
  WA_FORM_SENT = 'WA_FORM_SENT',                    // 3. Dikirim WA
  WA_FORM_SUBMITTED = 'WA_FORM_SUBMITTED',          // 4. Form Masuk
  SIAP_KIRIM_TEST = 'SIAP_KIRIM_TEST',              // 5. Siap Kirim Test
  EMAIL_TEST_SENT = 'EMAIL_TEST_SENT',              // 6. Dikirim Tes
  TEST_SUBMITTED = 'TEST_SUBMITTED',                // 7. Tes Selesai
  INTERVIEW_SCHEDULED = 'INTERVIEW_SCHEDULED',      // 8. Penjadwalan Interview
  INTERVIEW_COMPLETED = 'INTERVIEW_COMPLETED',      // 9. Hasil Interview
  OFFERING_SENT = 'OFFERING_SENT',                  // 10. Offering
  OFFERING_ACCEPTED = 'OFFERING_ACCEPTED',          // 11. Form Offering
  MUNDUR = 'MUNDUR',                                // 12. Mengundurkan Diri
  DITOLAK = 'DITOLAK'                               // Terminal: Tidak Lolos / Ditolak
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  jabatan?: string;                                 // Jabatan (e.g. Staff, Senior, Intern)
  originalPosition?: string;                        // Keperluan pemberitahuan jika disunting kandidat
  originalJabatan?: string;                         // Keperluan pemberitahuan jika disunting kandidat
  isPositionEditedByCandidate?: boolean;            // Tanda jika pelamar mengubah posisi/jabatan
  source: 'Email' | 'Manual' | 'CSV Glints';
  cvUrl?: string;                                   // Tautan berkas resume/CV
  appliedAt: string;
  stage: CandidateStage;
  history: StageHistory[];
  
  // WhatsApp / Screening Form responses (Stage 4 - Form Masuk)
  screeningResponse?: {
    agreementSigned: boolean;                       // Naskah perjanjian hrd yang dicentang
    joiningDate: string;                            // Tanggal bergabung
    expectedSalary: string;                         // Ekspektasi gaji
    relocateSedia: string;                          // Kesediaan penempatan luar kota ("Ya" / "Tidak")
    questionsAnswers: {                             // Pertanyaan lanjutan & kompetensi
      question: string;
      answer: string;
      type: 'lanjutan' | 'kompetensi';
    }[];
    portfolioUrl?: string;                          // Tautan portofolio
    submittedAt?: string;
  };

  // Email Test Responses (Stage 6 & 7)
  testResponse?: {
    startedAt?: string;
    submittedAt?: string;
    answers: {
      questionId: string;
      question: string;
      codeAnswer?: string;
      textAnswer: string;
    }[];
    score?: number;                                 // skor pengerjaan
    sessionReopened?: boolean;                      // Apakah sesi tes pernah dibuka kembali
    reopenedReason?: string;                        // Alasan pembukaan kembali sesi tes
    expiresAt?: string;                             // Tenggat waktu tes
  };

  // Interview details (Stage 8 & 9)
  interviewDetails?: {
    date?: string;                                  // Tanggal wawancara (YYYY-MM-DD)
    time?: string;                                  // Jam wawancara (HH:MM)
    interviewer?: string;                           // Pewawancara
    notes?: string;                                 // Catatan hasil interview oleh HRD
    status?: 'Menunggu' | 'Lolos' | 'Tidak Lolos' | 'Pertimbangkan';
    sent?: boolean;                                 // Tanda berhasil terkirim email
  };

  // Offering details (Stage 10, 11 & 12)
  offeringDetails?: {
    salary?: string;                                // Nominal penawaran gaji
    sentAt?: string;
    status: 'pending' | 'accepted' | 'rejected' | 'negotiating';
    signedDocUrl?: string;                          // File dokumen bertandatangan yang dikirim pelamar
    rejectReason?: string;                          // Alasan jika menolak
    negotiationNotes?: string;                      // Catatan diskusi lebih lanjut
  };
}

export interface StageHistory {
  stage: CandidateStage;
  updatedAt: string;
  note?: string;
  actor: string; // "HRD" or "Kandidat" or "System"
}

export interface MessageTemplate {
  id: string;
  type: 'Rejection_CV' | 'Rejection_Form' | 'Rejection_Test' | 'WA_Form_Invitation' | 'Email_Test_Invitation';
  title: string;
  subject?: string;
  content: string;
}

export interface NaskahPerjanjian {
  id: string;
  title: string;
  content: string;
}

export interface FormTemplateQuestion {
  id: string;
  question: string;
  type: 'lanjutan' | 'kompetensi';
}

export interface FormTemplate {
  id: string;
  title: string;
  jenis: string; // Jenis/kategori formulir
  questions: FormTemplateQuestion[];
}

export interface TestTemplateQuestion {
  id: string;
  question: string;
  isCode?: boolean;
}

export interface TestTemplate {
  id: string;
  title: string;
  questions: TestTemplateQuestion[];
}

export interface VacancyMapping {
  positionName: string; // lowongan name
  naskahId: string;
  formIds: string[]; // Form A, B, C
  testIds: string[]; // Test A, B, C
}
