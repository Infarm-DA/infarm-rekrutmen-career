import type { TabLamaran } from './tahap';

/**
 * TABEL PAKEM Progress rekrutmen (9j — keputusan pemilik 5 November 2026).
 *
 * SATU kerangka kolom untuk SEMUA tab: berpindah tab, halaman, saringan, atau
 * saat data dimuat, yang berubah hanya ISI; garis kolom tidak bergeser. Murni
 * (tanpa React, tanpa database), dikunci `npm run cek:tahap`.
 *
 * Lebar dalam px (disetujui pemilik, 5 November 2026) untuk layar 1440px:
 * ruang tabel 1375px = 1440 − tepi halaman 2×24 − garis kartu 2 − ruang scrollbar
 * 15. Di layar yang lebih lebar HANYA Pelamar dan Posisi yang ikut melebar,
 * sama besar; di layar yang lebih sempit tabel digeser ke samping dengan
 * Centang + Pelamar menempel di kiri.
 *
 * Tindakan = tombol utama baris terpanjang "Pindahkan ke Interview" (184px pada
 * 14px/600, padding 14) + jarak 4 + tombol ⋯ 36 + tepi 2×12 = 248. Tombol
 * Offering "Catat jawaban penawaran" dipendekkan jadi "Catat jawaban" supaya
 * tidak jadi yang terpanjang; selisihnya (18px) diberikan ke Pelamar.
 * Mengganti tulisan tombol utama baris menjadi lebih panjang = periksa ulang
 * angka ini.
 */
export const KOLOM_PAKEM = [
  { kunci: 'pilih', lebar: 44, melebar: false },
  { kunci: 'pelamar', lebar: 214, melebar: true },
  { kunci: 'status', lebar: 246, melebar: false },
  { kunci: 'khusus', lebar: 186, melebar: false },
  { kunci: 'posisi', lebar: 140, melebar: true },
  { kunci: 'diterima', lebar: 152, melebar: false },
  { kunci: 'cv', lebar: 145, melebar: false },
  { kunci: 'tindakan', lebar: 248, melebar: false },
] as const;

export type KunciKolom = (typeof KOLOM_PAKEM)[number]['kunci'];

/** Jumlah lebar dasar — ruang tabel pada layar 1440px. */
export const LEBAR_DASAR = KOLOM_PAKEM.reduce((n, k) => n + k.lebar, 0);

/** Berapa kolom yang ikut melebar di layar > 1440 (sisa ruangnya dibagi rata). */
export const JUMLAH_MELEBAR = KOLOM_PAKEM.filter((k) => k.melebar).length;

/** Tinggi satu baris (px) dan baris bilah aksi massal yang selalu ada. */
export const TINGGI_BARIS = 78;
export const TINGGI_BILAH = 54;

/**
 * Lebar CSS satu kolom. Yang melebar memakai satuan kontainer (`cqw`) — panjang
 * murni, bukan persen — supaya `table-layout: fixed` tetap memakai angka ini apa
 * adanya: tambahan = (lebar kontainer − dasar) ÷ jumlah yang melebar, tidak
 * pernah negatif.
 */
export function lebarCss(k: { lebar: number; melebar: boolean }): string {
  if (!k.melebar) return `${k.lebar}px`;
  return `calc(${k.lebar}px + max(0px, (100cqw - ${LEBAR_DASAR}px) / ${JUMLAH_MELEBAR}))`;
}

/**
 * PENGECUALIAN TERTULIS atas tabel pakem (27 November 2026, keputusan pemilik): tab Lolos
 * CV TANPA kolom khusus "Prescreening" — isinya mengulang kolom Status (salurannya).
 * Lebar kolom yang dibuang (186px) dibagi: Status +86 (muat "Template prescreening belum
 * ada" di baris kedua) dan Posisi +100 (nama posisi tidak terpotong sependek di tab lain) —
 * putaran 2, 27 Nov 2026. Jumlahnya tetap, jadi lebar tabel tidak berubah. Yang unik dari
 * kolom itu (cara kirim "Template WA" / "Form" + tanggal & jam dikirim) ada di baris kedua
 * kolom Status (`susunStatus()`). Tab lain tidak berubah.
 */
export const TAB_TANPA_KHUSUS: readonly TabLamaran[] = ['LOLOS_CV', 'BELUM_SCREENING'];
/**
 * PENGECUALIAN KEDUA (8 Desember 2026, keputusan pemilik): tab yang lencana Status-nya
 * cuma mengulang nama tab TANPA kolom Status. Inbox juga tanpa kolom Sumber (asal lamaran
 * ada di Detail kandidat, tanggalnya di kolom Diterima). Peringatan kecil yang dulu di
 * Status (Cek nama, nomor sama, data berbeda) pindah ke strip di bawah barisnya. Lebar
 * yang dibuang dibagi ke kolom yang tersisa — jumlahnya tetap.
 */
export const TAB_TANPA_STATUS: readonly TabLamaran[] = ['BELUM_SCREENING', 'CADANGAN', 'MENGUNDURKAN_DIRI', 'TIDAK_LOLOS'];
const TAMBAH_TANPA_STATUS: Partial<Record<TabLamaran, Partial<Record<KunciKolom, number>>>> = {
  // Status 246 + Sumber 186 = 432. Pelamar tidak ditambah banyak: ia menempel saat digulir.
  BELUM_SCREENING: { pelamar: 106, posisi: 186, cv: 140 },
  CADANGAN: { pelamar: 82, khusus: 82, posisi: 82 },
  MENGUNDURKAN_DIRI: { pelamar: 82, khusus: 82, posisi: 82 },
  TIDAK_LOLOS: { pelamar: 82, khusus: 82, posisi: 82 },
};
const LEBAR_KHUSUS = KOLOM_PAKEM.find((k) => k.kunci === 'khusus')!.lebar;
/** Bagian kolom khusus yang diberikan ke Status; sisanya ke Posisi. */
export const TAMBAH_STATUS_TANPA_KHUSUS = 86;
export type KolomTabel = { kunci: KunciKolom; lebar: number; melebar: boolean };
export function kolomTab(tab: TabLamaran): readonly KolomTabel[] {
  if (TAB_TANPA_STATUS.includes(tab)) {
    return KOLOM_PAKEM.filter((k) => k.kunci !== 'status' && !(k.kunci === 'khusus' && TAB_TANPA_KHUSUS.includes(tab))).map((k) => ({
      ...k,
      lebar: k.lebar + (TAMBAH_TANPA_STATUS[tab]?.[k.kunci] ?? 0),
    }));
  }
  if (!TAB_TANPA_KHUSUS.includes(tab)) return KOLOM_PAKEM;
  return KOLOM_PAKEM.filter((k) => k.kunci !== 'khusus').map((k) =>
    k.kunci === 'status'
      ? { ...k, lebar: k.lebar + TAMBAH_STATUS_TANPA_KHUSUS }
      : k.kunci === 'posisi'
        ? { ...k, lebar: k.lebar + LEBAR_KHUSUS - TAMBAH_STATUS_TANPA_KHUSUS }
        : k,
  );
}
/** Tambahan lebar kolom Status tab ini (px) — untuk pembagi penanda Status. */
export function tambahLebarStatus(tab: TabLamaran): number {
  return TAB_TANPA_KHUSUS.includes(tab) ? TAMBAH_STATUS_TANPA_KHUSUS : 0;
}

/** Lebar tabel: tidak pernah kurang dari dasar (di bawahnya digeser ke samping). */
export const LEBAR_TABEL_CSS = `max(${LEBAR_DASAR}px, 100cqw)`;

/**
 * Judul kolom khusus tiap tab (disetujui pemilik 5 November 2026). Slot dan
 * lebarnya sama di setiap tab; isinya `isiKolomKhusus()`.
 */
export const JUDUL_KHUSUS: Record<TabLamaran, string> = {
  BELUM_SCREENING: 'Sumber',
  LOLOS_CV: 'Prescreening',
  PSIKOTES: 'Progres tes',
  TES_TEKNIS: 'Progres tes',
  INTERVIEW: 'Jadwal interview',
  OFFERING: 'Penawaran',
  BERGABUNG: 'Tanggal masuk',
  CADANGAN: 'Dicadangkan',
  MENGUNDURKAN_DIRI: 'Mundur',
  TIDAK_LOLOS: 'Alasan',
};

/**
 * Lewat mana link form dikirim, dari catatan kiriman (13 November 2026):
 * `email` = email TERKIRIM, `wa` = WhatsApp DIBUKA HRD, `antrean` = disiapkan di
 * antrean WA tapi belum dibuka.
 */
export type SaluranKirim = {
  email: boolean;
  wa: boolean;
  antrean: boolean;
  /** Email pernah dicoba tapi GAGAL, dan tidak ada yang terkirim. */
  emailGagal?: boolean;
};

/**
 * "Form · Email", "Form · WA", "Form · Email & WA", atau "Form" saja kalau
 * salurannya tidak tercatat (tidak ditebak). Antrean yang belum dibuka dihitung
 * WA — tujuannya memang WA; baris keduanya yang menyebut belum terkirim.
 */
export function sebutanForm(s: SaluranKirim | undefined): string {
  const wa = Boolean(s && (s.wa || s.antrean));
  if (s?.email && wa) return 'Form · Email & WA';
  if (s?.email) return 'Form · Email';
  if (wa) return 'Form · WA';
  if (s?.emailGagal) return 'Form · Email gagal';
  return 'Form';
}

/** Bahan kolom khusus satu baris — fakta mentah, tanggal sebagai ISO. */
export type BahanKolomKhusus = {
  sumber: string;
  subjek: string | null;
  diterimaPada: string;
  /**
   * `kanal` = BENTUK kirimannya: WHATSAPP = template WA (dijawab di WA),
   * APLIKASI = link form `/s/`. `saluran` = lewat mana link form itu dikirim.
   */
  prescreening: { kanal: 'WHATSAPP' | 'APLIKASI'; pada: string | null; saluran?: SaluranKirim } | null;
  tes: { selesai: number; total: number; linkDikirimPada: string | null; saluran?: SaluranKirim } | null;
  jadwal: { pada: string | null; jenis: string | null; lokasi: string | null } | null;
  penawaran: { status: string | null; dikirimPada: string | null; dijawabPada: string | null } | null;
  bergabung: { status: string | null; rencana: string | null; masuk: string | null } | null;
  tahapCadangan: string | null;
  cadanganPada: string | null;
  cadanganAlasan: string | null;
  tahapKeluar: string | null;
  keluarPada: string | null;
  keluarAlasan: string | null;
  /** Label alasan tidak lolos (golongan), sudah jadi kata. */
  alasan: string | null;
};

export type IsiKolomKhusus = {
  baris1: string;
  baris2: string | null;
  /** Teks lengkap saat disorot (subjek email, alasan, lokasi utuh). */
  sorot: string | null;
  /** Titik progres tes (selesai dari total) — hanya tab Psikotes. */
  titik: { selesai: number; total: number } | null;
};

const fmt = (iso: string, jam: boolean) =>
  new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(jam ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));

const tanggal = (iso: string | null) => (iso ? fmt(iso, false) : null);
const tanggalJam = (iso: string | null) => (iso ? fmt(iso, true) : null);

const PENAWARAN: Record<string, string> = {
  PREPARED: 'Disiapkan',
  SENT: 'Dikirim',
  ACCEPTED: 'Diterima kandidat',
  DECLINED: 'Ditolak kandidat',
  WITHDRAWN: 'Ditarik',
};

const BERGABUNG: Record<string, string> = {
  SCHEDULED: 'Rencana masuk',
  JOINED: 'Sudah masuk',
  NO_SHOW: 'Tidak datang',
  CANCELLED: 'Batal masuk',
};

/**
 * Isi kolom khusus satu baris menurut tabnya. `namaTab` = sebutan tab (dari
 * `tabLamaranLabel`, diteruskan supaya modul ini tidak menarik labels.ts).
 */
export function isiKolomKhusus(
  tab: TabLamaran,
  b: BahanKolomKhusus,
  namaTab: (t: string) => string,
): IsiKolomKhusus {
  const isi = (baris1: string, baris2: string | null = null, sorot: string | null = null): IsiKolomKhusus => ({
    baris1,
    baris2,
    sorot,
    titik: null,
  });
  switch (tab) {
    case 'BELUM_SCREENING':
      return isi(b.sumber, tanggal(b.diterimaPada), b.subjek);
    case 'LOLOS_CV': {
      // Baris 1 = CARA kirim (13 November 2026): "Template WA" atau "Form ·
      // Email / WA"; baris 2 = kapan. Status di kolom sebelah = tindakannya.
      const p = b.prescreening;
      if (!p || !p.pada) return isi('Belum dikirim');
      const cara = p.kanal === 'WHATSAPP' ? 'Template WA' : sebutanForm(p.saluran);
      const s = p.saluran;
      const belumSampai = p.kanal === 'APLIKASI' && s && s.antrean && !s.wa && !s.email;
      const kapan = belumSampai ? 'belum dikirim' : tanggalJam(p.pada);
      // #5: lewat WhatsApp yang tercatat hanya jam DIBUKA, bukan terkirim.
      const lewatWa = p.kanal === 'WHATSAPP' || Boolean(s && s.wa && !s.email);
      return isi(cara, kapan, `${cara} · ${belumSampai ? 'disiapkan di antrean WA, belum dikirim' : `${lewatWa ? 'dibuka' : 'dikirim'} ${tanggalJam(p.pada)}`}`);
    }
    case 'PSIKOTES':
    case 'TES_TEKNIS': {
      const t = b.tes;
      if (!t || t.total === 0) return isi('Link belum dikirim');
      return {
        // "1/1 tes selesai" (13 November 2026, permintaan user) — lebih ringkas.
        baris1: `${t.selesai}/${t.total} tes selesai`,
        // Baris 2 = titik progres + CARA kirim ("Form · Email / WA", 13 November
        // 2026) di SEMUA baris — tanpa catatan saluran tertulis "Form" saja (tidak
        // ditebak), bukan berganti jadi tanggal. Tanggal kirim ada di tooltip.
        baris2: sebutanForm(t.saluran),
        sorot: t.linkDikirimPada
          ? `${sebutanForm(t.saluran)} · ${sebutanForm(t.saluran) === 'Form · WA' ? 'dibuka' : 'dikirim'} ${tanggal(t.linkDikirimPada)}`
          : null,
        titik: { selesai: t.selesai, total: t.total },
      };
    }
    case 'INTERVIEW': {
      const j = b.jadwal;
      if (!j?.pada) return isi('—');
      // Jenis yang tidak tercatat TIDAK ditebak (jawaban benturan 4): lokasinya saja.
      const jenis = j.jenis === 'ONLINE' ? 'Online' : j.jenis === 'OFFLINE' ? 'Tatap muka' : null;
      const sub = [jenis, j.lokasi?.trim() || null].filter(Boolean).join(' · ') || null;
      return isi(`${tanggalJam(j.pada)} WIB`, sub, sub);
    }
    case 'OFFERING': {
      const p = b.penawaran;
      if (!p?.status) return isi('Belum disiapkan');
      const pada = p.status === 'SENT' ? p.dikirimPada : p.status === 'PREPARED' ? null : p.dijawabPada;
      return isi(PENAWARAN[p.status] ?? p.status, tanggal(pada));
    }
    case 'BERGABUNG': {
      const g = b.bergabung;
      if (!g?.status) return isi('Tanggal belum dicatat');
      const pada = g.status === 'JOINED' ? g.masuk : g.rencana;
      return isi(BERGABUNG[g.status] ?? g.status, tanggal(pada));
    }
    case 'CADANGAN':
      return isi(
        b.tahapCadangan ? `Di ${namaTab(b.tahapCadangan)}` : 'Tahap tidak tercatat',
        tanggal(b.cadanganPada),
        b.cadanganAlasan,
      );
    case 'MENGUNDURKAN_DIRI':
      return isi(
        b.tahapKeluar ? `Di ${namaTab(b.tahapKeluar)}` : 'Tahap tidak tercatat',
        tanggal(b.keluarPada),
        b.keluarAlasan,
      );
    case 'TIDAK_LOLOS': {
      const gugur = b.tahapKeluar ? `Gugur di ${namaTab(b.tahapKeluar)}` : 'Tahap tidak tercatat';
      const tgl = tanggal(b.keluarPada);
      return isi(b.alasan ?? 'Alasan tidak tercatat', tgl ? `${gugur} · ${tgl}` : gugur, b.keluarAlasan);
    }
  }
}
