/**
 * Template kiriman per jenis × saluran × lowongan (20 Oktober 2026).
 *
 * Keputusan HRD, `docs/keputusan-alur-ui-2026-10.md` bagian 6. Tiga jenis
 * kiriman — prescreening, link psikotes, penolakan — masing-masing punya satu
 * template bawaan per lowongan, untuk email dan untuk WhatsApp. Lowongan yang
 * belum punya template sendiri memakai **template umum**; selama halaman
 * pengelolaan template belum dibuat, template umum adalah naskah yang sudah ada
 * di kode (`naskahBawaan()`), bukan teks karangan baru.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:undangan` dan
 * `npm run cek:whatsapp`. Penyimpanannya di `kiriman.ts`.
 *
 * Empat hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Kalimat terkunci undangan psikotes tetap dikunci** sampai halaman
 *    template dibuat: `{{link}}`, "Tautan berlaku sampai 24 jam kedepan",
 *    "mohon tidak diteruskan kepada orang lain", dan nama asli tes tidak boleh
 *    disebut. Template yang melanggarnya DITOLAK saat disimpan DAN saat dikirim
 *    — pemeriksanya satu, `periksaTemplateKiriman()`.
 *  - **`{{tenggat}}` ditolak di template psikotes.** Tenggat sesungguhnya
 *    (`validForDays`) lebih panjang dari "24 jam", dan arah selisih yang aman
 *    hanya satu: naskah boleh menyebut tenggat lebih PENDEK, tidak pernah lebih
 *    panjang. Menyebut keduanya di satu pesan membuat orang memilih yang lebih
 *    longgar.
 *  - **Naskah bawaan psikotes = `naskahTesWa()`**, bukan salinannya. Seluruh
 *    pengunci `cek:whatsapp` ikut menjaganya.
 *  - **Yang disimpan per kandidat adalah teks dengan `{{link}}` BELUM diganti.**
 *    Lihat `KirimanKandidat` di skema.
 */

import { naskahScreeningWa, naskahTesWa } from './whatsapp';
import { PENANDA_LINK } from './naskah-undangan';

/**
 * `PRESCREENING` = prescreening lewat APLIKASI (tautan `/s/`).
 * `PRESCREENING_WA` = prescreening lewat WHATSAPP (20 Oktober 2026, siang):
 * teks bebas tulisan HRD, tanpa tautan; soalnya boleh ditulis langsung di
 * template ATAU disisipkan dari pustaka lewat `{{pertanyaan}}`.
 */
export type JenisKiriman = 'PRESCREENING' | 'PSIKOTES' | 'PENOLAKAN' | 'PRESCREENING_WA';
export type SaluranKiriman = 'EMAIL' | 'WHATSAPP';


export const LABEL_JENIS_KIRIMAN: Record<JenisKiriman, string> = {
  PRESCREENING: 'Prescreening',
  PSIKOTES: 'Undangan psikotes',
  PENOLAKAN: 'Penolakan',
  PRESCREENING_WA: 'Prescreening WhatsApp',
};

/** Penanda yang boleh dipakai. Diisi per kandidat saat dikirim. */
export const PENANDA_KIRIMAN = [
  { kunci: 'nama', keterangan: 'Nama kandidat' },
  { kunci: 'posisi', keterangan: 'Posisi yang dilamar' },
  { kunci: 'link', keterangan: 'Tautan untuk kandidat — wajib pada prescreening & psikotes' },
  { kunci: 'tenggat', keterangan: 'Batas tautan berlaku (tidak dipakai di undangan psikotes)' },
  {
    kunci: 'pertanyaan',
    keterangan: 'Soal dari pustaka prescreening lowongan, bernomor — opsional, hanya prescreening WhatsApp',
  },
  {
    kunci: 'sow',
    keterangan: 'Tautan SoW Google Docs dari Rincian lowongan — opsional, hanya prescreening WhatsApp',
  },
] as const;
export type KunciPenandaKiriman = (typeof PENANDA_KIRIMAN)[number]['kunci'];

/**
 * Penanda yang DIKENAL satu jenis kiriman — dipakai layar & pemeriksa.
 * Larangan yang lebih tajam (`{{link}}` di penolakan, `{{tenggat}}` di
 * psikotes) tetap di `periksaTemplateKiriman()` dengan kalimatnya sendiri.
 */
export function penandaUntuk(jenis: JenisKiriman): KunciPenandaKiriman[] {
  // {{sow}} hanya di sini (20 Oktober 2026): tautan SoW lowongan cuma dipakai
  // prescreening WhatsApp. Mode aplikasi membawa SoW-nya di dalam tautan /s/.
  if (jenis === 'PRESCREENING_WA') return ['nama', 'posisi', 'pertanyaan', 'sow'];
  return ['nama', 'posisi', 'link', 'tenggat'];
}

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
 * Kalimat yang WAJIB ada di undangan psikotes, apa adanya. Dibandingkan tanpa
 * peduli besar-kecil huruf — "Mohon tidak diteruskan" di awal kalimat sama
 * artinya dengan "mohon tidak diteruskan" di tengahnya.
 */
export const KALIMAT_TERKUNCI_PSIKOTES = [
  'Tautan berlaku sampai 24 jam kedepan',
  'mohon tidak diteruskan kepada orang lain',
] as const;

/**
 * Nama asli tes yang tidak boleh muncul di pesan ke kandidat. Kode dan nama
 * yang dicari orang bersama kata "kunci jawaban" — alasan yang sama dengan
 * penyamaran di `nama-tes.ts`.
 */
const NAMA_TES_TERLARANG = /\b(papi|kostick|disc|belbin|kraepelin|cfit|culture fair)\b/i;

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
}): string {
  // Tahap TIDAK ikut lagi untuk penolakan (21 Oktober 2026): templatenya sama
  // di tahap mana pun. Kolom `tahap` pada template lama yang terlanjur disimpan
  // per tahap tidak terbaca lagi — templatenya perlu disimpan ulang. Slotnya
  // tetap ada (kosong), jadi kunci jenis lain tidak berubah.
  return [t.jenis, t.saluran, '', t.positionId ?? ''].join('|');
}

/** Penanda yang dipakai sebuah teks, sesuai urutan kemunculannya. */
export function penandaKiriman(isi: string): string[] {
  return [...isi.matchAll(POLA_PENANDA)].map((m) => m[1]);
}

/**
 * Masalah pada template, dalam bahasa yang dibaca HRD. Kosong = boleh disimpan
 * dan boleh dikirim. Dipakai layar, saat simpan, DAN saat kirim.
 */
export function periksaTemplateKiriman(t: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  perihal: string | null;
  isi: string;
}): string[] {
  const masalah: string[] = [];
  const isi = t.isi.trim();
  if (isi === '') masalah.push('Isi pesannya kosong.');
  if (isi.length > BATAS_ISI_KIRIMAN) {
    masalah.push(`Pesannya terlalu panjang (${isi.length} huruf, maksimal ${BATAS_ISI_KIRIMAN}).`);
  }
  if (t.saluran === 'EMAIL') {
    const perihal = (t.perihal ?? '').trim();
    if (perihal === '') masalah.push('Perihal emailnya kosong.');
    if (perihal.length > BATAS_PERIHAL_KIRIMAN) {
      masalah.push(`Perihalnya terlalu panjang (maksimal ${BATAS_PERIHAL_KIRIMAN} huruf).`);
    }
  }

  const bolehDipakai = penandaUntuk(t.jenis);
  const dikenal = new Set<string>(bolehDipakai);
  const semua = [...penandaKiriman(isi), ...penandaKiriman(t.perihal ?? '')];
  const asing = [...new Set(semua.filter((k) => !dikenal.has(k)))];
  if (asing.length > 0) {
    masalah.push(
      `Penanda tidak dikenal: ${asing.map((k) => `{{${k}}}`).join(', ')}. ` +
        `Yang bisa dipakai: ${bolehDipakai.map((k) => `{{${k}}}`).join(', ')}.`,
    );
  }
  const sisa = isi.replace(POLA_PENANDA, '');
  if (sisa.includes('{{') || sisa.includes('}}')) {
    masalah.push('Ada tanda {{ atau }} yang tidak berpasangan.');
  }

  // Prescreening lewat WhatsApp (20 Oktober 2026, siang): WhatsApp saja, tanpa
  // tautan apa pun. `{{pertanyaan}}` OPSIONAL — HRD boleh menulis soalnya
  // langsung di template (keputusan HRD). Penanda yang tidak dikenal sudah
  // ditolak di atas, termasuk {{link}} dan {{tenggat}}.
  if (t.jenis === 'PRESCREENING_WA') {
    if (t.saluran !== 'WHATSAPP') masalah.push('Prescreening lewat WhatsApp hanya punya template WhatsApp.');
    return masalah;
  }

  if (t.jenis !== 'PENOLAKAN' && !isi.includes(PENANDA_LINK)) {
    masalah.push(
      `Wajib memuat ${PENANDA_LINK} — tanpa itu kandidat menerima pesan tanpa satu pun cara membuka tautannya.`,
    );
  }
  // Penolakan tidak boleh membawa tautan apa pun: tidak ada yang bisa dibuka.
  if (t.jenis === 'PENOLAKAN' && isi.includes(PENANDA_LINK)) {
    masalah.push(`Pesan penolakan tidak memuat ${PENANDA_LINK} — tidak ada tautan untuk kandidat ini.`);
  }

  if (t.jenis === 'PSIKOTES') {
    const kecil = isi.toLowerCase();
    for (const k of KALIMAT_TERKUNCI_PSIKOTES) {
      if (!kecil.includes(k.toLowerCase())) {
        masalah.push(`Kalimat terkunci tidak boleh diubah atau dibuang: “${k}”.`);
      }
    }
    if (penandaKiriman(isi).includes('tenggat')) {
      masalah.push(
        'Undangan psikotes tidak memakai {{tenggat}}. Pesannya selalu menyebut "24 jam" — tenggat sesungguhnya lebih panjang, dan menyebut keduanya membuat orang memilih yang lebih longgar.',
      );
    }
    if (/\b\d+\s*hari\b/i.test(isi)) {
      masalah.push('Undangan psikotes tidak boleh menyebut lamanya dalam hari — pesannya selalu "24 jam".');
    }
    if (NAMA_TES_TERLARANG.test(isi) || NAMA_TES_TERLARANG.test(t.perihal ?? '')) {
      masalah.push('Nama asli tes tidak boleh disebut di pesan ke kandidat — layar kandidat menyamarkannya.');
    }
  }
  return masalah;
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
export function isiTemplateKiriman(isi: string, data: DataKiriman): { teks: string; kosong: string[] } {
  const kosong = new Set<string>();
  const teks = isi
    .replace(POLA_PENANDA, (asli, kunci: string) => {
      const nilai = data[kunci as KunciPenandaKiriman];
      // Penanda yang tidak diisi pemanggil dibiarkan apa adanya — {{link}}
      // memang sengaja tidak diganti sampai tautannya terbit.
      if (nilai === undefined) return asli;
      if (nilai === null || nilai.trim() === '') {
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
 * (email); penolakan = isi surat `kirimPenolakan()`. Halaman pengelolaan
 * template yang akan menggantikan ini belum dibuat (keputusan HRD bagian 6).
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
        isi: naskahTesWa(penanda),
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
        perihal: adaSow ? 'SoW & Form Screening — Infarm' : 'Form Screening — Infarm',
        isi: naskahScreeningEmail({ ...penanda, berlakuSampai: '{{tenggat}}', adaNaskah: adaSow }),
      };
    }
    case 'PENOLAKAN':
      return {
        perihal: perihal('Pemberitahuan Hasil Seleksi — Infarm'),
        isi: naskahPenolakan({ nama: '{{nama}}' }),
      };
    case 'PRESCREENING_WA':
      // Hanya CONTOH AWAL di kotak template — bukan template umum. Pada mode
      // WhatsApp, lowongan tanpa template sendiri dianggap tanpa prescreening
      // (keputusan HRD), jadi contoh ini tidak pernah terkirim kecuali HRD
      // menyimpannya. Tautan SoW lewat {{sow}} — diambil dari Rincian lowongan
      // saat dikirim, bukan diketik di template (20 Oktober 2026).
      return { perihal: null, isi: CONTOH_PRESCREENING_WA };
  }
}

/**
 * Judul template prescreening WhatsApp yang dicatat saat WA dibuka — satu
 * penyusun untuk jendela kirim, antrean yang dilanjutkan, dan pop-up Catat
 * keputusan. Template tidak punya kolom judul; yang dicatat adalah tulisan
 * yang dibaca HRD.
 */
export function judulTemplatePrescreeningWa(lowongan: string | null, disunting: boolean): string {
  return `Prescreening WA — ${lowongan ?? 'tanpa lowongan'}${disunting ? ' (disunting untuk pengiriman ini)' : ''}`;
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
    return 'Lowongan ini belum punya template prescreening WhatsApp. Tulis templatenya lewat jendela kirim ("Perbarui template default lowongan ini"), atau di halaman Template pesan begitu tersedia.';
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
      ? 'Mohon luangkan waktu untuk mengisi beberapa pertanyaan singkat pada tautan berikut:'
      : 'Mohon luangkan waktu untuk membaca ketentuan kerja (SoW) dan mengisi beberapa pertanyaan singkat pada tautan berikut:',
    '',
    args.tautan,
    '',
    `Tautan berlaku sampai ${args.berlakuSampai} WIB.`,
    '',
    'Setelah jawaban Bapak/Ibu masuk, tim kami akan meninjaunya dan mengabari langkah selanjutnya lewat email ini.',
    '',
    'Tautan ini khusus untuk Bapak/Ibu, mohon tidak dibagikan.',
    '',
    'Apabila tautan tidak dapat dibuka, silakan balas email ini.',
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
 * Baris naskah yang dikunci, untuk ditampilkan abu bergembok di layar.
 * Hanya undangan psikotes yang punya baris terkunci.
 */
export function barisTerkunci(jenis: JenisKiriman, baris: string): 'DIKUNCI' | 'WAJIB_ADA' | null {
  if (baris.includes(PENANDA_LINK)) return jenis === 'PENOLAKAN' ? null : 'WAJIB_ADA';
  if (jenis !== 'PSIKOTES') return null;
  const kecil = baris.toLowerCase();
  return KALIMAT_TERKUNCI_PSIKOTES.some((k) => kecil.includes(k.toLowerCase())) ? 'DIKUNCI' : null;
}
