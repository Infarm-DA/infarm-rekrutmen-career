/**
 * Template pesan → Surat internal (3 Desember 2026, mockup
 * `mockup-fitur-berikutnya/SuratJadwal`, `SuratBatal`, `SuratHasil`). MURNI —
 * dipakai mailer, layar Template pesan, route penyimpan, dan `cek:surat`.
 *
 * Tiga surat yang TIDAK ke kandidat: jadwal interview untuk penilai & HRD,
 * pembatalan interview, dan hasil tes ke user. Bunyi BAWAAN = template di bawah,
 * yang dirender PERSIS sama byte demi byte dengan kalimat mailer.ts sebelum fitur
 * ini (dikunci `cek:surat` terhadap salinan beku fungsi lama di
 * `scripts/_surat-internal-lama.ts`). Template belum disimpan admin = bawaan.
 *
 * Penanda HIJAU diisi aplikasi; penanda KUNING wajib (tidak boleh hilang) dan
 * isinya disusun kode — di situlah kalimat keamanan dikunci ("Mohon tidak
 * diteruskan…", cara membaca angka). Alasan kandidat keluar sengaja tidak punya
 * penanda.
 *
 * ATURAN RENDER (satu-satunya): teks template apa adanya; setiap {{penanda}}
 * diganti isinya; baris yang HANYA berisi satu penanda yang isinya kosong dibuang
 * beserta satu baris kosong sesudahnya; spasi di ujung setiap baris dibuang.
 * {{jadwal_lama}} berisi baris baru di depannya ("\nJadwal sebelumnya: …."), jadi ia
 * selalu tampil di baris sendiri.
 */

export const JENIS_SURAT_INTERNAL = ['JADWAL_INTERNAL', 'PEMBATALAN_INTERVIEW', 'HASIL_KE_USER'] as const;
export type JenisSuratInternal = (typeof JENIS_SURAT_INTERNAL)[number];

export function jenisSuratInternal(v: unknown): v is JenisSuratInternal {
  return typeof v === 'string' && (JENIS_SURAT_INTERNAL as readonly string[]).includes(v);
}

export type BidangSurat = 'perihal' | 'perihalBaru' | 'perihalBerubah' | 'pembukaBaru' | 'pembukaBerubah' | 'isi';

/** Isi template: bidang → teks. Jadwal punya 5 bidang, dua lainnya `perihal` + `isi`. */
export type TemplateSurat = Partial<Record<BidangSurat, string>>;

export const BIDANG: Record<JenisSuratInternal, { kunci: BidangSurat; label: string; baris: number }[]> = {
  JADWAL_INTERNAL: [
    { kunci: 'perihalBaru', label: 'Perihal — jadwal baru', baris: 1 },
    { kunci: 'perihalBerubah', label: 'Perihal — jadwal berubah', baris: 1 },
    { kunci: 'pembukaBaru', label: 'Kalimat pembuka — jadwal baru', baris: 2 },
    { kunci: 'pembukaBerubah', label: 'Kalimat pembuka — jadwal berubah', baris: 2 },
    { kunci: 'isi', label: 'Isi (sesudah kalimat pembuka)', baris: 10 },
  ],
  PEMBATALAN_INTERVIEW: [
    { kunci: 'perihal', label: 'Perihal', baris: 1 },
    { kunci: 'isi', label: 'Isi', baris: 6 },
  ],
  HASIL_KE_USER: [
    { kunci: 'perihal', label: 'Perihal', baris: 1 },
    { kunci: 'isi', label: 'Isi', baris: 14 },
  ],
};

export const BAWAAN_SURAT: Record<JenisSuratInternal, TemplateSurat> = {
  JADWAL_INTERNAL: {
    perihalBaru: 'Jadwal interview: {{kandidat}}',
    perihalBerubah: 'Perubahan jadwal interview: {{kandidat}}',
    pembukaBaru: 'Anda dijadwalkan mengikuti interview berikut. {{kabar_kandidat}}',
    pembukaBerubah: 'Jadwal interview berikut berubah. {{kabar_kandidat}} {{jadwal_lama}}',
    isi: [
      '{{rincian}}',
      '',
      '{{catatan}}',
      '',
      '{{tautan_lembar}}',
      '',
      'Jadwalnya terlampir sebagai undangan kalender. Tambahkan ke kalender Anda lewat tombol di atas pesan ini.',
      '',
      'Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.',
    ].join('\n'),
  },
  PEMBATALAN_INTERVIEW: {
    perihal: 'Interview dibatalkan: {{kandidat}}',
    isi: [
      'Interview berikut DIBATALKAN — kandidat tidak melanjutkan ke tahap ini.',
      '',
      '{{rincian}}',
      '',
      'Acaranya akan terhapus dari kalender Anda lewat berkas pembatalan terlampir. Tidak ada yang perlu Anda lakukan.',
    ].join('\n'),
  },
  HASIL_KE_USER: {
    perihal: 'Hasil Tes Kandidat: {{kandidat}} — Infarm',
    isi: [
      'Yth. {{nama_user}},',
      '',
      '{{daftar_hasil}}',
      '',
      '{{tautan}}',
      '',
      'Cara membaca angkanya (penting):',
      '',
      '{{peringatan}}',
      '',
      '{{kalimat_rahasia}}',
      '',
      'Hormat kami,',
      'Tim Rekrutmen Infarm',
    ].join('\n'),
  },
};

/** `terkunci` = isi penanda wajib yang memuat kalimat keamanan (legenda: "wajib, isinya terkunci"). */
export type Penanda = { kunci: string; wajib: boolean; terkunci?: boolean; keterangan: string };

/** Penanda per surat — urutan & kalimat = legenda mockup. Wajib = kuning (isinya terkunci). */
export const PENANDA_SURAT: Record<JenisSuratInternal, Penanda[]> = {
  JADWAL_INTERNAL: [
    { kunci: 'kandidat', wajib: false, keterangan: 'nama kandidat' },
    {
      kunci: 'kabar_kandidat',
      wajib: false,
      keterangan: 'diisi aplikasi: "Undangannya sudah dikirim ke kandidat." atau "Kandidat dikabari tim rekrutmen secara terpisah."',
    },
    { kunci: 'jadwal_lama', wajib: false, keterangan: '"Jadwal sebelumnya: …" (hanya surat perubahan)' },
    { kunci: 'catatan', wajib: false, keterangan: 'catatan jadwal, kosong kalau tidak ada' },
    { kunci: 'rincian', wajib: true, keterangan: 'Kandidat, Posisi, Hari & waktu, Durasi, Tempat, Pewawancara' },
    {
      kunci: 'tautan_lembar',
      wajib: true,
      terkunci: true,
      keterangan: 'tautan Lembar milik penilai itu + "Mohon tidak diteruskan kepada orang lain." (kotak HRD: tautan dashboard)',
    },
  ],
  PEMBATALAN_INTERVIEW: [
    { kunci: 'kandidat', wajib: false, keterangan: 'nama kandidat' },
    { kunci: 'rincian', wajib: true, keterangan: 'Kandidat, Posisi, Jadwal semula, Tempat' },
  ],
  HASIL_KE_USER: [
    { kunci: 'kandidat', wajib: false, keterangan: 'nama kandidat' },
    { kunci: 'nama_user', wajib: false, keterangan: 'nama user penerima ("Bapak/Ibu" kalau kosong)' },
    {
      kunci: 'daftar_hasil',
      wajib: true,
      keterangan: '"Berikut hasil tes kandidat … untuk posisi …:" + daftar bagian (atau "Ada hasil tambahan …" untuk kiriman susulan)',
    },
    { kunci: 'tautan', wajib: true, keterangan: 'link /u, "bisa dibuka langsung tanpa login", dan masa berlakunya' },
    { kunci: 'peringatan', wajib: true, terkunci: true, keterangan: 'cara membaca angka (ipsatif, pengecualian CFIT)' },
    {
      kunci: 'kalimat_rahasia',
      wajib: true,
      terkunci: true,
      keterangan: '"Link ini berisi data pribadi pelamar dan khusus untuk Bapak/Ibu. Mohon tidak diteruskan kepada orang lain."',
    },
  ],
};

/** Penanda yang boleh dipakai per bidang. Penanda wajib hanya di `isi`. */
function penandaBoleh(jenis: JenisSuratInternal, bidang: BidangSurat): string[] {
  if (bidang === 'perihal' || bidang === 'perihalBaru' || bidang === 'perihalBerubah') return ['kandidat'];
  if (bidang === 'pembukaBaru') return ['kandidat', 'kabar_kandidat'];
  if (bidang === 'pembukaBerubah') return ['kandidat', 'kabar_kandidat', 'jadwal_lama'];
  return PENANDA_SURAT[jenis].map((p) => p.kunci);
}

export const KALIMAT_RAHASIA = 'Link ini berisi data pribadi pelamar dan khusus untuk Bapak/Ibu. Mohon tidak diteruskan kepada orang lain.';
export const KALIMAT_LEMBAR =
  'Link ini bisa dibuka tanpa login dan khusus untuk Anda. Penilaian yang diisi lewat link ini tercatat atas nama Anda. Mohon tidak diteruskan kepada orang lain.';

const POLA = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** Render template — ATURAN di kepala berkas. */
export function renderSurat(template: string, nilai: Record<string, string>): string {
  const baris = template.replace(/\r\n/g, '\n').split('\n');
  const keluar: string[] = [];
  for (let i = 0; i < baris.length; i++) {
    const b = baris[i];
    const tunggal = /^\s*\{\{\s*([a-z_]+)\s*\}\}\s*$/.exec(b);
    if (tunggal && (nilai[tunggal[1]] ?? '') === '') {
      if (i + 1 < baris.length && baris[i + 1].trim() === '') i++;
      continue;
    }
    // Spasi ujung dipangkas HANYA dari teks template (bukan isi penanda): catatan HRD
    // dikirim apa adanya, seperti surat lama.
    let out = '';
    let akhirDariIsi = false;
    let dari = 0;
    for (const m of b.matchAll(POLA)) {
      const potong = b.slice(dari, m.index);
      out += potong;
      if (potong) akhirDariIsi = false;
      const v = nilai[m[1]] ?? '';
      if (v.startsWith('\n')) out = out.replace(/[ \t]+$/, '');
      out += v;
      if (v) akhirDariIsi = true;
      dari = (m.index ?? 0) + m[0].length;
    }
    const ekor = b.slice(dari);
    out += ekor;
    if (ekor) akhirDariIsi = false;
    keluar.push(akhirDariIsi ? out : out.replace(/[ \t]+$/, ''));
  }
  return keluar.join('\n');
}

export const BATAS_PERIHAL = 300;
export const BATAS_ISI = 6000;

/**
 * Pemeriksa template — SATU untuk layar & route. Ditolak: bidang kosong, terlalu
 * panjang, penanda tak dikenal / di bidang yang salah, penanda WAJIB hilang atau
 * lebih dari sekali.
 */
export function periksaTemplateSurat(jenis: JenisSuratInternal, t: TemplateSurat): { ok: true; nilai: TemplateSurat } | { ok: false; galat: Partial<Record<BidangSurat, string>> } {
  const galat: Partial<Record<BidangSurat, string>> = {};
  const nilai: TemplateSurat = {};
  for (const { kunci, label } of BIDANG[jenis]) {
    const isi = (t[kunci] ?? '').replace(/\r\n/g, '\n');
    const rapi = kunci === 'isi' ? isi.replace(/\s+$/, '') : isi.trim();
    nilai[kunci] = rapi;
    const perihal = kunci !== 'isi' && !kunci.startsWith('pembuka');
    if (!rapi) {
      galat[kunci] = `${label} tidak boleh kosong.`;
      continue;
    }
    if (perihal && rapi.includes('\n')) galat[kunci] = 'Perihal harus satu baris.';
    else if (rapi.length > (perihal ? BATAS_PERIHAL : BATAS_ISI)) galat[kunci] = `Paling panjang ${perihal ? BATAS_PERIHAL : BATAS_ISI} huruf.`;
    const boleh = penandaBoleh(jenis, kunci);
    const dipakai = [...rapi.matchAll(POLA)].map((m) => m[1]);
    const asing = [...new Set(dipakai.filter((k) => !boleh.includes(k)))];
    if (asing.length && !galat[kunci]) galat[kunci] = `Penanda ${asing.map((k) => `{{${k}}}`).join(', ')} tidak bisa dipakai di sini.`;
    if (kunci === 'isi' && !galat[kunci]) {
      for (const p of PENANDA_SURAT[jenis].filter((x) => x.wajib)) {
        const n = dipakai.filter((k) => k === p.kunci).length;
        if (n === 0) {
          galat[kunci] = `Penanda {{${p.kunci}}} wajib ada — isinya disusun aplikasi.`;
          break;
        }
        if (n > 1) {
          galat[kunci] = `Penanda {{${p.kunci}}} hanya boleh sekali.`;
          break;
        }
      }
    }
  }
  return Object.keys(galat).length ? { ok: false, galat } : { ok: true, nilai };
}

/** Isi kolom `template_kiriman.isi` (JSON) → template; rusak / tidak lolos pemeriksa → null (= bawaan). */
export function bacaTemplateSurat(jenis: JenisSuratInternal, isi: string | null | undefined): TemplateSurat | null {
  if (!isi) return null;
  try {
    const o = JSON.parse(isi) as Record<string, unknown>;
    const t: TemplateSurat = {};
    for (const { kunci } of BIDANG[jenis]) t[kunci] = typeof o[kunci] === 'string' ? (o[kunci] as string) : '';
    const p = periksaTemplateSurat(jenis, t);
    return p.ok ? p.nilai : null;
  } catch {
    return null;
  }
}

// ================================================================= penyusun

export type DataJadwal = {
  namaKandidat: string;
  posisi: string | null;
  /** `tulisWaktuWib(mulai)`. */
  waktu: string;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  catatan: string | null;
  perubahan: boolean;
  /** `tulisWaktuWib(jadwalLama)` atau null. */
  jadwalLama: string | null;
  keKandidat: boolean;
  /** Blok tautan penerima ini (Lembar / dashboard / kalimat), baris-baris TANPA baris kosong penutup. */
  tautan: string[];
};

export function susunSuratJadwal(d: DataJadwal, template: TemplateSurat | null): { perihal: string; teks: string } {
  const t = template ?? BAWAAN_SURAT.JADWAL_INTERNAL;
  const kabar = d.perubahan
    ? d.keKandidat
      ? 'Undangan dengan jadwal baru sudah dikirim ke kandidat.'
      : 'Tim rekrutmen mengabari kandidat secara terpisah.'
    : d.keKandidat
      ? 'Undangannya sudah dikirim ke kandidat.'
      : 'Kandidat dikabari tim rekrutmen secara terpisah.';
  const rincian = [
    `Kandidat: ${d.namaKandidat}`,
    ...(d.posisi ? [`Posisi: ${d.posisi}`] : []),
    '',
    `Hari & waktu: ${d.waktu}`,
    `Durasi: ${d.menit} menit`,
    ...(d.lokasi ? [`Tempat: ${d.lokasi}`] : []),
    ...(d.pewawancara ? [`Pewawancara: ${d.pewawancara}`] : []),
  ].join('\n');
  const nilai: Record<string, string> = {
    kandidat: d.namaKandidat,
    kabar_kandidat: kabar,
    jadwal_lama: d.perubahan && d.jadwalLama ? `\nJadwal sebelumnya: ${d.jadwalLama}.` : '',
    catatan: d.catatan ? `${d.keKandidat ? 'Catatan yang dikirim ke kandidat:' : 'Catatan:'}\n${d.catatan}` : '',
    rincian,
    tautan_lembar: d.tautan.join('\n'),
  };
  const pembuka = renderSurat((d.perubahan ? t.pembukaBerubah : t.pembukaBaru) ?? '', nilai);
  return {
    perihal: renderSurat((d.perubahan ? t.perihalBerubah : t.perihalBaru) ?? '', nilai),
    teks: `${pembuka}\n\n${renderSurat(t.isi ?? '', nilai)}`,
  };
}

export type DataBatal = { namaKandidat: string; posisi: string | null; waktu: string; lokasi: string | null };

export function susunSuratBatal(d: DataBatal, template: TemplateSurat | null): { perihal: string; teks: string } {
  const t = template ?? BAWAAN_SURAT.PEMBATALAN_INTERVIEW;
  const nilai: Record<string, string> = {
    kandidat: d.namaKandidat,
    rincian: [
      `Kandidat: ${d.namaKandidat}`,
      ...(d.posisi ? [`Posisi: ${d.posisi}`] : []),
      `Jadwal semula: ${d.waktu}`,
      ...(d.lokasi ? [`Tempat: ${d.lokasi}`] : []),
    ].join('\n'),
  };
  return { perihal: renderSurat(t.perihal ?? '', nilai), teks: renderSurat(t.isi ?? '', nilai) };
}

export type DataHasil = {
  namaUser: string | null;
  namaKandidat: string;
  posisi: string | null;
  link: string;
  /** Tanggal batas sudah ditulis ("Rabu, 2 Januari 2027 pukul 10.00"). */
  batas: string;
  ikutProses: boolean;
  bagian: string[];
  bagianBaru: string[];
  peringatan: string;
};

export function susunSuratHasil(d: DataHasil, template: TemplateSurat | null): { perihal: string; teks: string } {
  const t = template ?? BAWAAN_SURAT.HASIL_KE_USER;
  const posisi = d.posisi?.trim() ? ` untuk posisi ${d.posisi.trim()}` : '';
  const susulan = d.bagianBaru.length > 0 && d.bagianBaru.length < d.bagian.length;
  const nilai: Record<string, string> = {
    kandidat: d.namaKandidat,
    nama_user: d.namaUser?.trim() ? d.namaUser.trim() : 'Bapak/Ibu',
    daftar_hasil: [
      susulan ? `Ada hasil tambahan kandidat ${d.namaKandidat}${posisi}:` : `Berikut hasil tes kandidat ${d.namaKandidat}${posisi}:`,
      '',
      ...(susulan ? d.bagianBaru : d.bagian).map((b) => `- ${b}`),
    ].join('\n'),
    tautan: [
      susulan
        ? 'Linknya sama dengan sebelumnya, dan sekarang memuat semua hasil, termasuk yang lama:'
        : 'Silakan buka link berikut untuk membacanya:',
      '',
      d.link,
      '',
      'Link ini bisa dibuka langsung tanpa login.',
      '',
      d.ikutProses
        ? 'Link ini berlaku selama proses kandidat berjalan. Kalau ada hasil tahap berikutnya, kami kirimkan lagi lewat link yang sama.'
        : `Berlaku sampai ${d.batas} WIB. Kalau ada hasil tahap berikutnya, kami kirimkan lagi lewat link yang sama.`,
    ].join('\n'),
    peringatan: d.peringatan,
    kalimat_rahasia: KALIMAT_RAHASIA,
  };
  return { perihal: renderSurat(t.perihal ?? '', nilai), teks: renderSurat(t.isi ?? '', nilai) };
}

/** Kunci baris `template_kiriman.sasaran` untuk satu surat internal (umum, satu per jenis). */
export function sasaranSurat(jenis: JenisSuratInternal): string {
  return `SURAT_INTERNAL|${jenis}`;
}
