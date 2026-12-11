/**
 * Template kiriman per jenis × saluran × lowongan (20 Oktober 2026).
 *
 * Keputusan HRD, `docs/keputusan-alur-ui-2026-10.md` bagian 6. Tiga jenis
 * kiriman — prescreening, link psikotes, penolakan — masing-masing punya satu
 * template bawaan per lowongan, untuk email dan untuk WhatsApp. Lowongan yang
 * belum punya template sendiri memakai **template umum**; selama HRD belum
 * menyimpan template umum di halaman Template pesan, template umum adalah
 * naskah yang sudah ada di kode (`naskahBawaan()`), bukan teks karangan baru.
 *
 * Sejak Tahap H3 (24 Oktober 2026) undangan psikotes dan penolakan HANYA punya
 * template umum (satu per saluran) — baris per lowongan untuk keduanya tidak
 * dibaca lagi. Prescreening WhatsApp sebaliknya: per lowongan saja, tanpa
 * template umum. Prescreening lewat aplikasi tetap per lowongan + umum.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:undangan` dan
 * `npm run cek:whatsapp`. Penyimpanannya di `kiriman.ts`.
 *
 * Empat hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Pemeriksanya SATU, dan bertingkat** (Tahap H3, 24 Oktober 2026):
 *    `periksaTemplateKiriman()` mengembalikan `tolak` (tidak boleh disimpan
 *    maupun dikirim) dan `peringatan` (boleh, tapi dikatakan). Dipakai halaman
 *    Template pesan, jendela kirim, jendela Tidak lolos, dan server di kedua
 *    jalur. Kalimat "mohon tidak diteruskan" dan "24 jam" pada undangan
 *    psikotes DULU terkunci keras; sejak H3 keduanya PERINGATAN — dengan sadar,
 *    keputusan 9a. Yang tetap DITOLAK: `{{link}}` hilang, nama asli tes, dan
 *    tenggat yang bisa terbaca LEBIH PANJANG (lihat butir berikut).
 *  - **`{{tenggat}}` dan lama berlaku dalam hari/minggu/bulan DITOLAK di
 *    template psikotes.** Tenggat sesungguhnya (`validForDays`) dipilih HRD
 *    1–90 hari, dan arah selisih yang aman hanya satu: naskah boleh menyebut
 *    tenggat lebih PENDEK, tidak pernah lebih panjang. "48 jam" cuma
 *    diperingatkan; "7 hari" ditolak (dikonfirmasi HRD 24 Oktober 2026).
 *  - **Naskah bawaan psikotes = `naskahTesWa()`**, bukan salinannya. Seluruh
 *    pengunci `cek:whatsapp` ikut menjaganya.
 *  - **Yang disimpan per kandidat adalah teks dengan `{{link}}` BELUM diganti.**
 *    Lihat `KirimanKandidat` di skema.
 */

import { KALIMAT_ATURAN_WAKTU, naskahScreeningWa, naskahTesWa } from './whatsapp';
import { PENANDA_LINK } from './naskah-undangan';
import { namaTesDisebut } from './nama-tes';
import { sebabSuratGagal } from './sebab-surat';

/**
 * `PRESCREENING` = prescreening lewat APLIKASI (tautan `/s/`).
 * `PRESCREENING_WA` = prescreening lewat WHATSAPP (20 Oktober 2026, siang):
 * teks bebas tulisan HRD, tanpa tautan; soalnya boleh ditulis langsung di
 * template ATAU disisipkan dari pustaka lewat `{{pertanyaan}}`.
 */
/**
 * `UNDANGAN_INTERVIEW` = undangan interview lewat EMAIL (26 Oktober 2026) —
 * template umum, saluran EMAIL saja. Versi WhatsApp-nya tetap di
 * `wa_templates` (beberapa variasi, satu default).
 */
/**
 * `UJIAN` = tautan TES TEKNIS (ujian tulis) dari tab Tes teknis (27 Oktober
 * 2026) — template umum email + versi WhatsApp, wajib `{{link}}`. Sebelumnya
 * bunyinya selalu naskah prescreening dari kode.
 */
export type JenisKiriman =
  | 'PRESCREENING'
  | 'PSIKOTES'
  | 'PENOLAKAN'
  | 'PRESCREENING_WA'
  | 'UNDANGAN_INTERVIEW'
  | 'UJIAN';
export type SaluranKiriman = 'EMAIL' | 'WHATSAPP';


export const LABEL_JENIS_KIRIMAN: Record<JenisKiriman, string> = {
  PRESCREENING: 'Prescreening',
  // Template GABUNGAN psikotes + tes teknis (9i butir 9, Tahap 8) — kunci tetap PSIKOTES.
  PSIKOTES: 'Undangan psikotes & tes teknis',
  PENOLAKAN: 'Penolakan',
  PRESCREENING_WA: 'Prescreening WhatsApp',
  UNDANGAN_INTERVIEW: 'Undangan interview',
  UJIAN: 'Tes teknis',
};

/** Penanda yang boleh dipakai. Diisi per kandidat saat dikirim. */
export const PENANDA_KIRIMAN = [
  { kunci: 'nama', keterangan: 'Nama kandidat' },
  { kunci: 'posisi', keterangan: 'Posisi yang dilamar' },
  { kunci: 'link', keterangan: 'Link untuk kandidat — wajib pada prescreening & psikotes' },
  { kunci: 'tenggat', keterangan: 'Batas link berlaku (tidak dipakai di undangan psikotes)' },
  {
    kunci: 'pertanyaan',
    keterangan: 'Soal dari pustaka prescreening lowongan, bernomor — opsional, hanya prescreening WhatsApp',
  },
  {
    kunci: 'sow',
    keterangan: 'Link SoW Google Docs dari Rincian lowongan — opsional, hanya prescreening WhatsApp',
  },
  // Undangan interview (26 Oktober 2026) — kunci & bunyi yang sama dengan
  // `PENANDA_TEMPLATE` di `template-wa.ts`, jadi email & WA satu bunyi.
  { kunci: 'tanggal', keterangan: 'Hari & tanggal interview, mis. Senin, 28 September 2026' },
  { kunci: 'jam', keterangan: 'Jam mulai, mis. 08.00 WIB – selesai' },
  { kunci: 'lokasi', keterangan: 'Tempat atau link rapat daring' },
  // Email undangan interview saja (27 Oktober 2026): tempat rincian jadwal +
  // tautan formulir disisipkan, supaya penutup surat ikut bisa disunting.
  {
    kunci: 'rincian',
    keterangan: 'Rincian jadwal (hari & waktu, tempat, catatan) dan link formulir — disusun otomatis dari jadwal kandidat',
  },
  // WhatsApp undangan interview saja (Lembar Kandidat, Oktober 2026): formulir
  // data diri SELALU ikut undangan interview, dan versi WhatsApp menulis
  // kalimatnya sendiri — tidak ada yang ditempel diam-diam (aturan {{rincian}}).
  { kunci: 'link_formulir', keterangan: 'Link formulir data diri kandidat — wajib di WhatsApp undangan interview' },
  // Template gabungan (9i butir 9, Tahap 8): isi link menurut lowongan kandidatnya.
  {
    kunci: 'isi_tes',
    keterangan: 'Isi link menurut lowongan: "tes psikotes", "tes teknis", atau "tes psikotes dan tes teknis" — hanya undangan psikotes & tes teknis',
  },
  // Keputusan atas laporan Tahap 8 (31 Oktober 2026): kalimat batas waktu psikotes,
  // kosong untuk tes teknis saja.
  {
    kunci: 'aturan_waktu',
    keterangan: 'Kalimat batas waktu psikotes — kosong (barisnya hilang) untuk lowongan tes teknis saja; hanya undangan psikotes & tes teknis',
  },
  { kunci: 'batas_formulir', keterangan: 'Batas mengisi formulir, mis. 12 November 2026 — opsional' },
] as const;
export type KunciPenandaKiriman = (typeof PENANDA_KIRIMAN)[number]['kunci'];

/**
 * Penanda yang DIKENAL satu jenis kiriman — dipakai layar & pemeriksa.
 * Larangan yang lebih tajam (`{{link}}` di penolakan, `{{tenggat}}` di
 * psikotes) tetap di `periksaTemplateKiriman()` dengan kalimatnya sendiri.
 */
export function penandaUntuk(jenis: JenisKiriman, saluran?: SaluranKiriman): KunciPenandaKiriman[] {
  // {{sow}} hanya di sini (20 Oktober 2026): tautan SoW lowongan cuma dipakai
  // prescreening WhatsApp. Mode aplikasi membawa SoW-nya di dalam tautan /s/.
  if (jenis === 'PRESCREENING_WA') return ['nama', 'posisi', 'pertanyaan', 'sow'];
  // {{rincian}} hanya EMAIL undangan interview (27 Oktober 2026) — versi
  // WhatsApp menulis tanggal & jamnya sendiri lewat penanda.
  if (jenis === 'UNDANGAN_INTERVIEW') {
    return saluran === 'EMAIL'
      ? [...PENANDA_UNDANGAN_INTERVIEW, 'rincian']
      : [...PENANDA_UNDANGAN_INTERVIEW, 'link_formulir', 'batas_formulir'];
  }
  // Template gabungan (Tahap 8): {{isi_tes}} hanya di undangan psikotes & tes teknis.
  if (jenis === 'PSIKOTES') return ['nama', 'posisi', 'link', 'tenggat', 'isi_tes', 'aturan_waktu'];
  return ['nama', 'posisi', 'link', 'tenggat'];
}

/**
 * Isi `{{isi_tes}}` menurut lowongan / sesi kandidat (9i butir 4 & 9): satu
 * template gabungan menyesuaikan isinya — psikotes saja, tes teknis saja, atau
 * keduanya. Murni; yang membaca lowongan/sesi `isi-tes-db.ts`.
 */
export function isiTesUntuk(d: { psikotes: boolean; tesTeknis: boolean }): string {
  if (d.psikotes && d.tesTeknis) return 'tes psikotes dan tes teknis';
  if (d.tesTeknis) return 'tes teknis';
  return 'tes psikotes';
}

/** Isi `{{aturan_waktu}}`: kalimat batas waktu kalau link memuat psikotes, kosong kalau tidak. */
export function aturanWaktuUntuk(d: { psikotes: boolean }): string {
  return d.psikotes ? KALIMAT_ATURAN_WAKTU : '';
}

/** Kedua penanda yang mengikuti isi link — selalu dibawa BERSAMA supaya tidak berselisih. */
export type PenandaTes = { isi_tes: string; aturan_waktu: string };
export function penandaTes(d: { psikotes: boolean; tesTeknis: boolean }): PenandaTes {
  return { isi_tes: isiTesUntuk(d), aturan_waktu: aturanWaktuUntuk(d) };
}

/** Tiga kombinasi lowongan untuk pratinjau template gabungan, urut seperti 9i. */
export const KOMBINASI_ISI_TES = [
  { kunci: 'KEDUANYA', label: 'Psikotes + tes teknis', penanda: penandaTes({ psikotes: true, tesTeknis: true }) },
  { kunci: 'PSIKOTES', label: 'Psikotes saja', penanda: penandaTes({ psikotes: true, tesTeknis: false }) },
  { kunci: 'TES_TEKNIS', label: 'Tes teknis saja', penanda: penandaTes({ psikotes: false, tesTeknis: true }) },
] as const;

/** Template prescreening WhatsApp memakai soal dari pustaka atau tidak. */
export function memakaiPertanyaan(isi: string): boolean {
  return penandaKiriman(isi).includes('pertanyaan');
}

/**
 * Template memakai `{{sow}}` atau tidak. Dipakai jendela kirim untuk
 * MEMPERINGATKAN (bukan menahan) kalau lowongan kandidatnya belum punya
 * tautan SoW — pesannya tetap boleh berangkat, bagian itu cuma kosong.
 */
export function memakaiSow(isi: string): boolean {
  return penandaKiriman(isi).includes('sow');
}

/**
 * Kalimat yang DISARANKAN ada di undangan psikotes. Sampai Tahap H3 keduanya
 * terkunci (ditolak kalau dibuang); sekarang yang membuangnya cuma
 * diperingatkan — lihat kepala berkas. Dibandingkan tanpa peduli besar-kecil
 * huruf.
 *
 * Bunyi baru sejak 12 November 2026 ("Link … ke depan", keputusan HRD).
 * Bunyi LAMA ("Tautan … kedepan") tetap dikenali lewat
 * `KALIMAT_DISARANKAN_LAMA`: template yang sudah disimpan HRD memakainya, dan
 * tidak boleh kehilangan tandanya hanya karena naskah bawaannya berganti.
 */
export const KALIMAT_DISARANKAN_PSIKOTES = [
  'Link berlaku sampai 24 jam ke depan',
  'mohon tidak diteruskan kepada orang lain',
] as const;
export const KALIMAT_DISARANKAN_LAMA = ['Tautan berlaku sampai 24 jam kedepan'] as const;

/**
 * Lama berlaku yang bisa terbaca LEBIH PANJANG dari tenggat sesungguhnya.
 * Ditolak di undangan psikotes; "N jam" sengaja tidak termasuk (cuma
 * diperingatkan kalau bukan 24).
 */
const LAMA_PANJANG = /(?<![\p{L}\p{N}])\d+\s*(hari|minggu|pekan|bulan)(?![\p{L}\p{N}])/iu;
const LAMA_JAM = /(?<![\p{L}\p{N}])(\d+)\s*jam(?![\p{L}\p{N}])/giu;

/**
 * Email paling banyak sekali jalan (20 Oktober 2026, sementara — antrean per
 * jam menyusul di Tahap 5). Batas kirim hosting 200 per jam, GABUNGAN seluruh
 * sistem Infarm di hosting yang sama (lihat "Jebakan" di CLAUDE.md); 150
 * menyisakan seperempatnya untuk surat lain di jam yang sama.
 *
 * Dipakai dua kali dengan arti yang sedikit berbeda, dan keduanya disengaja:
 * layar menolak memilih lebih dari 150 penerima SEKALIGUS, server menolak
 * kalau dalam 60 menit terakhir aplikasi sudah mengirim 150 email kiriman.
 * Yang kedua yang benar-benar menjaga — pengiriman berangkat satu permintaan
 * per kandidat, jadi server tidak pernah melihat "sekaligus".
 */
export const BATAS_EMAIL_SEKALI = 150;

/**
 * Jatah email habis (keputusan pemilik 6 November 2026): surat TIDAK dicoba,
 * tercatat di "Surat belum terkirim" dengan sebab ini, dan HRD membaca
 * kalimatnya. Satu bunyi untuk semua jalur; `cek:undangan` menguncinya.
 */
export const SEBAB_JATAH = 'JATAH';

export function pesanJatahHabis(sebutan: string, pukul: string): string {
  return `Surat ke ${sebutan} belum terkirim: jatah email ${BATAS_EMAIL_SEKALI}/jam habis, coba lagi setelah pukul ${pukul}.`;
}

/**
 * Kapan jatah longgar lagi: baris ke-(n − batas + 1) tertua lewat satu jam —
 * sesudah itu yang terhitung tinggal batas − 1. Null kalau jatahnya belum habis.
 */
export function jamJatahLonggar(waktu: readonly Date[], batas: number = BATAS_EMAIL_SEKALI): Date | null {
  if (waktu.length < batas) return null;
  const urut = waktu.map((d) => d.getTime()).sort((a, b) => a - b);
  return new Date(urut[urut.length - batas] + 60 * 60 * 1000);
}

/** Jam WIB bentuk HH.MM — zona dipasang tegas, server Vercel berjam UTC. */
export function pukulWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' })
    .format(d)
    .replace(':', '.');
}

/**
 * Satu baris "yang gagal" di kabar pengiriman massal. Kalimat jatah sudah
 * menyebut orangnya, jadi tidak diberi awalan nama lagi.
 */
export function tulisGagalKirim(nama: string, awalan: string, email: { alasan?: string; sebab?: string } | null | undefined): string {
  if (email?.sebab === SEBAB_JATAH && email.alasan) return `${email.alasan} Tersimpan di Surat belum terkirim.`;
  // T004: sebab dalam kalimat Indonesia; galat SMTP mentah tetap di Surat belum terkirim.
  const alasan = email?.alasan
    ? email.sebab === 'GAGAL'
      ? sebabSuratGagal(email.alasan, email.sebab).ringkas
      : email.alasan
    : 'sebab tidak diketahui';
  return `${nama}: ${awalan} — ${alasan}`;
}

export function pesanBatasEmail(jumlah: number): string {
  return (
    `Email paling banyak ${BATAS_EMAIL_SEKALI} sekaligus — yang dipilih ${jumlah}. ` +
    `Batas kirim hosting 200 per jam dan dipakai bersama sistem Infarm lain. ` +
    `Kirim bertahap (misalnya per lowongan), atau lewat antrean WhatsApp. ` +
    `Antrean email per jam menyusul.`
  );
}

export const BATAS_ISI_KIRIMAN = 8000;
export const BATAS_PERIHAL_KIRIMAN = 200;

const POLA_PENANDA = /\{\{\s*([^{}]*?)\s*\}\}/g;

/**
 * Kunci unik satu template — kolom `template_kiriman.sasaran`. SATU penyusun;
 * kunci yang disusun dua tempat dengan urutan berbeda membuat dua template
 * untuk hal yang sama, lalu yang terpakai tergantung siapa yang menulis
 * terakhir.
 */
export function kunciSasaran(t: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  tahap: string | null;
  positionId: string | null;
  /** Nomor versi WhatsApp (27 Oktober 2026); 1 / kosong = kunci lama apa adanya. */
  varian?: number | null;
}): string {
  // Versi > 1 mendapat akhiran — kunci versi 1 SAMA dengan kunci sebelum versi
  // ada, jadi template yang sudah tersimpan terbaca sebagai versi A tanpa disentuh.
  const akhiran = t.varian && t.varian > 1 ? `|v${t.varian}` : '';
  // Tahap TIDAK ikut lagi untuk penolakan (21 Oktober 2026): templatenya sama
  // di tahap mana pun. Kolom `tahap` pada template lama yang terlanjur disimpan
  // per tahap tidak terbaca lagi — templatenya perlu disimpan ulang. Slotnya
  // tetap ada (kosong), jadi kunci jenis lain tidak berubah.
  //
  // Template penolakan PER TAHAP kelak (Tahap H3 sengaja tidak membangunnya):
  // isi slot ini dengan `t.tahap` untuk PENOLAKAN, lalu `templateUntuk()`
  // mencari kunci bertahap → kunci umum → naskah bawaan. Kolom `tahap` sudah
  // ada di tabel, jadi tidak perlu migrasi; template umum yang sudah tersimpan
  // tetap terbaca karena kuncinya tidak berubah.
  return [t.jenis, t.saluran, '', t.positionId ?? ''].join('|') + akhiran;
}

/**
 * VERSI pesan WhatsApp + rotasi otomatis (27 Oktober 2026).
 *
 * Satu jenis × lowongan boleh punya beberapa versi WhatsApp, dan aplikasi
 * memilihkan versinya per kandidat — supaya puluhan pesan berurutan dari nomor
 * HRD tidak berbunyi sama persis (nomor yang mengirim pesan kembar mudah
 * ditandai spam). Email tidak berversi.
 */
export const BATAS_VERSI_WA = 5;

/** 1 → "A", 2 → "B", … — nama versi yang selalu ada, judul hanya tambahan. */
export function hurufVersi(varian: number): string {
  return String.fromCharCode(64 + Math.min(26, Math.max(1, varian)));
}

/** "Versi B · Singkat" — tulisan yang dibaca HRD DAN yang disalin ke riwayat kandidat. */
export function sebutanVersi(v: { varian: number; judul?: string | null }): string {
  const judul = v.judul?.trim();
  return `Versi ${hurufVersi(v.varian)}${judul ? ` · ${judul}` : ''}`;
}

/**
 * Membagi versi ke kandidat — ACAK BERIMBANG: mulai dari versi acak, lalu
 * bergiliran mengikuti urutan kandidat. Dua pesan berurutan di satu antrean
 * tidak pernah berbunyi sama (selama versinya lebih dari satu), dan tiap versi
 * terpakai hampir sama banyak. Acak murni bisa memberi versi yang sama lima
 * kali berturut-turut — justru yang hendak dihindari.
 *
 * `acak` diterima sebagai argumen supaya fungsinya murni dan bisa diuji.
 */
export function bagiVersi<T>(kandidatIds: readonly string[], versi: readonly T[], acak: () => number = Math.random): Map<string, T> {
  const hasil = new Map<string, T>();
  if (versi.length === 0) return hasil;
  const mulai = Math.floor(acak() * versi.length) % versi.length;
  kandidatIds.forEach((id, i) => hasil.set(id, versi[(mulai + i) % versi.length]));
  return hasil;
}

/**
 * Di mana template satu jenis boleh disimpan (Tahap H3, 24 Oktober 2026).
 * SATU aturan untuk penyimpanan, pembacaan (`templateUntuk()`), dan pilihan
 * "perbarui template …" di jendela kirim.
 *
 * - `UMUM` — undangan psikotes & penolakan: satu template per saluran untuk
 *   semua lowongan. Nama posisi sudah berbeda per kandidat lewat penanda.
 * - `LOWONGAN` — prescreening WhatsApp: khusus per lowongan, tanpa template
 *   umum (tanpa template & tanpa soal dipasang = tanpa prescreening).
 * - `KEDUANYA` — prescreening lewat aplikasi: per lowongan, jatuh ke umum.
 */
export type CakupanTemplate = 'UMUM' | 'LOWONGAN' | 'KEDUANYA';
export function cakupanTemplate(jenis: JenisKiriman): CakupanTemplate {
  if (jenis === 'PSIKOTES' || jenis === 'PENOLAKAN' || jenis === 'UNDANGAN_INTERVIEW' || jenis === 'UJIAN') return 'UMUM';
  if (jenis === 'PRESCREENING_WA') return 'LOWONGAN';
  return 'KEDUANYA';
}

/** Penanda yang dipakai sebuah teks, sesuai urutan kemunculannya. */
export function penandaKiriman(isi: string): string[] {
  return [...isi.matchAll(POLA_PENANDA)].map((m) => m[1]);
}

/**
 * Hasil pemeriksaan satu template, dalam bahasa yang dibaca HRD.
 *
 * - `tolak` — tidak boleh disimpan dan tidak boleh dikirim. Kosong = boleh.
 * - `peringatan` — boleh disimpan dan dikirim, tapi layar mengatakannya.
 * - `terpenuhi` — aturan penting yang sudah dipenuhi, untuk tanda ✓ di daftar
 *   periksa halaman Template pesan. Tidak memengaruhi apa pun.
 */
export type HasilPeriksaTemplate = { tolak: string[]; peringatan: string[]; terpenuhi: string[] };

/**
 * Keterangan di luar teksnya sendiri.
 *
 * - `tautanSow` — hanya untuk prescreening WhatsApp: tautan SoW lowongannya
 *   (`positions.sow_url`). TIDAK DISEBUT (undefined) = jangan periksa SoW sama
 *   sekali (mis. jendela kirim yang memuat beberapa lowongan, atau server yang
 *   tidak membacanya). `null` = lowongan tanpa SoW.
 * - `namaTesTambahan` — `TestDefinition.name` dari database, digabung dengan
 *   `NAMA_ASLI_TES`. Pemeriksa murni tidak bisa membaca database sendiri.
 */
export type KonteksPeriksaTemplate = {
  tautanSow?: string | null;
  namaTesTambahan?: readonly string[];
  /**
   * T031: diperiksa SAAT MENGIRIM (bukan menyunting/menyimpan). Isian pengganti
   * "[isi …]" yang tertinggal di naskah DITOLAK di sini supaya tidak sampai ke
   * kandidat; saat menyunting ia cuma peringatan.
   */
  untukKirim?: boolean;
};

/** Isian pengganti "[isi …]" yang belum diganti di naskah (T031). */
export function isianBelumDiganti(teks: string): string[] {
  return [...new Set(teks.match(/\[\s*isi\b[^\]]*\]/gi) ?? [])];
}

/**
 * Pemeriksa template — SATU, dipakai layar, saat simpan, DAN saat kirim
 * (termasuk suntingan sekali pakai). Lihat kepala berkas untuk pembagian
 * tolak/peringatan.
 *
 * Template WhatsApp undangan interview (`wa_templates`) ikut diperiksa di sini
 * sejak 22 Oktober 2026 (keputusan HRD K4, H3.2) lewat jenis `UNDANGAN_INTERVIEW`
 * — tabelnya tetap terpisah (penyatuannya ditunda, penyimpangan yang sah),
 * tapi aturannya tidak lagi dua: nama asli tes ditolak di sana juga.
 */
export type JenisPeriksa = JenisKiriman | 'UNDANGAN_INTERVIEW';

/** Penanda template undangan interview — kunci yang sama dengan `PENANDA_TEMPLATE` di `template-wa.ts`. */
export const PENANDA_UNDANGAN_INTERVIEW = ['nama', 'posisi', 'tanggal', 'jam', 'lokasi'] as const;
export function periksaTemplateKiriman(
  t: {
    jenis: JenisPeriksa;
    saluran: SaluranKiriman;
    perihal: string | null;
    isi: string;
  },
  konteks: KonteksPeriksaTemplate = {},
): HasilPeriksaTemplate {
  const tolak: string[] = [];
  const peringatan: string[] = [];
  const terpenuhi: string[] = [];
  const isi = t.isi.trim();
  const perihal = (t.perihal ?? '').trim();
  if (isi === '') tolak.push('Isi pesannya kosong.');
  if (isi.length > BATAS_ISI_KIRIMAN) {
    tolak.push(`Pesannya terlalu panjang (${isi.length} huruf, maksimal ${BATAS_ISI_KIRIMAN}).`);
  }
  if (t.saluran === 'EMAIL') {
    if (perihal === '') tolak.push('Perihal emailnya kosong.');
    if (perihal.length > BATAS_PERIHAL_KIRIMAN) {
      tolak.push(`Perihalnya terlalu panjang (maksimal ${BATAS_PERIHAL_KIRIMAN} huruf).`);
    }
  }

  const bolehDipakai: readonly string[] = penandaUntuk(t.jenis, t.saluran);
  const dikenal = new Set<string>(bolehDipakai);
  const semua = [...penandaKiriman(isi), ...penandaKiriman(perihal)];
  // {{sow}} di jenis lain mendapat kalimatnya sendiri — "penanda tidak
  // dikenal" menyesatkan, karena penandanya memang ada di halaman yang sama.
  if (!dikenal.has('sow') && semua.includes('sow')) {
    tolak.push(
      '{{sow}} hanya bisa dipakai di template prescreening WhatsApp. Pesan ini tidak membawa link SoW lowongan.',
    );
  }
  const asing = [...new Set(semua.filter((k) => !dikenal.has(k) && k !== 'sow'))];
  if (asing.length > 0) {
    tolak.push(
      `Penanda tidak dikenal: ${asing.map((k) => `{{${k}}}`).join(', ')}. ` +
        `Yang bisa dipakai: ${bolehDipakai.map((k) => `{{${k}}}`).join(', ')}.`,
    );
  }
  const sisa = isi.replace(POLA_PENANDA, '');
  if (sisa.includes('{{') || sisa.includes('}}')) {
    tolak.push('Ada tanda {{ atau }} yang tidak berpasangan.');
  }

  // T031: "[isi manual]" dan sejenisnya — peringatan saat menyunting, DITOLAK saat mengirim.
  const belum = isianBelumDiganti(`${perihal}
${isi}`);
  if (belum.length > 0) {
    if (konteks.untukKirim) {
      tolak.push(`Naskah masih berisi isian yang belum diganti: ${belum.join(', ')}. Ganti dulu sebelum dikirim.`);
    } else {
      peringatan.push(`Masih ada isian yang belum diganti: ${belum.join(', ')}.`);
    }
  }

  // Nama asli tes — di SEMUA jenis kiriman (sebelum H3 hanya psikotes). Yang
  // bocor lewat prescreening atau penolakan sama mudahnya dicari.
  const nama = namaTesDisebut(`${perihal}\n${isi}`, konteks.namaTesTambahan);
  if (nama.length > 0) {
    tolak.push(
      `Nama asli tes tidak boleh disebut — ${nama.map((n) => `"${n}"`).join(', ')} ditemukan. Kandidat hanya mengenal "Tes A", "Tes Kerja A", dan seterusnya; nama aslinya membuat kunci jawabannya mudah dicari.`,
    );
  } else {
    terpenuhi.push('Nama asli tes tidak disebut.');
  }

  // Undangan interview (K4): tanpa tautan. Tanggal & jam wajib di WHATSAPP;
  // versi EMAIL (26 Oktober 2026) cuma PEMBUKA — rincian jadwal, formulir, dan
  // penutup disusun `suratUndanganInterview()`, jadi keduanya tidak wajib.
  if (t.jenis === 'UNDANGAN_INTERVIEW') {
    const kurang = t.saluran === 'EMAIL' ? [] : (['tanggal', 'jam'] as const).filter((k) => !semua.includes(k));
    if (kurang.length > 0) {
      tolak.push(
        `Wajib memuat ${kurang.map((k) => `{{${k}}}`).join(' dan ')} — tanpa itu kandidat tidak tahu kapan harus datang.`,
      );
    }
    // WhatsApp (Lembar Kandidat): formulir data diri selalu ikut undangan
    // interview. WAJIB, seperti {{link}} di psikotes — template lama tanpa
    // penanda ini tidak bisa dipakai sampai HRD menulis kalimatnya (T10).
    if (t.saluran === 'WHATSAPP') {
      const n = penandaKiriman(isi).filter((k) => k === 'link_formulir').length;
      if (n === 0) {
        tolak.push(
          'Wajib memuat {{link_formulir}} — formulir data diri selalu ikut undangan interview, dan tanpa penanda ini kandidat tidak menerima linknya.',
        );
      } else if (n > 1) tolak.push('{{link_formulir}} hanya boleh sekali.');
      else terpenuhi.push('{{link_formulir}} ada — link formulir data diri disisipkan di situ.');
    }
    // Email (27 Oktober 2026): {{rincian}} = tempat rincian jadwal disisipkan,
    // dan penutup ditulis HRD sendiri — yang tertulis itulah suratnya, tidak
    // ada yang ditempel diam-diam. WAJIB, seperti {{link}} di psikotes: surat
    // undangan interview tanpa jadwal tidak menyampaikan apa pun. Template lama
    // tanpa penanda dirapikan saat dibuka (`rapikanTemplateInterviewLama()`).
    if (t.saluran === 'EMAIL') {
      const jumlah = penandaKiriman(isi).filter((k) => k === 'rincian').length;
      if (jumlah === 0) {
        tolak.push('Wajib memuat {{rincian}} — di situlah hari, jam, dan tempat interview disisipkan. Tanpa itu suratnya tidak memuat jadwal.');
      } else if (jumlah > 1) tolak.push('{{rincian}} hanya boleh sekali — rincian jadwal dikirim satu kali.');
      else if (jumlah === 1 && !isi.split(/\{\{\s*rincian\s*\}\}/)[1]?.trim()) {
        peringatan.push(
          'Tidak ada kalimat penutup sesudah {{rincian}} — surat berakhir di rincian jadwal, tanpa salam. Tulis penutupnya di bawah penanda itu.',
        );
      } else if (jumlah === 1) terpenuhi.push('{{rincian}} ada — rincian jadwal disisipkan di situ.');
    }
    return { tolak, peringatan, terpenuhi };
  }

  // Prescreening lewat WhatsApp (20 Oktober 2026, siang): WhatsApp saja, tanpa
  // tautan apa pun. `{{pertanyaan}}` OPSIONAL dan TIDAK diperiksa di sini —
  // halangan "{{pertanyaan}} tanpa soal" dijaga saat kirim
  // (`halanganPrescreeningWa()`), karena soal yang terbit bisa berubah sesudah
  // templatenya disimpan.
  if (t.jenis === 'PRESCREENING_WA') {
    if (t.saluran !== 'WHATSAPP') tolak.push('Prescreening lewat WhatsApp hanya punya template WhatsApp.');
    if (konteks.tautanSow !== undefined) {
      const pakaiSow = semua.includes('sow');
      if (konteks.tautanSow && !pakaiSow) {
        peringatan.push(
          'Lowongan ini punya link SoW, tapi {{sow}} tidak dipakai — kandidat tidak menerima link SoW-nya.',
        );
      } else if (!konteks.tautanSow && pakaiSow) {
        peringatan.push(
          '{{sow}} dipakai, tapi lowongan ini belum punya link SoW. Baris itu tidak ikut terkirim. Isi linknya di Rincian lowongan.',
        );
      } else if (pakaiSow) {
        terpenuhi.push('{{sow}} ada — lowongan ini punya link SoW.');
      }
    }
    return { tolak, peringatan, terpenuhi };
  }

  if (t.jenis !== 'PENOLAKAN') {
    if (!isi.includes(PENANDA_LINK)) {
      tolak.push(
        `Wajib memuat ${PENANDA_LINK} — tanpa itu kandidat menerima pesan tanpa satu pun cara membuka linknya.`,
      );
    } else {
      terpenuhi.push(`${PENANDA_LINK} ada — wajib; di situlah link kandidat disisipkan.`);
    }
  }
  // Penolakan tidak boleh membawa tautan apa pun: tidak ada yang bisa dibuka.
  if (t.jenis === 'PENOLAKAN' && isi.includes(PENANDA_LINK)) {
    tolak.push(`Pesan penolakan tidak memuat ${PENANDA_LINK} — tidak ada link untuk kandidat ini.`);
  }

  // {{tenggat}} di Tes teknis & Tidak lolos (keputusan pemilik 27 November 2026):
  // tombolnya tidak ditawarkan lagi, tapi template yang sudah memuatnya TETAP bisa
  // disimpan dan dikirim — diperingatkan, tidak ditolak. Di Tes teknis ia tetap
  // diisi tanggal batas saat dikirim (`undangan-tes-teknis.ts`).
  if (semua.includes('tenggat')) {
    if (t.jenis === 'UJIAN') {
      peringatan.push(
        'Tes teknis kini menyebut "24 jam", bukan tanggal batas. {{tenggat}} masih diisi tanggal batas sesungguhnya (lebih panjang), dan menyebut keduanya membuat kandidat memilih yang lebih longgar. Boleh disimpan dan tetap terkirim; disarankan dibuang.',
      );
    } else if (t.jenis === 'PENOLAKAN') {
      peringatan.push('{{tenggat}} tidak dipakai di pesan penolakan — tidak ada link yang punya batas. Disarankan dibuang.');
    }
  }

  if (t.jenis === 'PSIKOTES') {
    // Template gabungan (Tahap 8): tanpa {{isi_tes}}, kalimatnya sama untuk ketiga
    // kombinasi lowongan — boleh, tapi diperingatkan.
    if (semua.includes('isi_tes')) {
      terpenuhi.push('{{isi_tes}} ada — isi link (psikotes / tes teknis / keduanya) mengikuti lowongan kandidat.');
    } else {
      peringatan.push(
        '{{isi_tes}} tidak dipakai — pesannya berbunyi sama untuk lowongan psikotes saja, tes teknis saja, dan keduanya. Boleh disimpan, tapi kandidat lowongan tes teknis saja bisa membaca kata "psikotes" yang tidak ia kerjakan.',
      );
    }
    // Keputusan atas laporan Tahap 8: tanpa {{aturan_waktu}} = peringatan, bukan tolak.
    if (semua.includes('aturan_waktu')) {
      terpenuhi.push('{{aturan_waktu}} ada — kalimat batas waktu psikotes hilang sendiri untuk lowongan tes teknis saja.');
    } else {
      peringatan.push(
        '{{aturan_waktu}} tidak dipakai — kalimat soal batas waktu (kalau ada) ikut terkirim ke lowongan tes teknis saja, yang tidak dihitung waktunya. Boleh disimpan.',
      );
    }
    const kecil = isi.toLowerCase();
    if (kecil.includes('mohon tidak diteruskan kepada orang lain')) {
      terpenuhi.push('"Mohon tidak diteruskan kepada orang lain" ada.');
    } else {
      peringatan.push(
        '"Mohon tidak diteruskan kepada orang lain" tidak ada. Boleh disimpan, tapi link tes bisa diteruskan dan dikerjakan orang lain atas nama kandidat. Disarankan tetap dicantumkan.',
      );
    }
    const jam = [...isi.matchAll(LAMA_JAM)].map((m) => Number(m[1]));
    if (jam.length === 0) {
      peringatan.push(
        'Tenggat "24 jam" tidak ada. Boleh disimpan, tapi tanpa tenggat kandidat cenderung menunda lalu mengerjakan tesnya terburu-buru di hari terakhir.',
      );
    } else if (jam.some((j) => j !== 24)) {
      peringatan.push(
        `Tenggat diubah jadi ${[...new Set(jam.filter((j) => j !== 24))].map((j) => `"${j} jam"`).join(', ')}. Boleh disimpan — pastikan angkanya tidak melebihi masa berlaku link yang dipilih saat mengirim.`,
      );
    } else {
      terpenuhi.push('Tenggat "24 jam" ada.');
    }
    if (penandaKiriman(isi).includes('tenggat')) {
      tolak.push(
        'Undangan psikotes tidak memakai {{tenggat}}. Pesannya menyebut "24 jam" — tenggat sesungguhnya lebih panjang, dan menyebut keduanya membuat orang memilih yang lebih longgar.',
      );
    }
    if (LAMA_PANJANG.test(isi) || LAMA_PANJANG.test(perihal)) {
      tolak.push(
        'Undangan psikotes tidak boleh menyebut lamanya dalam hari, minggu, atau bulan — kandidat bisa mengira waktunya lebih panjang daripada masa berlaku link sebenarnya. Tulis dalam jam.',
      );
    }
  }
  return { tolak, peringatan, terpenuhi };
}

/**
 * Naskah undangan psikotes yang disunting di luar jendela kirim — formulir
 * Input lamaran (tahap Psikotes). Naskahnya sudah berisi nama
 * & posisi, tinggal `{{link}}`; perihal email diperiksa sendiri oleh
 * `periksaPerihalUndangan()`. Pemeriksanya tetap `periksaTemplateKiriman()` —
 * fungsi ini cuma menyebut jenisnya, supaya naskah yang lolos di sana lolos
 * juga di jendela kirim dan sebaliknya.
 */
export function periksaNaskahPsikotes(
  isi: string,
  namaTesTambahan?: readonly string[],
  untukKirim = false,
): HasilPeriksaTemplate {
  return periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi }, { namaTesTambahan, untukKirim });
}

export type DataKiriman = Partial<Record<KunciPenandaKiriman, string | null>>;

/**
 * Mengisi penanda. Yang kosong diganti kosong dan dilaporkan di `kosong`,
 * supaya layar bisa memperingatkannya — tidak ada nilai yang dikarang.
 *
 * Spasi yang tertinggal sebelum tanda baca dirapikan ("Halo {{nama}}," dengan
 * nama kosong jadi "Halo," bukan "Halo ,"), karena naskah bawaannya memang
 * menulis "Halo," untuk kandidat tanpa nama.
 */
/**
 * Penanda yang MEMANG boleh kosong (31 Oktober 2026): `{{aturan_waktu}}` untuk
 * tes teknis saja. Tidak dilaporkan "kosong", dan barisnya — kalau ia berdiri
 * sendiri di satu baris — dibuang beserta satu baris kosong yang tertinggal,
 * supaya pesannya tidak berlubang dua baris.
 */
const BOLEH_KOSONG = new Set<string>(['aturan_waktu', 'sow']);
/**
 * D4 (audit 18 November 2026, keputusan pemilik): `{{sow}}` pada lowongan tanpa
 * tautan SoW — SELURUH baris yang memuatnya dibuang, bukan hanya penandanya
 * ("Baca SoW di sini: " tanpa tautan lebih membingungkan daripada tanpa baris).
 * Pratinjau jendela kirim memakai fungsi yang sama, jadi HRD melihat hasilnya.
 */
const BARIS_IKUT_DIBUANG = new Set<string>(['sow']);
function buangBarisKosongDisengaja(isi: string, data: DataKiriman): string {
  const dibuang = [...BOLEH_KOSONG].filter((k) => {
    const v = data[k as KunciPenandaKiriman];
    return v !== undefined && (v === null || v.trim() === '');
  });
  if (dibuang.length === 0) return isi;
  const sendiri = dibuang.filter((k) => !BARIS_IKUT_DIBUANG.has(k));
  const dimuat = dibuang.filter((k) => BARIS_IKUT_DIBUANG.has(k));
  const polaSendiri = sendiri.length
    ? new RegExp(`^[ \\t]*\\{\\{\\s*(?:${sendiri.join('|')})\\s*\\}\\}[ \\t]*$`)
    : null;
  const polaDimuat = dimuat.length ? new RegExp(`\\{\\{\\s*(?:${dimuat.join('|')})\\s*\\}\\}`) : null;
  const pola = { test: (b: string) => Boolean(polaSendiri?.test(b) || polaDimuat?.test(b)) };
  // Penanda yang berdiri sendiri di barisnya biasanya diantar kalimat di baris
  // tepat di atasnya ("…mohon baca ketentuan kerja (SoW) berikut:"). Perbaikan
  // review HRD 1 Desember 2026: tanpa tautannya kalimat itu menggantung, jadi
  // kalimat terakhir yang berakhir titik dua ikut dibuang — kalimat sebelumnya
  // di baris yang sama tetap ("…lolos seleksi berkas.").
  const polaDimuatSendiri = dimuat.length
    ? new RegExp(`^[ \\t]*\\{\\{\\s*(?:${dimuat.join('|')})\\s*\\}\\}[ \\t]*$`)
    : null;
  /** `'potong'` = kalimat lain di baris itu tetap; `'hapus'` = barisnya habis. */
  const buangPengantar = (h: string[]): 'potong' | 'hapus' | null => {
    const i = h.length - 1;
    if (i < 0) return null;
    const b = h[i].replace(/[ \t]+$/, '');
    if (!b.endsWith(':')) return null;
    const batas = Math.max(b.lastIndexOf('. '), b.lastIndexOf('! '), b.lastIndexOf('? '));
    if (batas < 0) {
      h.pop();
      return 'hapus';
    }
    h[i] = b.slice(0, batas + 1);
    return 'potong';
  };
  const baris = isi.split(/\r?\n/);
  const hasil: string[] = [];
  let buangKosongBerikut = false;
  for (const b of baris) {
    if (pola.test(b)) {
      // Baris pengantarnya tersisa kalimat lain ("…lolos seleksi berkas.") →
      // baris kosong sesudahnya tetap jadi pemisah paragraf.
      if (polaDimuatSendiri?.test(b) && buangPengantar(hasil) === 'potong') continue;
      // Baris kosong sebelumnya (atau sesudahnya) jadi berlebih — buang satu.
      if (hasil.length > 0 && hasil[hasil.length - 1].trim() === '') hasil.pop();
      else buangKosongBerikut = true;
      continue;
    }
    if (buangKosongBerikut && b.trim() === '') {
      buangKosongBerikut = false;
      continue;
    }
    buangKosongBerikut = false;
    hasil.push(b);
  }
  return hasil.join(isi.includes('\r\n') ? '\r\n' : '\n');
}

export function isiTemplateKiriman(isi: string, data: DataKiriman): { teks: string; kosong: string[] } {
  const kosong = new Set<string>();
  const teks = buangBarisKosongDisengaja(isi, data)
    .replace(POLA_PENANDA, (asli, kunci: string) => {
      const nilai = data[kunci as KunciPenandaKiriman];
      // Penanda yang tidak diisi pemanggil dibiarkan apa adanya — {{link}}
      // memang sengaja tidak diganti sampai tautannya terbit.
      if (nilai === undefined) return asli;
      if (nilai === null || nilai.trim() === '') {
        if (BOLEH_KOSONG.has(kunci)) return '';
        kosong.add(kunci);
        return '';
      }
      return nilai.trim();
    })
    .replace(/[ \t]+([,.;:!?])/g, '$1');
  return { teks, kosong: [...kosong] };
}

/**
 * Naskah "template umum" — naskah yang SUDAH ADA di aplikasi, dengan penanda
 * di tempat nama, posisi, tautan, dan tenggatnya.
 *
 * Bukan teks baru. Undangan psikotes = `naskahTesWa()`; prescreening =
 * `naskahScreeningWa()` (WhatsApp) dan isi surat `kirimTautanScreening()`
 * (email); penolakan = isi surat `kirimPenolakan()`. Sejak Tahap H3 HRD bisa
 * menimpanya lewat halaman Template pesan; selama belum ada baris tersimpan,
 * naskah inilah yang dipakai dan ditampilkan sebagai "bawaan aplikasi".
 *
 * `adaSow` hanya untuk prescreening: tautan tanpa SoW tidak boleh menjanjikan
 * dokumen yang tidak ada di dalamnya.
 */
export function naskahBawaan(t: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  tahap?: string | null;
  adaSow?: boolean;
}): { perihal: string | null; isi: string } {
  const penanda = { nama: '{{nama}}', posisi: '{{posisi}}', tautan: PENANDA_LINK };
  const perihal = (p: string) => (t.saluran === 'EMAIL' ? p : null);

  switch (t.jenis) {
    case 'PSIKOTES':
      return {
        perihal: perihal('Undangan Mengerjakan Tes Rekrutmen — Infarm'),
        // Template gabungan (Tahap 8): {{isi_tes}} diisi menurut lowongan kandidat.
        isi: naskahTesWa({ ...penanda, isiTes: '{{isi_tes}}', aturanWaktu: '{{aturan_waktu}}' }),
      };
    case 'PRESCREENING': {
      const adaSow = t.adaSow !== false;
      if (t.saluran === 'WHATSAPP') {
        return {
          perihal: null,
          isi: naskahScreeningWa({ ...penanda, berlakuSampai: '{{tenggat}}', adaNaskah: adaSow }),
        };
      }
      return {
        // T036: istilah yang sama dengan layar HRD ("Prescreening").
        perihal: adaSow ? 'SoW dan formulir prescreening Infarm' : 'Formulir prescreening Infarm',
        isi: naskahScreeningEmail({ ...penanda, berlakuSampai: '{{tenggat}}', adaNaskah: adaSow }),
      };
    }
    case 'PENOLAKAN':
      return {
        perihal: perihal('Pemberitahuan Hasil Seleksi — Infarm'),
        isi: naskahPenolakan({ nama: '{{nama}}' }),
      };
    case 'UJIAN':
      // Tes teknis (24 November 2026, keputusan pemilik): naskah TERSENDIRI yang
      // menyebut tes teknis. Sebelumnya isi awalnya naskah prescreening tanpa SoW
      // (perihal "Formulir prescreening Infarm"), dan kandidat alur lama yang tes
      // teknisnya ditambahkan ke link lamanya menerima surat tentang "pertanyaan
      // singkat". Naskah prescreening sendiri TIDAK diubah — masih dipakai
      // prescreening (`kirimTautanScreening()`, `naskahScreeningWa()`).
      return t.saluran === 'WHATSAPP'
        ? { perihal: null, isi: NASKAH_TES_TEKNIS_WA }
        : { perihal: PERIHAL_TES_TEKNIS, isi: NASKAH_TES_TEKNIS_EMAIL };
    case 'PRESCREENING_WA':
      // Hanya CONTOH AWAL di kotak template — bukan template umum. Pada mode
      // WhatsApp, lowongan tanpa template sendiri tidak bisa dikirimi
      // prescreening (keputusan HRD), jadi contoh ini tidak pernah terkirim kecuali HRD
      // menyimpannya. Tautan SoW lewat {{sow}} — diambil dari Rincian lowongan
      // saat dikirim, bukan diketik di template (20 Oktober 2026).
      return { perihal: null, isi: CONTOH_PRESCREENING_WA };
    case 'UNDANGAN_INTERVIEW':
      // PEMBUKA email undangan interview — hanya isi awal kotak penyunting.
      // Tidak pernah dikirim: email ke kandidat menunggu template tersimpan
      // (`naskahEmailInterview().siap`). Rincian, formulir, dan penutup disusun
      // `suratUndanganInterview()`.
      return { perihal: perihal('Undangan Interview — Infarm'), isi: NASKAH_UNDANGAN_INTERVIEW_EMAIL };
  }
}

/**
 * Naskah bawaan "Tes teknis" (24 November 2026, bunyi dari pemilik). Dipakai
 * selama HRD belum menyimpan template "Tes teknis" sendiri di Template pesan.
 * Penanda yang dipakai: {{nama}} {{posisi}} {{link}}.
 * Tanpa {{tenggat}} sejak 25 November 2026 (keputusan pemilik): tenggatnya
 * ditulis "24 jam", sama dengan aturan undangan psikotes 20 November. Tanggal
 * batas sesungguhnya lebih panjang dan tidak disebut ke kandidat.
 */
export const PERIHAL_TES_TEKNIS = 'Undangan tes teknis — {{posisi}} Infarm';

export const NASKAH_TES_TEKNIS_EMAIL = [
  'Yth. {{nama}},',
  '',
  'Terima kasih telah menyelesaikan tahap sebelumnya untuk posisi {{posisi}} di Infarm. Kami mengundang Bapak/Ibu mengikuti tahap berikutnya, yaitu tes teknis.',
  '',
  'Silakan kerjakan tes teknis pada link berikut:',
  '',
  '{{link}}',
  '',
  'Mohon kerjakan dan kirim jawaban tes teknis dalam 24 jam. Tes yang sudah selesai sebelumnya tidak perlu dikerjakan ulang.',
  '',
  'Setelah jawaban Bapak/Ibu masuk, tim kami akan meninjaunya dan mengabari langkah selanjutnya lewat email ini.',
  '',
  'Link ini khusus untuk Bapak/Ibu, mohon tidak dibagikan. Apabila link tidak dapat dibuka, silakan balas email ini.',
  '',
  'Hormat kami,',
  'Tim Rekrutmen Infarm',
].join('\n');

/** Versi WhatsApp: ringkas, isi yang sama (nama, posisi, link, "24 jam", tes sebelumnya tidak diulang). */
export const NASKAH_TES_TEKNIS_WA = [
  'Halo {{nama}},',
  '',
  'Terima kasih telah menyelesaikan tahap sebelumnya untuk posisi {{posisi}} di Infarm. Tahap berikutnya adalah tes teknis.',
  '',
  'Silakan kerjakan lewat link berikut:',
  '{{link}}',
  '',
  'Mohon kerjakan dan kirim jawaban tes teknis dalam 24 jam. Tes yang sudah selesai tidak perlu dikerjakan ulang.',
  '',
  'Link ini khusus untuk Anda, mohon tidak dibagikan.',
  '',
  'Terima kasih,',
  'Tim Rekrutmen Infarm',
].join('\n');

/**
 * Pembuka bawaan email undangan interview — rincian jadwal (tabel), formulir,
 * dan penutup ditempel otomatis di bawahnya oleh `suratUndanganInterview()`.
 */
export const NASKAH_UNDANGAN_INTERVIEW_EMAIL = [
  'Yth. {{nama}},',
  '',
  'Selamat, Bapak/Ibu kami undang untuk mengikuti tahap interview untuk posisi {{posisi}} di Infarm. Berikut rinciannya:',
  '',
  '{{rincian}}',
  '',
  // Penutup yang dulu dikunci di kode (`PENUTUP_INTERVIEW`) — sekarang ikut
  // di template supaya bisa disunting (27 Oktober 2026).
  'Mohon balas email ini apabila waktu tersebut berhalangan, agar dapat kami jadwalkan ulang.',
  '',
  'Hormat kami,',
  'Tim Rekrutmen Infarm',
].join('\n');

/**
 * Judul template prescreening WhatsApp yang dicatat saat WA dibuka — satu
 * penyusun untuk jendela kirim, antrean yang dilanjutkan, dan pop-up Catat
 * keputusan. Template tidak punya kolom judul; yang dicatat adalah tulisan
 * yang dibaca HRD.
 */
export function judulTemplatePrescreeningWa(lowongan: string | null, disunting: boolean, versi?: string | null): string {
  return `Prescreening WA — ${lowongan ?? 'tanpa lowongan'}${versi ? ` · ${versi}` : ''}${disunting ? ' (disunting untuk pengiriman ini)' : ''}`;
}

/**
 * Kenapa prescreening WhatsApp satu lowongan BELUM bisa dikirim — null kalau
 * bisa. Satu aturan untuk layar dan server.
 *
 * `{{pertanyaan}}` opsional (keputusan HRD 20 Oktober 2026, siang), tapi kalau
 * dipakai sementara soal prescreening lowongan itu belum ada yang terbit,
 * kandidat menerima pesan "jawab pertanyaan berikut" tanpa satu soal pun —
 * tanpa error di mana pun.
 */
export function halanganPrescreeningWa(t: {
  isi: string | null;
  jumlahSoal: number;
}): string | null {
  if (t.isi === null || t.isi.trim() === '') {
    return 'Lowongan ini belum punya template prescreening WhatsApp. Tulis templatenya di halaman Template pesan → Prescreening (WA), atau tulis pesannya untuk pengiriman ini saja.';
  }
  if (memakaiPertanyaan(t.isi) && t.jumlahSoal === 0) {
    return 'Template memakai {{pertanyaan}}, tapi lowongan ini belum punya soal prescreening yang terbit. Pasang & terbitkan soalnya, atau tulis soalnya langsung di template.';
  }
  return null;
}

/** Contoh awal template prescreening WhatsApp — lihat `naskahBawaan()`. */
export const CONTOH_PRESCREENING_WA = [
  'Halo {{nama}}, ini Tim Rekrutmen Infarm.',
  '',
  'Lamaran Anda untuk posisi {{posisi}} lolos seleksi berkas. Sebelum lanjut, mohon baca ketentuan kerja (SoW) berikut:',
  '{{sow}}',
  '',
  'Lalu jawab pertanyaan di bawah ini dengan membalas pesan ini:',
  '',
  '{{pertanyaan}}',
  '',
  'Terima kasih.',
].join('\n');

/**
 * Isi surat tautan prescreening lewat email — dipindah dari
 * `kirimTautanScreening()` di `mailer.ts` (20 Oktober 2026) supaya bisa jadi
 * template umum tanpa disalin. `mailer.ts` memanggil fungsi ini.
 */
export function naskahScreeningEmail(args: {
  nama: string | null;
  posisi: string | null;
  tautan: string;
  berlakuSampai: string;
  adaNaskah?: boolean;
}): string {
  const sapaan = args.nama?.trim() ? `Yth. ${args.nama.trim()},` : 'Yth. Bapak/Ibu,';
  const posisi = args.posisi?.trim() ? ` untuk posisi ${args.posisi.trim()}` : '';
  return [
    sapaan,
    '',
    `Terima kasih atas lamaran yang Bapak/Ibu kirimkan${posisi} ke Infarm. Lamaran Bapak/Ibu sudah kami baca, dan kami ingin melanjutkan ke tahap berikutnya.`,
    '',
    args.adaNaskah === false
      ? 'Mohon luangkan waktu untuk mengisi beberapa pertanyaan singkat pada link berikut:'
      : 'Mohon luangkan waktu untuk membaca ketentuan kerja (SoW) dan mengisi beberapa pertanyaan singkat pada link berikut:',
    '',
    args.tautan,
    '',
    `Link berlaku sampai ${args.berlakuSampai} WIB.`,
    '',
    'Setelah jawaban Bapak/Ibu masuk, tim kami akan meninjaunya dan mengabari langkah selanjutnya lewat email ini.',
    '',
    'Link ini khusus untuk Bapak/Ibu, mohon tidak dibagikan.',
    '',
    'Apabila link tidak dapat dibuka, silakan balas email ini.',
    '',
    'Hormat kami,',
    'Tim Rekrutmen Infarm',
  ].join('\n');
}

/**
 * Isi surat penolakan — dipindah dari `kirimPenolakan()` di `mailer.ts`
 * (20 Oktober 2026), alasan yang sama dengan `naskahScreeningEmail()`.
 * Alasan internal HRD tidak pernah ikut.
 */
export function naskahPenolakan(args: { nama: string | null }): string {
  const sapaan = args.nama?.trim() ? `Yth. ${args.nama.trim()},` : 'Yth. Bapak/Ibu,';
  // SATU bunyi untuk tahap mana pun (21 Oktober 2026, keputusan HRD). Dulu dua
  // — "setelah menelaah berkas" dan "setelah menelaah hasil tes" — dan begitu
  // Tidak lolos ada di setiap tab, keduanya salah untuk orang yang gugur
  // sesudah interview. Template berbeda per posisi menyusul lewat halaman
  // pengelolaan template; HRD sendiri yang akan menentukannya.
  return [
    sapaan,
    '',
    'Terima kasih atas minat dan waktu yang Bapak/Ibu berikan dalam proses rekrutmen di Infarm.',
    '',
    'Setelah mempertimbangkan proses seleksi yang telah Bapak/Ibu ikuti, kami belum dapat melanjutkan proses seleksi Bapak/Ibu untuk posisi yang dilamar saat ini.',
    '',
    'Keputusan ini tidak mengurangi penghargaan kami terhadap kemampuan dan pengalaman Bapak/Ibu. Data Bapak/Ibu tetap kami simpan, dan kami akan menghubungi kembali apabila ada posisi yang sesuai di kemudian hari.',
    '',
    'Kami mengucapkan terima kasih dan selamat berkarya.',
    '',
    'Hormat kami,',
    'Tim Rekrutmen Infarm',
  ].join('\n');
}

/**
 * Baris naskah yang ditandai di layar: `{{link}}` WAJIB ADA (bergembok), dua
 * kalimat undangan psikotes DISARANKAN (tanpa gembok — sejak Tahap H3
 * membuangnya cuma diperingatkan, jadi gembok di sana berbohong).
 */
export function barisTerkunci(jenis: JenisKiriman, baris: string): 'WAJIB_ADA' | 'DISARANKAN' | null {
  if (baris.includes(PENANDA_LINK)) return jenis === 'PENOLAKAN' ? null : 'WAJIB_ADA';
  if (jenis !== 'PSIKOTES') return null;
  // "tautan"/"link" dan "kedepan"/"ke depan" dianggap sama, jadi bunyi lama,
  // bunyi baru, dan campuran keduanya (disunting setengah) sama-sama dikenali.
  const seragam = (s: string) => s.toLowerCase().replace(/\btautan\b/g, 'link').replace(/\bkedepan\b/g, 'ke depan');
  const b = seragam(baris);
  return [...KALIMAT_DISARANKAN_PSIKOTES, ...KALIMAT_DISARANKAN_LAMA].some((k) => b.includes(seragam(k))) ? 'DISARANKAN' : null;
}

/** Nama kandidat contoh di pratinjau — jelas bertanda contoh, bukan orang sungguhan. */
export const NAMA_CONTOH_PRATINJAU = 'Kandidat Contoh';

/**
 * Pengganti `{{link}}` di pratinjau. Sengaja BUKAN alamat yang tampak sah:
 * tautan kandidat baru terbit saat dikirim, dan alamat karangan yang mirip
 * aslinya akan disalin orang lalu dikira rusak.
 */
export const TAUTAN_CONTOH_PRATINJAU = '‹link untuk kandidat — diterbitkan saat dikirim›';

/**
 * Pesan yang SUDAH TERISI untuk ditinjau — halaman Template pesan (kandidat
 * contoh) dan jendela kirim (kandidat pertama yang dipilih). Pengisinya
 * `isiTemplateKiriman()` yang sama dengan pengiriman sungguhan; yang berbeda
 * cuma `{{link}}`, yang diganti penanda contoh kalau pemanggil tidak
 * menyebutnya.
 */
export function pratinjauTemplate(
  t: { perihal: string | null; isi: string },
  data: DataKiriman,
): { teks: string; perihal: string | null; kosong: string[] } {
  const lengkap: DataKiriman = { link: TAUTAN_CONTOH_PRATINJAU, ...data };
  const isi = isiTemplateKiriman(t.isi, lengkap);
  const perihal = t.perihal === null ? null : isiTemplateKiriman(t.perihal, lengkap);
  return {
    teks: isi.teks,
    perihal: perihal?.teks ?? null,
    kosong: [...new Set([...isi.kosong, ...(perihal?.kosong ?? [])])],
  };
}
