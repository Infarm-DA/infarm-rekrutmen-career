import { BATAS_VERSI_WA, periksaTemplateKiriman } from './template-kiriman';

/**
 * Template pesan WhatsApp yang disusun HRD (22 September 2026).
 * MURNI: tanpa database, tanpa env. Diuji `npm run cek:whatsapp`.
 *
 * ## Kenapa ada lebih dari satu template
 *
 * Permintaan HRD: lima template bergantian untuk menghindari nomor WhatsApp
 * diblokir. Pesan yang bunyinya persis sama, dikirim berulang ke banyak nomor
 * yang belum menyimpan nomor pengirim, adalah pola yang ditandai WhatsApp
 * sebagai pesan massal.
 *
 * **Tidak ada pergiliran otomatis** — keputusan HRD: template selalu dipilih
 * orangnya setiap kali, tanpa satu pun yang terpilih lebih dulu.
 *
 * ## Isinya ditulis HRD, bukan aplikasi
 *
 * Pustaka ini berangkat KOSONG, aturan yang sama dengan naskah dan form: teks
 * contoh yang terpasang akan dipakai apa adanya oleh orang yang menganggapnya
 * sudah disetujui seseorang. Yang disediakan aplikasi cuma penanda `{{…}}` yang
 * diisi otomatis dari data kandidat dan jadwalnya.
 *
 * ## Tiga hal yang jangan diubah tanpa membaca ini
 *
 * - **Penanda yang tidak dikenal DITOLAK saat disimpan**, bukan dibiarkan. Salah
 *   ketik `{{tangal}}` akan terkirim ke kandidat sebagai tulisan `{{tangal}}`
 *   apa adanya, dan yang menemukannya kandidat.
 * - **`{{tanggal}}` dan `{{jam}}` WAJIB** pada undangan interview. Undangan tanpa
 *   waktu tidak mengundang siapa pun, dan tidak ada error yang muncul saat itu
 *   terjadi — kandidatnya cuma tidak datang.
 * - **Nilai yang kosong diganti kosong**, tidak dikarang. Layar pratinjau
 *   menyebutkan penanda mana yang kosong supaya HRD menyunting kalimatnya
 *   sebelum menekan kirim.
 */

/** Jenis pesan. Sekarang satu; bentuknya disiapkan supaya bisa ditambah. */
export const JENIS_TEMPLATE_WA = ['UNDANGAN_INTERVIEW'] as const;
export type JenisTemplateWa = (typeof JENIS_TEMPLATE_WA)[number];

export const LABEL_JENIS_TEMPLATE: Record<JenisTemplateWa, string> = {
  UNDANGAN_INTERVIEW: 'Undangan interview',
};

/** Penanda yang boleh dipakai, beserta keterangannya untuk layar HRD. */
export const PENANDA_TEMPLATE = [
  { kunci: 'nama', keterangan: 'Nama kandidat' },
  { kunci: 'posisi', keterangan: 'Posisi yang dilamar' },
  { kunci: 'tanggal', keterangan: 'Hari & tanggal interview, mis. Senin, 28 September 2026' },
  { kunci: 'jam', keterangan: 'Jam mulai, mis. 08.00 WIB – selesai' },
  { kunci: 'lokasi', keterangan: 'Tempat atau link rapat daring' },
  { kunci: 'link_formulir', keterangan: 'Link formulir data diri kandidat — wajib' },
  { kunci: 'batas_formulir', keterangan: 'Batas mengisi formulir, mis. 12 November 2026' },
] as const;
export type KunciPenanda = (typeof PENANDA_TEMPLATE)[number]['kunci'];

export const BATAS_JUDUL_TEMPLATE = 100;
export const BATAS_ISI_TEMPLATE = 4000;
/**
 * Sama dengan batas versi WhatsApp pesan lain (`BATAS_VERSI_WA`, 5) sejak
 * 27 Oktober 2026 — dulu 10. Variasi yang sudah lebih dari lima tetap
 * tersimpan; yang baru saja tidak bisa ditambah sampai jumlahnya di bawah lima.
 */
export const BATAS_JUMLAH_TEMPLATE = BATAS_VERSI_WA;

const POLA_PENANDA = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** Kunci penanda yang dipakai sebuah teks, sesuai urutan kemunculannya. */
export function penandaDipakai(isi: string): string[] {
  return [...isi.matchAll(POLA_PENANDA)].map((m) => m[1]);
}

/**
 * Masalah pada template, dalam bahasa yang dibaca HRD. Kosong = boleh disimpan.
 *
 * Isinya diperiksa `periksaTemplateKiriman()` — pemeriksa yang SAMA dengan
 * ketiga jenis pesan lain (keputusan HRD 22 Oktober 2026, K4): penanda asing,
 * kurung kurawal, `{{tanggal}}` + `{{jam}}` wajib, dan **nama asli tes
 * ditolak**. Yang tetap di sini cuma yang khas pustaka ini — jenis, judul,
 * dan batas panjangnya. `namaTesTambahan` = `TestDefinition.name` dari
 * database (`namaTesDb()`), dikirim pemanggil; pemeriksa murni tidak bisa
 * membacanya sendiri.
 */
export function periksaTemplate(
  t: { jenis: string; judul: string; isi: string },
  /** `untukKirim` (T031): "[isi …]" ditolak saat mengirim, bukan saat menyimpan. */
  konteks: { namaTesTambahan?: readonly string[]; untukKirim?: boolean } = {},
): string[] {
  const masalah: string[] = [];
  if (!(JENIS_TEMPLATE_WA as readonly string[]).includes(t.jenis)) {
    masalah.push('Jenis template tidak dikenal.');
  }
  const judul = t.judul.trim();
  const isi = t.isi.trim();
  if (!judul) masalah.push('Judul template wajib diisi.');
  if (judul.length > BATAS_JUDUL_TEMPLATE) {
    masalah.push(`Judul paling panjang ${BATAS_JUDUL_TEMPLATE} huruf.`);
  }
  if (!isi) {
    masalah.push('Isi pesan wajib diisi.');
    return masalah;
  }
  if (isi.length > BATAS_ISI_TEMPLATE) masalah.push(`Isi pesan paling panjang ${BATAS_ISI_TEMPLATE} huruf.`);

  masalah.push(
    ...periksaTemplateKiriman(
      { jenis: 'UNDANGAN_INTERVIEW', saluran: 'WHATSAPP', perihal: null, isi },
      { namaTesTambahan: konteks.namaTesTambahan, untukKirim: konteks.untukKirim },
    ).tolak,
  );
  return masalah;
}

export type DataTemplate = Partial<Record<KunciPenanda, string | null>>;

/**
 * Mengisi penanda. Yang kosong diganti kosong, dan dilaporkan di `kosong`
 * supaya layar bisa memperingatkannya.
 */
export function isiTemplate(isi: string, data: DataTemplate): { teks: string; kosong: string[] } {
  const kosong = new Set<string>();
  // Template lama yang menulis "{{jam}} WIB" tidak membuat "WIB" ganda — nilai
  // {{jam}} sudah memuatnya sejak 9 Desember 2026.
  const teks = isi.replace(/{{jam}}[ 	]*WIB/g, '{{jam}}').replace(POLA_PENANDA, (_, kunci: string) => {
    const nilai = data[kunci as KunciPenanda];
    if (nilai == null || nilai.trim() === '') {
      kosong.add(kunci);
      return '';
    }
    return nilai;
  });
  return { teks, kosong: [...kosong] };
}

/** "Senin, 28 September 2026" — selalu WIB, apa pun zona mesinnya. */
export function tanggalWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

/**
 * "08.00 - Selesai" (23 September 2026, permintaan HRD).
 *
 * Kandidat menerima JAM MULAI saja, tanpa jam berakhir maupun perkiraan
 * lamanya: wawancara yang selesai lebih lambat dari perkiraan membuat kandidat
 * mengira jadwalnya meleset, dan yang menyebut jam berakhir sama saja dengan
 * menjanjikannya. Perkiraan lamanya tetap ada untuk pewawancara — di surat
 * internal dan di undangan kalendernya.
 *
 * Selalu 24 jam ("13.00", bukan "01.00 PM") dan selalu WIB, apa pun zona mesin
 * yang menjalankannya.
 */
export function jamWib(d: Date): string {
  const j = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(d);
  // "WIB" ikut sejak review HRD 9 Desember 2026: kandidat di luar Jawa membaca
  // jam tanpa zona sebagai jam setempat.
  return `${j.replace(':', '.')} WIB – selesai`;
}

/**
 * Data penanda untuk undangan interview, dari jadwal yang tersimpan.
 *
 * **Pewawancara sengaja TIDAK ada di sini** (23 September 2026, keputusan HRD):
 * kandidat tidak perlu tahu siapa yang mewawancarainya — nama itu bisa berganti
 * sampai hari H, dan yang terlanjur disebut jadi janji yang harus ditepati.
 * Begitu pula perkiraan lamanya; lihat `jamWib()`.
 */
export function dataUndanganInterview(j: {
  nama: string | null;
  posisi: string | null;
  mulai: Date;
  lokasi: string | null;
  /**
   * Tautan formulir data diri + batasnya (Lembar Kandidat, Oktober 2026) —
   * hanya versi WhatsApp yang memakainya. Tidak disebut = kosong, dan
   * pratinjau menyebutnya kosong.
   */
  formulir?: { link: string; sampai: Date | null } | null;
}): DataTemplate {
  return {
    nama: j.nama,
    posisi: j.posisi,
    tanggal: tanggalWib(j.mulai),
    jam: jamWib(j.mulai),
    lokasi: j.lokasi,
    link_formulir: j.formulir?.link ?? null,
    batas_formulir: j.formulir?.sampai
      ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(j.formulir.sampai)
      : null,
  };
}
