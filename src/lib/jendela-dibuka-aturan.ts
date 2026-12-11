/**
 * Peringatan dua HRD (H7c, 21 Oktober 2026) — bagian MURNI, tanpa database.
 *
 * Saat HRD membuka pop-up tindakan pada seorang kandidat, aplikasi mencatat
 * "dibuka oleh X sejak jam Y". HRD lain yang membuka kandidat yang sama dalam
 * `BATAS_JENDELA_MENIT` terakhir melihat peringatan amber. TIDAK mengunci apa
 * pun: penjaga 409 yang sudah ada (`diubahPada`, sidik link, `periksaButir`)
 * tetap yang menjaga. Yang dicegah di sini cuma dua orang mengerjakan hal yang
 * sama tanpa saling tahu — mis. dua pesan WhatsApp ke kandidat yang sama.
 *
 * Tanpa koneksi waktu-nyata: dibaca sekali saat pop-up dibuka. HRD yang
 * membuka belakangan melihat yang lebih dulu; yang lebih dulu tidak diberi
 * tahu. Itu disengaja — yang belakangan yang sedang akan bertindak.
 *
 * Diuji `npm run cek:sesi`.
 */

/** Pop-up yang dicatat, beserta sebutannya di peringatan. Kunci tetap. */
export const JENDELA_DIBUKA = {
  KIRIM: 'jendela kirim',
  /** Pop-up "Catat keputusan" WA dibuang 30 Oktober 2026 (9g) — kuncinya tetap untuk catatan lama. */
  CATAT_KEPUTUSAN: 'Catat keputusan',
  // Nama JENDELA, bukan tombol — tujuannya berbeda per kandidat (13 November 2026).
  PINDAH: 'jendela Pindahkan',
  TINJAU_HASIL: 'Tinjau hasil',
  TINJAU_JAWABAN: 'Tinjau jawaban',
  TIDAK_LOLOS: 'Tidak lolos',
  SESUAIKAN_TES: 'Ubah tes',
  // Review HRD 10 Desember 2026: dua HRD bisa mencadangkan dan memutuskan kandidat yang sama.
  CADANGAN: 'Cadangkan',
} as const;

export type JendelaDibuka = keyof typeof JENDELA_DIBUKA;

/**
 * 10 menit (keputusan HRD 21 Oktober 2026): cukup untuk membaca hasil atau
 * menyusun pesan. Catatannya dihapus saat pop-up ditutup, jadi batas ini
 * hanya berlaku untuk yang tab-nya ditinggal terbuka atau tertutup paksa.
 */
export const BATAS_JENDELA_MENIT = 10;

/** Catatan yang lebih tua dari ini dihapus saat pencatatan berikutnya. */
export const SAPU_JENDELA_JAM = 24;

/** Paling banyak sekian kandidat per pencatatan — batas kirim massal. */
export const MAKS_JENDELA_SEKALI = 150;

export type CatatanJendela = {
  applicationId: string;
  userId: string;
  nama: string;
  jendela: string;
  dibukaPada: Date;
};

/**
 * Catatan AKUN LAIN yang masih berlaku (≤ batas menit; yang "di masa depan"
 * lebih dari semenit juga dibuang — jam yang meleset tidak boleh membuat
 * catatan hidup selamanya). Yang terbaru dulu.
 */
export function masihDibukaLain(
  catatan: readonly CatatanJendela[],
  saya: string,
  sekarang: Date,
): CatatanJendela[] {
  const batasBawah = sekarang.getTime() - BATAS_JENDELA_MENIT * 60_000;
  const batasAtas = sekarang.getTime() + 60_000;
  return catatan
    .filter((c) => c.userId !== saya)
    .filter((c) => c.dibukaPada.getTime() >= batasBawah && c.dibukaPada.getTime() <= batasAtas)
    .sort((a, b) => b.dibukaPada.getTime() - a.dibukaPada.getTime());
}

function jamWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

function sebutanJendela(kunci: string): string {
  return (JENDELA_DIBUKA as Record<string, string>)[kunci] ?? 'pop-up tindakan';
}

/**
 * Kalimat peringatannya. `namaKandidat` = id lamaran → nama, untuk pop-up
 * yang memuat banyak kandidat. Null kalau tidak ada yang perlu disebut.
 */
export function kalimatDuaHrd(
  lain: readonly CatatanJendela[],
  namaKandidat: ReadonlyMap<string, string> = new Map(),
): string | null {
  if (lain.length === 0) return null;
  const kandidat = [...new Set(lain.map((c) => c.applicationId))];
  if (kandidat.length === 1 && namaKandidat.size <= 1) {
    const orang = lain.map((c) => `${c.nama} sejak ${jamWib(c.dibukaPada)} WIB (${sebutanJendela(c.jendela)})`);
    return `Kandidat ini sedang dibuka ${orang.join(' dan ')}. Pastikan tidak mengerjakan hal yang sama dua kali.`;
  }
  const perKandidat = kandidat.map((id) => {
    const c = lain.find((x) => x.applicationId === id)!;
    return `${namaKandidat.get(id) ?? 'seorang kandidat'} (${c.nama}, ${jamWib(c.dibukaPada)})`;
  });
  const tampil =
    perKandidat.slice(0, 5).join(', ') + (perKandidat.length > 5 ? `, dan ${perKandidat.length - 5} lainnya` : '');
  return `${kandidat.length} kandidat di sini sedang dibuka HRD lain: ${tampil}. Pastikan tidak mengerjakan hal yang sama dua kali.`;
}
