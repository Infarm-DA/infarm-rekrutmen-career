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
  { kunci: 'jam', keterangan: 'Jam mulai, mis. 08.00 - Selesai' },
  { kunci: 'lokasi', keterangan: 'Tempat atau tautan rapat daring' },
] as const;
export type KunciPenanda = (typeof PENANDA_TEMPLATE)[number]['kunci'];

const WAJIB: Record<JenisTemplateWa, KunciPenanda[]> = {
  UNDANGAN_INTERVIEW: ['tanggal', 'jam'],
};

export const BATAS_JUDUL_TEMPLATE = 100;
export const BATAS_ISI_TEMPLATE = 4000;
/** Jaring pengaman terhadap salah tekan, bukan aturan HRD (yang diminta lima). */
export const BATAS_JUMLAH_TEMPLATE = 10;

const POLA_PENANDA = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** Kunci penanda yang dipakai sebuah teks, sesuai urutan kemunculannya. */
export function penandaDipakai(isi: string): string[] {
  return [...isi.matchAll(POLA_PENANDA)].map((m) => m[1]);
}

/** Masalah pada template, dalam bahasa yang dibaca HRD. Kosong = boleh disimpan. */
export function periksaTemplate(t: { jenis: string; judul: string; isi: string }): string[] {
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
  if (!isi) masalah.push('Isi pesan wajib diisi.');
  if (isi.length > BATAS_ISI_TEMPLATE) masalah.push(`Isi pesan paling panjang ${BATAS_ISI_TEMPLATE} huruf.`);

  const dikenal = new Set<string>(PENANDA_TEMPLATE.map((p) => p.kunci));
  const asing = [...new Set(penandaDipakai(isi).filter((k) => !dikenal.has(k)))];
  if (asing.length > 0) {
    masalah.push(
      `Penanda tidak dikenal: ${asing.map((k) => `{{${k}}}`).join(', ')}. ` +
        `Yang bisa dipakai: ${PENANDA_TEMPLATE.map((p) => `{{${p.kunci}}}`).join(', ')}.`,
    );
  }
  // Kurung kurawal yang tidak berpasangan tertinggal apa adanya di pesan.
  const sisa = isi.replace(POLA_PENANDA, '');
  if (sisa.includes('{{') || sisa.includes('}}')) {
    masalah.push('Ada tanda {{ atau }} yang tidak berpasangan.');
  }

  const jenis = t.jenis as JenisTemplateWa;
  const dipakai = new Set(penandaDipakai(isi));
  const kurang = (WAJIB[jenis] ?? []).filter((k) => !dipakai.has(k));
  if (kurang.length > 0) {
    masalah.push(`Wajib memuat ${kurang.map((k) => `{{${k}}}`).join(' dan ')} — tanpa itu kandidat tidak tahu kapan harus datang.`);
  }
  return masalah;
}

export type DataTemplate = Partial<Record<KunciPenanda, string | null>>;

/**
 * Mengisi penanda. Yang kosong diganti kosong, dan dilaporkan di `kosong`
 * supaya layar bisa memperingatkannya.
 */
export function isiTemplate(isi: string, data: DataTemplate): { teks: string; kosong: string[] } {
  const kosong = new Set<string>();
  const teks = isi.replace(POLA_PENANDA, (_, kunci: string) => {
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
  return `${j.replace(':', '.')} - Selesai`;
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
}): DataTemplate {
  return {
    nama: j.nama,
    posisi: j.posisi,
    tanggal: tanggalWib(j.mulai),
    jam: jamWib(j.mulai),
    lokasi: j.lokasi,
  };
}
