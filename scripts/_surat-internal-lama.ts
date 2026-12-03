/**
 * SALINAN BEKU kalimat surat internal di `src/lib/mailer.ts` SEBELUM Template pesan →
 * Surat internal (3 Desember 2026, branch `lanjutan` dari c00dd6e9). JANGAN DIUBAH:
 * `cek:surat` membandingkan penyusun baru (`surat-internal.ts`, template bawaan)
 * dengan fungsi ini byte demi byte untuk setiap kombinasi. Kalau ini diubah, pengunci
 * "tanpa template = surat lama" berhenti berarti.
 */
export function suratJadwalInternalLama(args: {
  nama: string | null;
  posisi: string | null;
  waktu: string;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  catatan: string | null;
  perubahan: boolean;
  jadwalLama: string | null;
  keKandidat: boolean;
  /** Hasil blokTautan(ke) lama, termasuk baris kosong penutup. */
  blok: string[];
}): { perihal: string; teks: string } {
  const keKandidat = args.keKandidat;
  const namaKandidat = args.nama ?? 'kandidat';
  const rincianInternal = [
    `Kandidat: ${namaKandidat}`,
    ...(args.posisi ? [`Posisi: ${args.posisi}`] : []),
    '',
    `Hari & waktu: ${args.waktu}`,
    `Durasi: ${args.menit} menit`,
    ...(args.lokasi ? [`Tempat: ${args.lokasi}`] : []),
    ...(args.pewawancara ? [`Pewawancara: ${args.pewawancara}`] : []),
  ];
  return {
    perihal: args.perubahan ? `Perubahan jadwal interview: ${namaKandidat}` : `Jadwal interview: ${namaKandidat}`,
    teks: [
      args.perubahan
        ? keKandidat
          ? 'Jadwal interview berikut berubah. Undangan dengan jadwal baru sudah dikirim ke kandidat.'
          : 'Jadwal interview berikut berubah. Tim rekrutmen mengabari kandidat secara terpisah.'
        : keKandidat
          ? 'Anda dijadwalkan mengikuti interview berikut. Undangannya sudah dikirim ke kandidat.'
          : 'Anda dijadwalkan mengikuti interview berikut. Kandidat dikabari tim rekrutmen secara terpisah.',
      ...(args.perubahan && args.jadwalLama ? [`Jadwal sebelumnya: ${args.jadwalLama}.`] : []),
      '',
      ...rincianInternal,
      '',
      ...(args.catatan ? [keKandidat ? 'Catatan yang dikirim ke kandidat:' : 'Catatan:', args.catatan, ''] : []),
      ...args.blok,
      'Jadwalnya terlampir sebagai undangan kalender. Tambahkan ke kalender Anda lewat tombol di atas pesan ini.',
      '',
      'Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.',
    ].join('\n'),
  };
}

/** blokTautan(ke) lama — tiga cabang. */
export function blokTautanLama(jenis: 'LEMBAR' | 'HRD' | 'BEBAS', tautan: string): string[] {
  if (jenis === 'LEMBAR') {
    return [
      'Lembar kandidat berisi hasil tes dan tempat Anda menilai sesudah interview:',
      '',
      tautan,
      '',
      'Link ini bisa dibuka tanpa login dan khusus untuk Anda. Penilaian yang diisi lewat link ini tercatat atas nama Anda. Mohon tidak diteruskan kepada orang lain.',
      '',
    ];
  }
  if (jenis === 'HRD') return ['Hasil tes kandidat ini bisa dibaca sebelum pertemuan di:', '', tautan, '', '(perlu login dashboard rekrutmen)', ''];
  return ['Hasil tes dan penilaian kandidat dibaca tim rekrutmen di aplikasi.', ''];
}

export function suratBatalLama(args: { nama: string | null; posisi: string | null; waktu: string; lokasi: string | null }): { perihal: string; teks: string } {
  const namaKandidat = args.nama ?? 'kandidat';
  const teks = [
    'Interview berikut DIBATALKAN — kandidat tidak melanjutkan ke tahap ini.',
    '',
    `Kandidat: ${namaKandidat}`,
    ...(args.posisi ? [`Posisi: ${args.posisi}`] : []),
    `Jadwal semula: ${args.waktu}`,
    ...(args.lokasi ? [`Tempat: ${args.lokasi}`] : []),
    '',
    'Acaranya akan terhapus dari kalender Anda lewat berkas pembatalan terlampir. Tidak ada yang perlu Anda lakukan.',
  ].join('\n');
  return { perihal: `Interview dibatalkan: ${namaKandidat}`, teks };
}

export function suratHasilLama(args: {
  nama: string | null;
  namaKandidat: string;
  posisi: string | null;
  link: string;
  batas: string;
  ikutProses?: boolean;
  bagian: string[];
  bagianBaru: string[];
  peringatan: string;
}): { perihal: string; teks: string } {
  const sapaan = args.nama?.trim() ? `Yth. ${args.nama.trim()},` : 'Yth. Bapak/Ibu,';
  const posisi = args.posisi?.trim() ? ` untuk posisi ${args.posisi.trim()}` : '';
  const batas = args.batas;
  const susulan = args.bagianBaru.length > 0 && args.bagianBaru.length < args.bagian.length;
  return {
    perihal: `Hasil Tes Kandidat: ${args.namaKandidat} — Infarm`,
    teks: [
      sapaan,
      '',
      susulan ? `Ada hasil tambahan kandidat ${args.namaKandidat}${posisi}:` : `Berikut hasil tes kandidat ${args.namaKandidat}${posisi}:`,
      '',
      ...(susulan ? args.bagianBaru : args.bagian).map((b) => `- ${b}`),
      '',
      susulan ? 'Linknya sama dengan sebelumnya, dan sekarang memuat semua hasil, termasuk yang lama:' : 'Silakan buka link berikut untuk membacanya:',
      '',
      args.link,
      '',
      'Link ini bisa dibuka langsung tanpa login.',
      '',
      args.ikutProses
        ? 'Link ini berlaku selama proses kandidat berjalan. Kalau ada hasil tahap berikutnya, kami kirimkan lagi lewat link yang sama.'
        : `Berlaku sampai ${batas} WIB. Kalau ada hasil tahap berikutnya, kami kirimkan lagi lewat link yang sama.`,
      '',
      'Cara membaca angkanya (penting):',
      '',
      args.peringatan,
      '',
      'Link ini berisi data pribadi pelamar dan khusus untuk Bapak/Ibu. Mohon tidak diteruskan kepada orang lain.',
      '',
      'Hormat kami,',
      'Tim Rekrutmen Infarm',
    ].join('\n'),
  };
}
