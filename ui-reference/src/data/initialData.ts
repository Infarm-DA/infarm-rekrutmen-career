import { Candidate, CandidateStage, MessageTemplate } from '../types';

export const INITIAL_TEMPLATES: MessageTemplate[] = [
  {
    id: '1',
    type: 'Rejection_CV',
    title: 'Penolakan - Tahap Screening CV (Email)',
    subject: 'Update Lamaran Pekerjaan - [Nama Perusahaan]',
    content: 'Yth. [Nama Kandidat],\n\nTerima kasih atas minat Anda untuk bergabung bersama kami sebagai [Posisi].\n\nSetelah meninjau CV dan profil Anda dengan seksama, kami menginformasikan bahwa saat ini kami belum dapat melanjutkan lamaran Anda ke tahap berikutnya. Profil Anda akan kami simpan dalam database kami untuk peluang karir di masa mendatang.\n\nKami mendoakan yang terbaik untuk karir Anda.\n\nSalam hangat,\nHRD Team'
  },
  {
    id: '2',
    type: 'Rejection_Form',
    title: 'Penolakan - Tahap Form Screening (Email)',
    subject: 'Update Proses Seleksi - [Nama Perusahaan]',
    content: 'Yth. [Nama Kandidat],\n\nTerima kasih telah meluangkan waktu untuk mengisi Formulir Screening & Komitmen Awal kami untuk posisi [Posisi].\n\nSetelah melakukan evaluasi mendalam terhadap tanggapan yang Anda berikan, mohon maaf kami belum dapat melanjutkan proses rekrutmen Anda ke tahap tes teknis berikutnya karena adanya ketidakcocokan kriteria komitmen awal yang kami butuhkan saat ini.\n\nTetap semangat dan sukses selalu.\n\nSalam hangat,\nHRD Team'
  },
  {
    id: '3',
    type: 'Rejection_Test',
    title: 'Penolakan - Tahap Hasil Tes (Email)',
    subject: 'Hasil Evaluasi Tes Teknis - [Nama Perusahaan]',
    content: 'Yth. [Nama Kandidat],\n\nTerima kasih telah mengerjakan Tes Kompetensi Teknis untuk posisi [Posisi].\n\nKami sangat menghargai usaha dan waktu yang Anda dedikasikan. Namun, berdasarkan hasil penilaian tim teknis kami, skor dan penyelesaian tes Anda belum memenuhi standar minimum kelolosan untuk tahap ini.\n\nTerima kasih atas partisipasi Anda, semoga kita dapat bekerjasama di lain kesempatan.\n\nSalam hangat,\nHRD Team'
  },
  {
    id: '4',
    type: 'WA_Form_Invitation',
    title: 'Undangan Isi Form (WhatsApp)',
    content: 'Halo [Nama Kandidat],\n\nSelamat! CV Anda untuk posisi [Posisi] dinyatakan LOLOS screening awal oleh HRD.\n\nSebelum melangkah ke tahap tes, mohon isi formulir konformasi komitmen awal & kecocokan dasar di tautan berikut:\n[Tautan_Form]\n\nHarap diisi dalam waktu maksimal 2x24 jam. Terima kasih!\n- HRD Team'
  },
  {
    id: '5',
    type: 'Email_Test_Invitation',
    title: 'Undangan Tes Teknis (Email)',
    subject: 'Undangan Tes Teknis - [Posisi] - [Nama Perusahaan]',
    content: 'Yth. [Nama Kandidat],\n\nTerima kasih telah mengisi formulir komitmen awal kami dengan lengkap. Berdasarkan peninjauan, kami mengundang Anda untuk mengikuti Tes Teknis Online.\n\nAnda dapat mengakses lembar pengerjaan tes melalui tautan berikut:\n[Tautan_Tes]\n\nTes ini terdiri dari beberapa studi kasus praktis yang dirancang untuk mengukur pemahaman teknis Anda sebagai [Posisi]. Mohon selesaikan tes ini dalam waktu 3 hari.\n\nSelamat mengerjakan!\n\nSalam,\nHRD Team'
  }
];

export const INITIAL_CANDIDATES: Candidate[] = [
  {
    id: 'cand-1',
    name: 'Budi Santoso',
    email: 'budi.santoso@email.com',
    phone: '081234567890',
    position: 'Frontend Developer',
    source: 'CSV Glints',
    cvUrl: 'CV_Budi_Santoso_Frontend.pdf',
    appliedAt: '2026-08-18T09:15:00Z',
    stage: CandidateStage.LAMARAN_MASUK,
    history: [
      {
        stage: CandidateStage.LAMARAN_MASUK,
        updatedAt: '2026-08-18T09:15:00Z',
        note: 'Lamaran otomatis diimpor dari Glints CSV',
        actor: 'System'
      }
    ]
  },
  {
    id: 'cand-2',
    name: 'Siti Rahma',
    email: 'siti.rahma@email.com',
    phone: '085712345678',
    position: 'UI/UX Designer',
    source: 'Email',
    cvUrl: 'Portfolio_Siti_Rahma_UIUX.pdf',
    appliedAt: '2026-08-17T14:30:00Z',
    stage: CandidateStage.SCREENING_CV,
    history: [
      {
        stage: CandidateStage.LAMARAN_MASUK,
        updatedAt: '2026-08-17T14:30:00Z',
        note: 'Email CV masuk ke hrd@company.com',
        actor: 'System'
      },
      {
        stage: CandidateStage.SCREENING_CV,
        updatedAt: '2026-08-18T10:00:00Z',
        note: 'Dalam proses peninjauan CV oleh HRD',
        actor: 'HRD'
      }
    ]
  },
  {
    id: 'cand-3',
    name: 'Andi Wijaya',
    email: 'andi.wijaya@email.com',
    phone: '081987654321',
    position: 'Backend Engineer',
    source: 'Manual',
    cvUrl: 'CV_Andi_Backend_Senior.pdf',
    appliedAt: '2026-08-16T11:00:00Z',
    stage: CandidateStage.WA_FORM_SENT,
    history: [
      {
        stage: CandidateStage.LAMARAN_MASUK,
        updatedAt: '2026-08-16T11:00:00Z',
        note: 'Ditambahkan manual oleh HRD',
        actor: 'HRD'
      },
      {
        stage: CandidateStage.SCREENING_CV,
        updatedAt: '2026-08-16T13:45:00Z',
        note: 'CV disetujui. Lulus screening awal.',
        actor: 'HRD'
      },
      {
        stage: CandidateStage.WA_FORM_SENT,
        updatedAt: '2026-08-17T09:00:00Z',
        note: 'Tautan Form WA dikirim ke +6281987654321',
        actor: 'HRD'
      }
    ]
  },
  {
    id: 'cand-4',
    name: 'Dewi Lestari',
    email: 'dewi.lestari@email.com',
    phone: '081122334455',
    position: 'Product Manager',
    source: 'CSV Glints',
    cvUrl: 'PM_Dewi_Lestari_Resume.pdf',
    appliedAt: '2026-08-15T08:00:00Z',
    stage: CandidateStage.WA_FORM_SUBMITTED,
    history: [
      {
        stage: CandidateStage.LAMARAN_MASUK,
        updatedAt: '2026-08-15T08:00:00Z',
        note: 'Diimpor dari Glints CSV',
        actor: 'System'
      },
      {
        stage: CandidateStage.SCREENING_CV,
        updatedAt: '2026-08-15T11:20:00Z',
        note: 'CV lolos screening',
        actor: 'HRD'
      },
      {
        stage: CandidateStage.WA_FORM_SENT,
        updatedAt: '2026-08-15T14:00:00Z',
        note: 'Tautan Form WA dikirim',
        actor: 'HRD'
      },
      {
        stage: CandidateStage.WA_FORM_SUBMITTED,
        updatedAt: '2026-08-16T16:25:00Z',
        note: 'Kandidat mengisi form & menyatakan bersedia',
        actor: 'Kandidat'
      }
    ],
    screeningResponse: {
      agreementSigned: true,
      expectedSalary: 'Rp 14.000.000',
      joiningDate: '1 Bulan (30 hari)',
      relocateSedia: 'Ya',
      questionsAnswers: [
        {
          question: 'Apakah Anda bersedia bekerja dengan sistem WFO (Work From Office) di Jakarta Selatan?',
          answer: 'Ya, saya bersedia bekerja full WFO di kantor Jakarta Selatan.',
          type: 'lanjutan'
        },
        {
          question: 'Berapa tahun pengalaman Anda dalam memimpin product development lifecycle?',
          answer: 'Saya memiliki 4 tahun pengalaman sebagai Product Manager mengelola produk digital B2B dan SaaS.',
          type: 'kompetensi'
        }
      ],
      submittedAt: '2026-08-16T16:25:00Z'
    }
  },
  {
    id: 'cand-5',
    name: 'Rian Hidayat',
    email: 'rian.hidayat@email.com',
    phone: '082233445566',
    position: 'QA Engineer',
    source: 'Email',
    cvUrl: 'QA_Rian_H_CV.pdf',
    appliedAt: '2026-08-14T10:00:00Z',
    stage: CandidateStage.EMAIL_TEST_SENT,
    history: [
      {
        stage: CandidateStage.LAMARAN_MASUK,
        updatedAt: '2026-08-14T10:00:00Z',
        note: 'Lamaran via Email',
        actor: 'System'
      },
      {
        stage: CandidateStage.SCREENING_CV,
        updatedAt: '2026-08-14T15:00:00Z',
        note: 'CV lolos screening',
        actor: 'HRD'
      },
      {
        stage: CandidateStage.WA_FORM_SENT,
        updatedAt: '2026-08-15T10:10:00Z',
        note: 'Tautan Form WA dikirim',
        actor: 'HRD'
      },
      {
        stage: CandidateStage.WA_FORM_SUBMITTED,
        updatedAt: '2026-08-15T12:30:00Z',
        note: 'Kandidat mengisi form konfirmasi awal',
        actor: 'Kandidat'
      },
      {
        stage: CandidateStage.EMAIL_TEST_SENT,
        updatedAt: '2026-08-16T09:30:00Z',
        note: 'Link Tes Teknis dikirim lewat Email',
        actor: 'HRD'
      }
    ],
    screeningResponse: {
      agreementSigned: true,
      expectedSalary: 'Rp 8.500.000',
      joiningDate: 'Segera (Immediate)',
      relocateSedia: 'Ya',
      questionsAnswers: [
        {
          question: 'Apakah Anda bersedia melakukan overtime jika diperlukan rilis darurat?',
          answer: 'Ya, asalkan sesuai ketentuan lembur perusahaan.',
          type: 'lanjutan'
        }
      ],
      submittedAt: '2026-08-15T12:30:00Z'
    }
  },
  {
    id: 'cand-6',
    name: 'Indra Kusuma',
    email: 'indra.kusuma@email.com',
    phone: '081299887766',
    position: 'Data Analyst',
    source: 'CSV Glints',
    cvUrl: 'Data_Analyst_Indra_CV.pdf',
    appliedAt: '2026-08-12T09:00:00Z',
    stage: CandidateStage.TEST_SUBMITTED,
    history: [
      { stage: CandidateStage.LAMARAN_MASUK, updatedAt: '2026-08-12T09:00:00Z', note: 'Import Glints', actor: 'System' },
      { stage: CandidateStage.SCREENING_CV, updatedAt: '2026-08-12T14:00:00Z', note: 'CV disetujui', actor: 'HRD' },
      { stage: CandidateStage.WA_FORM_SENT, updatedAt: '2026-08-13T10:00:00Z', note: 'Undangan form WA', actor: 'HRD' },
      { stage: CandidateStage.WA_FORM_SUBMITTED, updatedAt: '2026-08-13T13:45:00Z', note: 'Form diisi setuju', actor: 'Kandidat' },
      { stage: CandidateStage.EMAIL_TEST_SENT, updatedAt: '2026-08-14T09:00:00Z', note: 'Link Tes Teknis dikirim', actor: 'HRD' },
      { stage: CandidateStage.TEST_SUBMITTED, updatedAt: '2026-08-15T17:10:00Z', note: 'Kandidat selesai mengerjakan tes kompetensi', actor: 'Kandidat' }
    ],
    screeningResponse: {
      agreementSigned: true,
      expectedSalary: 'Rp 11.000.000',
      joiningDate: '15 Hari',
      relocateSedia: 'Ya',
      questionsAnswers: [{ question: 'Apakah Anda menguasai Tableau/PowerBI?', answer: 'Ya, saya menguasai PowerBI secara mendalam.', type: 'kompetensi' }],
      submittedAt: '2026-08-13T13:45:00Z'
    },
    testResponse: {
      startedAt: '2026-08-15T15:00:00Z',
      submittedAt: '2026-08-15T17:10:00Z',
      answers: [
        {
          questionId: 'q-da-1',
          question: 'Bagaimana Anda menyelesaikan inkonsistensi data atau nilai null sebelum melakukan visualisasi?',
          textAnswer: 'Saya melakukan data cleansing menggunakan SQL/Python (Pandas). Untuk null value, saya periksa polanya: jika MCAR saya imputasi dengan mean/median, jika tidak relevan saya drop baris tersebut sesuai kesepakatan bisnis.'
        },
        {
          questionId: 'q-da-2',
          question: 'Jelaskan perbedaan mendasar antara JOIN dan UNION dalam SQL!',
          textAnswer: 'JOIN digunakan untuk menggabungkan kolom dari beberapa tabel berdasarkan kunci relasional (horizontal), sedangkan UNION digunakan untuk menggabungkan baris dari beberapa query yang memiliki jumlah dan tipe data kolom yang sama (vertikal).'
        }
      ]
    }
  },
  {
    id: 'cand-7',
    name: 'Clara Shinta',
    email: 'clara.shinta@email.com',
    phone: '087811223344',
    position: 'Mobile Developer',
    source: 'Manual',
    cvUrl: 'CV_Clara_Mobile_iOS.pdf',
    appliedAt: '2026-08-10T11:00:00Z',
    stage: CandidateStage.INTERVIEW_SCHEDULED,
    history: [
      { stage: CandidateStage.LAMARAN_MASUK, updatedAt: '2026-08-10T11:00:00Z', note: 'Input manual', actor: 'HRD' },
      { stage: CandidateStage.SCREENING_CV, updatedAt: '2026-08-10T16:00:00Z', note: 'CV sesuai standar iOS', actor: 'HRD' },
      { stage: CandidateStage.WA_FORM_SENT, updatedAt: '2026-08-11T09:30:00Z', note: 'Kirim link form WA', actor: 'HRD' },
      { stage: CandidateStage.WA_FORM_SUBMITTED, updatedAt: '2026-08-11T11:00:00Z', note: 'Form WA diisi bersedia', actor: 'Kandidat' },
      { stage: CandidateStage.EMAIL_TEST_SENT, updatedAt: '2026-08-12T09:00:00Z', note: 'Link Tes Teknis dikirim', actor: 'HRD' },
      { stage: CandidateStage.TEST_SUBMITTED, updatedAt: '2026-08-13T15:00:00Z', note: 'Tes di-submit', actor: 'Kandidat' },
      { stage: CandidateStage.INTERVIEW_SCHEDULED, updatedAt: '2026-08-14T10:00:00Z', note: 'Lolos Peninjauan Tes. Diundang wawancara langsung.', actor: 'HRD' }
    ],
    screeningResponse: {
      agreementSigned: true,
      expectedSalary: 'Rp 16.000.000',
      joiningDate: 'Immediate',
      relocateSedia: 'Ya',
      questionsAnswers: [],
      submittedAt: '2026-08-11T11:00:00Z'
    },
    testResponse: {
      startedAt: '2026-08-13T13:00:00Z',
      submittedAt: '2026-08-13T15:00:00Z',
      answers: [
        {
          questionId: 'q-mob-1',
          question: 'Bagaimana cara menangani memory leak di Swift/Kotlin?',
          textAnswer: 'Di Swift, menggunakan [weak self] atau [unowned self] untuk memutus retain cycles pada closure. Di Kotlin, pastikan references ke Context dilepas dan gunakan ViewModelScope untuk lifecycle-aware execution.'
        }
      ],
      score: 95
    },
    interviewDetails: {
      date: '2026-08-21T10:00:00',
      interviewer: 'Tim Lead Mobile & HR Manager',
      notes: 'Terjadwal untuk wawancara teknis dan kultural.',
      status: 'Menunggu'
    }
  },
  {
    id: 'cand-8',
    name: 'Eko Prasetyo',
    email: 'eko.prasetyo@email.com',
    phone: '081233449900',
    position: 'DevOps Engineer',
    source: 'Manual',
    cvUrl: 'DevOps_Eko_P_CV.pdf',
    appliedAt: '2026-08-15T15:00:00Z',
    stage: CandidateStage.MUNDUR,
    history: [
      { stage: CandidateStage.LAMARAN_MASUK, updatedAt: '2026-08-15T15:00:00Z', note: 'Ditambahkan manual', actor: 'HRD' },
      { stage: CandidateStage.SCREENING_CV, updatedAt: '2026-08-16T10:00:00Z', note: 'CV lolos screening', actor: 'HRD' },
      { stage: CandidateStage.WA_FORM_SENT, updatedAt: '2026-08-16T11:00:00Z', note: 'Link form WA dikirim', actor: 'HRD' },
      { stage: CandidateStage.MUNDUR, updatedAt: '2026-08-16T14:30:00Z', note: 'Kandidat menyatakan TIDAK BERSEDIA memenuhi kriteria gaji/WFO perusahaan', actor: 'Kandidat' }
    ],
    screeningResponse: {
      agreementSigned: false,
      expectedSalary: 'Rp 22.000.000',
      joiningDate: '1 Bulan',
      relocateSedia: 'Tidak',
      questionsAnswers: [
        { question: 'Apakah Anda bersedia WFO 5 hari/minggu?', answer: 'Maaf, saya mencari posisi full remote atau hybrid maksimal 1 hari WFO.', type: 'lanjutan' }
      ],
      submittedAt: '2026-08-16T14:30:00Z'
    }
  },
  {
    id: 'cand-9',
    name: 'Lina Marlina',
    email: 'lina.marlina@email.com',
    phone: '085711228833',
    position: 'Product Designer',
    source: 'CSV Glints',
    cvUrl: 'Lina_Design_Portfolio.pdf',
    appliedAt: '2026-08-11T13:00:00Z',
    stage: CandidateStage.DITOLAK,
    history: [
      { stage: CandidateStage.LAMARAN_MASUK, updatedAt: '2026-08-11T13:00:00Z', note: 'Import dari Glints', actor: 'System' },
      { stage: CandidateStage.SCREENING_CV, updatedAt: '2026-08-12T10:00:00Z', note: 'Pemeriksaan CV', actor: 'HRD' },
      { stage: CandidateStage.DITOLAK, updatedAt: '2026-08-12T11:30:00Z', note: 'Gagal screening CV: Pengalaman kurang dari kriteria minimum 3 tahun. Surat penolakan dikirim.', actor: 'HRD' }
    ]
  }
];

export const MOCK_TEST_QUESTIONS: Record<string, { id: string; question: string; isCode?: boolean }[]> = {
  'Frontend Developer': [
    { id: 'q-fe-1', question: 'Jelaskan perbedaan mendasar antara state dan props pada React, serta kapan waktu terbaik menggunakan React.memo()!' },
    { id: 'q-fe-2', question: 'Tuliskan cuplikan kode React sederhana yang mengambil data (fetch) dari API `https://jsonplaceholder.typicode.com/users` lalu menampilkannya dalam bentuk list.', isCode: true }
  ],
  'UI/UX Designer': [
    { id: 'q-ui-1', question: 'Bagaimana pendekatan Anda dalam merancang sistem desain (Design System) yang konsisten untuk aplikasi multi-platform (Web & Mobile)?' },
    { id: 'q-ui-2', question: 'Ceritakan studi kasus di mana Anda harus merancang alur pendaftaran (onboarding) yang rumit menjadi sangat intuitif bagi pengguna awam.' }
  ],
  'Backend Engineer': [
    { id: 'q-be-1', question: 'Bagaimana Anda merancang arsitektur database untuk menangani lonjakan lalu lintas yang ekstrem (High Traffic)? Jelaskan taktik caching, replication, atau sharding!' },
    { id: 'q-be-2', question: 'Tuliskan skema REST API atau query SQL sederhana untuk mencatat logs audit transaksi finansial secara aman!', isCode: true }
  ],
  'QA Engineer': [
    { id: 'q-qa-1', question: 'Tuliskan test cases yang lengkap untuk menguji fitur "Unggah Berkas" (File Upload) berukuran maksimal 5MB dengan ekstensi gambar saja (.jpg, .png)!' },
    { id: 'q-qa-2', question: 'Bagaimana cara Anda memprioritaskan bug jika rilis produksi tinggal 2 jam lagi, sementara ditemukan 1 critical bug dan 3 medium bugs?' }
  ],
  'Data Analyst': [
    { id: 'q-da-1', question: 'Bagaimana Anda menyelesaikan inkonsistensi data atau nilai null sebelum melakukan visualisasi?' },
    { id: 'q-da-2', question: 'Jelaskan perbedaan mendasar antara JOIN dan UNION dalam SQL!' }
  ],
  'Product Manager': [
    { id: 'q-pm-1', question: 'Bagaimana metode Anda dalam memprioritaskan fitur atau backlog produk menggunakan framework RICE (Reach, Impact, Confidence, Effort)?' },
    { id: 'q-pm-2', question: 'Jika stakeholders bersikeras menambahkan fitur yang tidak sesuai dengan roadmap produk, taktik apa yang Anda lakukan untuk mengelolanya?' }
  ],
  'Mobile Developer': [
    { id: 'q-mob-1', question: 'Bagaimana cara menangani memory leak di Swift/Kotlin?' },
    { id: 'q-mob-2', question: 'Bagaimana Anda mengimplementasikan sinkronisasi data offline-first pada aplikasi mobile?' }
  ],
  'DevOps Engineer': [
    { id: 'q-do-1', question: 'Jelaskan alur CI/CD pipeline yang biasa Anda setup dari push code ke GitHub hingga deploy di Kubernetes / Cloud Run!' },
    { id: 'q-do-2', question: 'Bagaimana Anda mendiagnosis masalah jika aplikasi tiba-tiba mengalami downtime dan log container memunculkan error "Out of Memory" (OOM)?' }
  ]
};

export const MOCK_DEFAULT_QUESTIONS = [
  { id: 'q-def-1', question: 'Mengapa Anda tertarik melamar di perusahaan kami?' },
  { id: 'q-def-2', question: 'Bagaimana Anda mengatasi perbedaan pendapat teknis dalam sebuah tim?' }
];

export function getQuestionsForPosition(position: string) {
  return MOCK_TEST_QUESTIONS[position] || MOCK_DEFAULT_QUESTIONS;
}
