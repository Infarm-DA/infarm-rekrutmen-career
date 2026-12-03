/**
 * Template pesan → Surat internal (3 Desember 2026; tampilan penyunting template
 * putaran 4, mockup `mockup-fitur-berikutnya/SuratInternalTemplate` &
 * `SuratInternalPenanda`). MURNI — dipakai mailer, layar Template pesan, route
 * penyimpan, dan `cek:surat`.
 *
 * Tiga surat yang TIDAK ke kandidat: jadwal interview untuk penilai & HRD,
 * pembatalan interview, dan hasil tes ke user. Bunyi BAWAAN = template di bawah,
 * yang dirender PERSIS sama byte demi byte dengan kalimat mailer.ts sebelum fitur
 * ini (dikunci `cek:surat` terhadap salinan beku fungsi lama di
 * `scripts/_surat-internal-lama.ts`). Template belum disimpan admin = bawaan.
 *
 * Penanda WAJIB (tombol kuning di "Sisipkan:") tidak boleh hilang; isinya disusun
 * kode — di situlah kalimat keamanan dikunci ("Mohon tidak diteruskan…", cara
 * membaca angka). Alasan kandidat keluar sengaja tidak punya penanda.
 *
 * ATURAN RENDER (satu-satunya): teks template apa adanya; setiap {{penanda}}
 * diganti isinya; baris yang HANYA berisi satu penanda yang isinya kosong dibuang
 * beserta satu baris kosong sesudahnya; spasi di ujung setiap baris dibuang.
 * {{jadwal_lama}} berisi baris baru di depannya ("\nJadwal sebelumnya: …."), jadi ia
 * selalu tampil di baris sendiri.
 *
 * TEBAL & MIRING: `*tebal*` / `_miring_` di surat internal sudah diubah jadi
 * `<strong>`/`<em>` oleh `suratHtml()` (pengurai yang sama dengan email kandidat),
 * dan dibuang dari bagian teks polos oleh `tanpaFormat()`. Tautan dilewati utuh
 * (`POLA_TAUTAN`), jadi garis bawah di dalam link tidak pernah dibaca sebagai miring.
 */

export const JENIS_SURAT_INTERNAL = ['JADWAL_INTERNAL', 'PEMBATALAN_INTERVIEW', 'HASIL_KE_USER'] as const;
export type JenisSuratInternal = (typeof JENIS_SURAT_INTERNAL)[number];

export function jenisSuratInternal(v: unknown): v is JenisSuratInternal {
  return typeof v === 'string' && (JENIS_SURAT_INTERNAL as readonly string[]).includes(v);
}

export type BidangSurat = 'perihal' | 'isi' | 'perihalBaru' | 'isiBaru' | 'perihalBerubah' | 'isiBerubah';

/** Isi template: bidang → teks. Jadwal = dua versi (baru/berubah), masing-masing perihal + isi LENGKAP. */
export type TemplateSurat = Partial<Record<BidangSurat, string>>;

export type KunciVersiSurat = 'baru' | 'berubah' | 'satu';
export type VersiSurat = { kunci: KunciVersiSurat; label: string; perihal: BidangSurat; isi: BidangSurat; penanda: string[] };

/**
 * Versi tiap surat: Jadwal punya saklar "Jadwal baru | Jadwal berubah" — setiap versi
 * perihal + isi lengkap sendiri, menggantikan 4 kotak perihal/pembuka + 1 isi.
 * Pembatalan & Hasil: satu versi. `penanda` = urutan tombol "Sisipkan:" (mockup).
 */
export const VERSI_SURAT: Record<JenisSuratInternal, VersiSurat[]> = {
  JADWAL_INTERNAL: [
    { kunci: 'baru', label: 'Jadwal baru', perihal: 'perihalBaru', isi: 'isiBaru', penanda: ['kandidat', 'kabar_kandidat', 'catatan', 'rincian', 'tautan_lembar'] },
    {
      kunci: 'berubah',
      label: 'Jadwal berubah',
      perihal: 'perihalBerubah',
      isi: 'isiBerubah',
      penanda: ['kandidat', 'kabar_kandidat', 'jadwal_lama', 'catatan', 'rincian', 'tautan_lembar'],
    },
  ],
  PEMBATALAN_INTERVIEW: [{ kunci: 'satu', label: 'Pembatalan interview', perihal: 'perihal', isi: 'isi', penanda: ['kandidat', 'rincian'] }],
  HASIL_KE_USER: [
    {
      kunci: 'satu',
      label: 'Hasil tes ke user',
      perihal: 'perihal',
      isi: 'isi',
      penanda: ['kandidat', 'nama_user', 'daftar_hasil', 'tautan', 'peringatan', 'kalimat_rahasia'],
    },
  ],
};

/** Lanjutan surat jadwal sesudah kalimat pembukanya — sama untuk kedua versi bawaan. */
const LANJUT_JADWAL = [
  '{{rincian}}',
  '',
  '{{catatan}}',
  '',
  '{{tautan_lembar}}',
  '',
  'Jadwalnya terlampir sebagai undangan kalender. Tambahkan ke kalender Anda lewat tombol di atas pesan ini.',
  '',
  'Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.',
].join('\n');

/**
 * BAWAAN = bunyi surat sebelum fitur ini. Isi jadwal = kalimat pembuka lama + baris
 * kosong + isi lama: aturan render bekerja per baris, jadi hasilnya sama byte demi byte
 * dengan pembuka & isi yang dulu dirender terpisah lalu digabung "\n\n" (`cek:surat`).
 */
export const BAWAAN_SURAT: Record<JenisSuratInternal, TemplateSurat> = {
  JADWAL_INTERNAL: {
    perihalBaru: 'Jadwal interview: {{kandidat}}',
    isiBaru: `Anda dijadwalkan mengikuti interview berikut. {{kabar_kandidat}}\n\n${LANJUT_JADWAL}`,
    perihalBerubah: 'Perubahan jadwal interview: {{kandidat}}',
    isiBerubah: `Jadwal interview berikut berubah. {{kabar_kandidat}} {{jadwal_lama}}\n\n${LANJUT_JADWAL}`,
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

/**
 * `keterangan` = tooltip tombol di "Sisipkan:". Penanda WAJIB membawa dua kalimat
 * pemeriksaan: `ada` ("{{x}} ada — …") dan `hilang` ("{{x}} hilang — …").
 */
export type Penanda = { kunci: string; wajib: boolean; keterangan: string; ada?: string; hilang?: string };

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
    {
      kunci: 'rincian',
      wajib: true,
      keterangan: 'wajib — Kandidat, Posisi, Hari & waktu, Durasi, Tempat, Pewawancara',
      ada: 'Kandidat, Posisi, Hari & waktu, Durasi, Tempat, Pewawancara disusun aplikasi.',
      hilang: 'tanpa penanda ini surat tidak memuat jadwal interview.',
    },
    {
      kunci: 'tautan_lembar',
      wajib: true,
      keterangan: 'wajib, isinya disusun aplikasi — tautan Lembar milik penilai itu + "Mohon tidak diteruskan kepada orang lain." (kotak HRD: tautan dashboard)',
      ada: 'tautan Lembar milik penilai + "Mohon tidak diteruskan kepada orang lain." (kotak HRD: tautan dashboard).',
      hilang: 'tanpa penanda ini penilai tidak menerima tautan Lembar.',
    },
  ],
  PEMBATALAN_INTERVIEW: [
    { kunci: 'kandidat', wajib: false, keterangan: 'nama kandidat' },
    {
      kunci: 'rincian',
      wajib: true,
      keterangan: 'wajib — Kandidat, Posisi, Jadwal semula, Tempat',
      ada: 'Kandidat, Posisi, Jadwal semula, Tempat disusun aplikasi.',
      hilang: 'tanpa penanda ini penerima tidak tahu interview mana yang dibatalkan.',
    },
  ],
  HASIL_KE_USER: [
    { kunci: 'kandidat', wajib: false, keterangan: 'nama kandidat' },
    { kunci: 'nama_user', wajib: false, keterangan: 'nama user penerima ("Bapak/Ibu" kalau kosong)' },
    {
      kunci: 'daftar_hasil',
      wajib: true,
      keterangan: 'wajib — "Berikut hasil tes kandidat … untuk posisi …:" + daftar bagian (atau "Ada hasil tambahan …" untuk kiriman susulan)',
      ada: '"Berikut hasil tes kandidat …" + daftar bagian disusun aplikasi (kiriman susulan: "Ada hasil tambahan …").',
      hilang: 'tanpa penanda ini user tidak tahu hasil apa yang dikirim.',
    },
    {
      kunci: 'tautan',
      wajib: true,
      keterangan: 'wajib — link /u, "bisa dibuka langsung tanpa login", dan masa berlakunya',
      ada: 'link /u, "bisa dibuka langsung tanpa login", dan masa berlakunya.',
      hilang: 'tanpa penanda ini user tidak menerima link hasil.',
    },
    {
      kunci: 'peringatan',
      wajib: true,
      keterangan: 'wajib, isinya disusun aplikasi — cara membaca angka (ipsatif, pengecualian CFIT)',
      ada: 'cara membaca angka (ipsatif, pengecualian CFIT) disusun aplikasi.',
      hilang: 'tanpa penanda ini cara membaca angka tidak ikut terkirim.',
    },
    {
      kunci: 'kalimat_rahasia',
      wajib: true,
      keterangan: 'wajib, isinya disusun aplikasi — "Link ini berisi data pribadi pelamar dan khusus untuk Bapak/Ibu. Mohon tidak diteruskan kepada orang lain."',
      ada: '"Link ini berisi data pribadi pelamar … Mohon tidak diteruskan kepada orang lain."',
      hilang: 'tanpa penanda ini kalimat "Mohon tidak diteruskan" tidak ikut terkirim.',
    },
  ],
};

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

export type PeriksaVersi = { tolak: string[]; terpenuhi: string[] };

/**
 * Pemeriksa template — SATU untuk layar & route. Per versi: `tolak` (baris merah,
 * Simpan mati) dan `terpenuhi` (✓ per penanda wajib). Ditolak: perihal/isi kosong,
 * perihal lebih dari satu baris, terlalu panjang, penanda tak dikenal / bukan milik
 * versi itu, penanda WAJIB hilang atau lebih dari sekali.
 */
export function periksaTemplateSurat(
  jenis: JenisSuratInternal,
  t: TemplateSurat,
): { ok: boolean; nilai: TemplateSurat; perVersi: Record<string, PeriksaVersi>; tolak: string[] } {
  const nilai: TemplateSurat = {};
  const perVersi: Record<string, PeriksaVersi> = {};
  const semua: string[] = [];
  const banyak = VERSI_SURAT[jenis].length > 1;
  for (const v of VERSI_SURAT[jenis]) {
    const tolak: string[] = [];
    const terpenuhi: string[] = [];
    const perihal = (t[v.perihal] ?? '').replace(/\r\n/g, '\n').trim();
    const isi = (t[v.isi] ?? '').replace(/\r\n/g, '\n').replace(/\s+$/, '');
    nilai[v.perihal] = perihal;
    nilai[v.isi] = isi;
    if (!perihal) tolak.push('Perihal email tidak boleh kosong.');
    else if (perihal.includes('\n')) tolak.push('Perihal email harus satu baris.');
    else if (perihal.length > BATAS_PERIHAL) tolak.push(`Perihal email paling panjang ${BATAS_PERIHAL} huruf.`);
    const asingPerihal = [...new Set([...perihal.matchAll(POLA)].map((m) => m[1]).filter((k) => k !== 'kandidat'))];
    if (asingPerihal.length) tolak.push(`Penanda ${asingPerihal.map((k) => `{{${k}}}`).join(', ')} tidak bisa dipakai di perihal.`);
    if (!isi.trim()) tolak.push('Isi surat tidak boleh kosong.');
    else if (isi.length > BATAS_ISI) tolak.push(`Isi surat paling panjang ${BATAS_ISI} huruf.`);
    const dipakai = [...isi.matchAll(POLA)].map((m) => m[1]);
    const asing = [...new Set(dipakai.filter((k) => !v.penanda.includes(k)))];
    if (asing.length) tolak.push(`Penanda ${asing.map((k) => `{{${k}}}`).join(', ')} tidak bisa dipakai di surat ini.`);
    for (const p of PENANDA_SURAT[jenis].filter((x) => x.wajib && v.penanda.includes(x.kunci))) {
      const n = dipakai.filter((k) => k === p.kunci).length;
      if (n === 0) tolak.push(`{{${p.kunci}}} hilang — ${p.hilang} Sisipkan lagi di tempatnya.`);
      else if (n > 1) tolak.push(`{{${p.kunci}}} dipakai lebih dari sekali — hapus salah satunya.`);
      else terpenuhi.push(`{{${p.kunci}}} ada — ${p.ada}`);
    }
    perVersi[v.kunci] = { tolak, terpenuhi };
    semua.push(...tolak.map((m) => (banyak ? `${v.label}: ${m}` : m)));
  }
  return { ok: semua.length === 0, nilai, perVersi, tolak: semua };
}

/** Isi kolom `template_kiriman.isi` (JSON) → template; rusak / tidak lolos pemeriksa → null (= bawaan). */
export function bacaTemplateSurat(jenis: JenisSuratInternal, isi: string | null | undefined): TemplateSurat | null {
  if (!isi) return null;
  try {
    const o = JSON.parse(isi) as Record<string, unknown>;
    const t: TemplateSurat = {};
    for (const v of VERSI_SURAT[jenis]) for (const k of [v.perihal, v.isi]) t[k] = typeof o[k] === 'string' ? (o[k] as string) : '';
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
  return {
    perihal: renderSurat((d.perubahan ? t.perihalBerubah : t.perihalBaru) ?? '', nilai),
    teks: renderSurat((d.perubahan ? t.isiBerubah : t.isiBaru) ?? '', nilai),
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
