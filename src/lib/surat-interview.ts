import { tulisWaktuWib } from './kalender';

/**
 * SATU penyusun email undangan interview untuk KANDIDAT (26 Oktober 2026).
 *
 * Dua tampilan berbeda pada 24 Oktober 2026 datang dari pengirim yang SAMA:
 * logo hanya dipasang kalau suratnya dikirim dari alamat https (laptop tidak),
 * dan tabel rincian hanya terbentuk kalau bloknya dua baris atau lebih — surat
 * tanpa Tempat tinggal satu baris lalu jatuh jadi paragraf. Penyusun ini
 * menetapkan bentuknya sendiri, dan `suratHtml()` menggambar blok rinciannya
 * sebagai tabel walau tinggal satu baris (`LABEL_RINCIAN_TETAP` — hanya
 * "Hari & waktu", baris yang selalu ada; "Catatan: …" sendirian di surat lain
 * tetap kalimat biasa).
 *
 * Susunannya:
 *
 *   1. pembuka      — template email interview (Template pesan), penanda terisi
 *   2. rincian      — Hari & waktu · Tempat · Catatan, sebagai tabel
 *   3. formulir     — tombol "Buka formulir" + batas pengisian, kalau ikut
 *   4. penutup      — kalimat jadwal ulang + salam
 *
 * Sejak 27 Oktober 2026 template boleh memuat `{{rincian}}`: rincian +
 * formulir (2–3) disisipkan DI SITU, dan seluruh sisanya — termasuk penutup —
 * ditulis HRD di template, jadi bisa disunting. Template tanpa penanda itu
 * (yang tersimpan sebelumnya) disusun seperti dulu: pembuka, lalu 2–4 di
 * bawahnya dengan penutup bawaan `PENUTUP_INTERVIEW`.
 *
 * Tempat yang kosong DIBUANG barisnya (keputusan HRD), bukan ditulis "—".
 * Catatan jadwal dirapatkan ke satu baris: sel tabel membaca satu baris
 * `Label: isi`, dan catatan yang patah di tengah tabel jatuh jadi paragraf lepas.
 *
 * MURNI — dipakai mailer, pratinjau Template pesan, dan `cek:surat`.
 */
export const LABEL_RINCIAN_TETAP = ['Hari & waktu'] as const;

/** Kalimat penolakan saat email kandidat diminta tapi templatenya belum ada. */
export const PESAN_TEMPLATE_EMAIL_BELUM =
  'Template email interview belum dibuat. Simpan dulu di Template pesan → Undangan interview → Email, atau kabari kandidat lewat WhatsApp.';

/** Penanda tempat rincian jadwal di template email (27 Oktober 2026). */
const POLA_RINCIAN = /\{\{\s*rincian\s*\}\}/;

/**
 * Template email interview yang tersimpan SEBELUM `{{rincian}}` ada, dirapikan
 * jadi susunan baru: penanda + penutup bawaan ditulis di ekornya. Hasilnya
 * persis surat yang selama ini terkirim (`cek:surat` menguncinya), tapi
 * sekarang terlihat di kotak tulis — jadi pratinjau = yang diketik, tanpa
 * bagian yang ditempel diam-diam. Template yang sudah memuat penanda tidak
 * disentuh.
 */
export function rapikanTemplateInterviewLama(isi: string): string {
  if (POLA_RINCIAN.test(isi) || !isi.trim()) return isi;
  return `${isi.trimEnd()}\n\n{{rincian}}\n\n${PENUTUP_INTERVIEW.join('\n')}`;
}

/** Penutup untuk template TANPA `{{rincian}}` (yang tersimpan sebelum 27 Oktober 2026). */
export const PENUTUP_INTERVIEW = [
  'Mohon balas email ini apabila waktu tersebut berhalangan, agar dapat kami jadwalkan ulang.',
  '',
  'Hormat kami,',
  'Tim Rekrutmen Infarm',
];

export function suratUndanganInterview(a: {
  pembuka: { perihal: string; isi: string };
  mulai: Date;
  lokasi: string | null;
  catatan: string | null;
  tautanForm: string | null;
  formSampai: Date | null;
  perubahan: boolean;
  /** T034: jadwal sebelum diubah — disebut di surat perubahan, bentuk tanggal surat ini. */
  jadwalLama?: Date | null;
  /**
   * Pratinjau Template pesan: TANPA `{{rincian}}` tidak ada yang ditempel —
   * pratinjau menampilkan persis yang diketik. Pengiriman tetap menempel
   * rincian + penutup untuk template lama (sama dengan
   * `rapikanTemplateInterviewLama()`), supaya surat tidak pernah tanpa jadwal.
   */
  hanyaYangDitulis?: boolean;
}): { perihal: string; teks: string } {
  const lokasi = a.lokasi?.trim() ?? '';
  const catatan = (a.catatan ?? '').replace(/\s+/g, ' ').trim();
  const rincian = [
    `Hari & waktu: ${tulisWaktuWib(a.mulai)} - Selesai`,
    ...(lokasi ? [`Tempat: ${lokasi}`] : []),
    ...(catatan ? [`Catatan: ${catatan}`] : []),
  ];
  const form = a.tautanForm
    ? [
        'Mohon Bapak/Ibu melengkapi Formulir Data Diri Kandidat di link berikut:',
        '',
        a.tautanForm,
        '',
        // Batasnya "sebelum interview berlangsung", bukan tanggal kedaluwarsa link
        // (keputusan HRD 26 November 2026) — pola tenggat undangan psikotes: kalimat
        // boleh lebih PENDEK dari masa berlaku link (14 hari), tidak pernah lebih
        // panjang. `formSampai` tetap diterima tapi tidak ditulis lagi.
        'Mohon diisi sebelum interview berlangsung.',
        'Link tersebut hanya berlaku untuk Bapak/Ibu, mohon tidak diteruskan kepada orang lain.',
        '',
      ]
    : [];
  const awalan = a.perubahan
    ? [
        'Jadwal interview Bapak/Ibu di Infarm berubah. Berikut jadwal yang baru.',
        ...(a.jadwalLama ? [`Jadwal sebelumnya: ${tulisWaktuWib(a.jadwalLama)}.`] : []),
        '',
      ]
    : [];
  const isi = a.pembuka.isi.trim();
  const teks = POLA_RINCIAN.test(isi)
    ? [
        ...awalan,
        // Blok rincian berdiri sebagai paragraf sendiri (tabel), formulir di
        // bawahnya; baris kosong ekor dirapikan supaya jaraknya ke kalimat
        // berikutnya di template tetap satu baris.
        isi.replace(POLA_RINCIAN, () => [...rincian, '', ...form].join('\n').replace(/\n+$/, '')),
      ].join('\n')
    : a.hanyaYangDitulis
      ? [...awalan, isi].join('\n')
      : [...awalan, isi, '', ...rincian, '', ...form, ...PENUTUP_INTERVIEW].join('\n');
  return { perihal: a.perubahan ? `Perubahan Jadwal — ${a.pembuka.perihal}` : a.pembuka.perihal, teks };
}
