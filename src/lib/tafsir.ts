/**
 * TAFSIR berversi — kalimat tafsir dan aturan profil DISC (1 November 2026).
 * MURNI: tanpa database, tanpa env, tanpa `node:*` — dipakai importer, route,
 * layar (browser), dan `cek:tafsir`.
 *
 * Pasangan `norma.ts`: norma memegang ANGKA (rentang → skor/kategori, termasuk
 * butir tafsir PAPI per rentang yang sudah berversi sejak H5); berkas ini
 * memegang semua kalimat dan aturan lain yang dulu tersebar:
 *
 *   PAPI       nama/kelompok/keterangan/arti skor 20 faktor + deskripsi kelompok
 *              (dulu `dimension_references` + `TestDefinition.config.groups`)
 *   DISC       40 aturan penentuan No Profil + isi 40 profil
 *              (dulu `profile_rules` + `profile_references`)
 *   BELBIN     nama, kelebihan, kekurangan 9 peran (`dimension_references`)
 *   KRAEPELIN  `kraepelin-interpretasi.json` apa adanya (49 kombinasi + catatan)
 *   CFIT       `cfit-kategori.json` apa adanya (ambang, 8 kategori, catatan)
 *
 * SATU pembaca berkas (`bacaBerkasTafsir`), SATU pemeriksa (`periksaTafsir`),
 * SATU penulis berkas (`tulisBerkasTafsir`). Parser dipindah APA ADANYA dari
 * importer lama (`import-papi`, `import-belbin`, `import-disc-profiles`) —
 * hasil bacaannya harus sama persis dengan yang dulu masuk ke tabel.
 *
 * Isinya tetap dari dokumen HRD/psikolog. Layar hanya jalan masuk lain, bukan
 * izin mengarang — dan kalimat yang kosong untuk keadaan yang bisa terjadi
 * DITOLAK, bukan diisi apa pun.
 */

import { ProfileRuleError, parseRuleExpression, type Sign } from './scoring/profile-rules';
import { polaYangMemuat } from './kraepelin-pola';

export const KODE_TAFSIR = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN', 'CFIT'] as const;
export type KodeTafsir = (typeof KODE_TAFSIR)[number];

export function slugTafsir(k: KodeTafsir): string {
  return k.toLowerCase();
}
export function kodeTafsirDariSlug(s: string): KodeTafsir | null {
  const k = s.toUpperCase();
  return (KODE_TAFSIR as readonly string[]).includes(k) ? (k as KodeTafsir) : null;
}

/** Kode tafsir untuk satu definisi test — aturan yang sama dengan `kodeNormaUntukDef()`. */
export function kodeTafsirUntukDef(def: { code: string; scoringMethod: string }): KodeTafsir | null {
  if (def.code === 'PAPI' || def.code === 'DISC' || def.code === 'BELBIN') return def.code;
  if (def.scoringMethod === 'KRAEPELIN_GRID_ACCURACY') return 'KRAEPELIN';
  if (def.scoringMethod === 'CFIT_IQ' && def.code === 'CFIT') return 'CFIT';
  return null;
}

export type BerkasTafsir = { id: string; path: string; nama: string };

export const SPEK_TAFSIR: Record<KodeTafsir, { berkas: BerkasTafsir[] }> = {
  PAPI: { berkas: [{ id: 'FAKTOR', path: 'prisma/data/papi-factors.txt', nama: 'Keterangan 20 faktor' }] },
  DISC: {
    berkas: [
      { id: 'ATURAN', path: 'prisma/data/disc-profile-rules.json', nama: '40 aturan profil' },
      { id: 'PROFIL', path: 'prisma/data/disc-profiles.txt', nama: 'Isi 40 profil' },
    ],
  },
  BELBIN: { berkas: [{ id: 'PERAN', path: 'prisma/data/belbin-roles.txt', nama: 'Keterangan 9 peran' }] },
  KRAEPELIN: {
    berkas: [{ id: 'INTERPRETASI', path: 'prisma/data/kraepelin-interpretasi.json', nama: 'Interpretasi 49 kombinasi' }],
  },
  CFIT: { berkas: [{ id: 'KATEGORI', path: 'prisma/data/cfit-kategori.json', nama: 'Kategori & interpretasi IQ' }] },
};

export function namaBerkasTafsir(b: BerkasTafsir): string {
  return b.path.split('/').pop() ?? b.path;
}

/** Urutan tampil kedua puluh faktor PAPI, mengikuti pengelompokan lembar kerja. */
export const URUTAN_FAKTOR_PAPI = [
  'A', 'N', 'G', 'C', 'D', 'R', 'T', 'V', 'W', 'F', 'L', 'P', 'I', 'S', 'B', 'O', 'X', 'E', 'K', 'Z',
] as const;
export const PERAN_BELBIN = ['IM', 'CO', 'SH', 'PL', 'RI', 'ME', 'TW', 'CF', 'SP'] as const;
export const DIMENSI_DISC = ['D', 'I', 'S', 'C'] as const;
/** Jumlah aturan profil DISC — tetap; lewat layar hanya boleh DIUBAH (K-P5). */
export const JUMLAH_ATURAN_DISC = 40;
export const SKALA_KRAEPELIN = 7;

export const ASAL_TAFSIR = ['BERKAS_REPO', 'UBAH_KALIMAT', 'UBAH_ATURAN', 'UNGGAH'] as const;
export type AsalTafsir = (typeof ASAL_TAFSIR)[number];
/** Asal yang dibuat LEWAT LAYAR — perbedaannya dari berkas repo disengaja. */
export const ASAL_TAFSIR_LAYAR: readonly string[] = ['UBAH_KALIMAT', 'UBAH_ATURAN', 'UNGGAH'];

export function sebutanAsalTafsir(a: string | null): string {
  switch (a) {
    case 'BERKAS_REPO':
      return 'impor berkas';
    case 'UBAH_KALIMAT':
      return 'ubah kalimat';
    case 'UBAH_ATURAN':
      return 'ubah aturan profil';
    case 'UNGGAH':
      return 'unggah berkas';
    default:
      return '—';
  }
}

// ============================================================
// BENTUK ISI
// ============================================================

export type FaktorPapi = {
  kode: string;
  nama: string;
  kelompok: string;
  keterangan: string;
  artiRendah: string[];
  artiTinggi: string[];
};
export type IsiTafsirPapi = { kode: 'PAPI'; faktor: FaktorPapi[]; kelompok: { nama: string; deskripsi: string }[] };

export type PeranBelbin = { kode: string; nama: string; kelebihan: string[]; kekurangan: string[] };
export type IsiTafsirBelbin = { kode: 'BELBIN'; peran: PeranBelbin[] };

export type AturanDisc = { nomor: number; signs: Record<string, Sign>; order: [string, string][] };
export type ProfilDisc = {
  nomor: number;
  kodeDisc: string;
  personality: string;
  details: string[];
  profesi: string | null;
  deskripsi: string | null;
};
export type IsiTafsirDisc = { kode: 'DISC'; aturan: AturanDisc[]; profil: ProfilDisc[] };

export type KombinasiKraepelin = {
  ketelitian: number;
  kecepatan: number;
  judul: string;
  profilUmum: string;
  polaKerja: string;
  implikasi: string;
  rekomendasi: string;
};
export type IsiTafsirKraepelin = {
  kode: 'KRAEPELIN';
  sumber: string;
  catatan: string;
  tingkatKetelitian: { skor: number; sebutan: string }[];
  kombinasi: KombinasiKraepelin[];
  pengantarPola: string;
  ringkasanPola: { kombinasi: string; sebutan: string; interpretasi: string }[];
  halDihindari: string[];
};

export type KategoriIq = { batasBawah: number | null; rentang: string; label: string; interpretasi: string };
export type IsiTafsirCfit = { kode: 'CFIT'; sumber: string; ambang: number; kategori: KategoriIq[]; catatan: string[] };

export type IsiTafsir = IsiTafsirPapi | IsiTafsirBelbin | IsiTafsirDisc | IsiTafsirKraepelin | IsiTafsirCfit;

/** Bagian yang hanya dimiliki satu kode — dipakai layar yang bercabang per tes. */
export type IsiUntuk<K extends KodeTafsir> = Extract<IsiTafsir, { kode: K }>;

// ============================================================
// PEMBACA BERKAS — dipindah apa adanya dari importer lama
// ============================================================

export type HasilBacaTafsir = { isi: IsiTafsir | null; masalah: string[] };

function rapikanBaris(teks: string): string {
  return teks.replace(/^﻿/, '').replace(/\r\n/g, '\n');
}

/** "- butir" per baris, seperti `bullets()` importer. */
function butir(isi: string | null): string[] {
  if (!isi) return [];
  return isi
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('-'))
    .map((l) => l.replace(/^-\s*/, '').trim())
    .filter(Boolean);
}

function bacaPapi(teks: string): HasilBacaTafsir {
  const text = rapikanBaris(teks);
  const masalah: string[] = [];

  const kelompok: { nama: string; deskripsi: string }[] = [];
  const bagianKelompok = text.split(/^###\s*KELOMPOK\s*$/m)[1]?.split(/^###\s/m)[0] ?? '';
  for (const line of bagianKelompok.split('\n')) {
    const t = line.trim();
    if (!t || !t.includes('|')) continue;
    const [nama, ...sisa] = t.split('|');
    kelompok.push({ nama: nama.trim(), deskripsi: sisa.join('|').trim() });
  }

  const section = (chunk: string, heading: string): string => {
    const start = chunk.search(new RegExp(`^${heading}\\s*:`, 'm'));
    if (start === -1) return '';
    const after = chunk.slice(start).replace(new RegExp(`^${heading}\\s*:`), '');
    const next = after.search(/^[A-Z][A-Z ]+\s*:/m);
    return (next === -1 ? after : after.slice(0, next)).trim();
  };
  const paragraf = (chunk: string, heading: string) =>
    section(chunk, heading)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ');

  const bagianFaktor = text.split(/^###\s*FAKTOR\s*$/m)[1];
  if (bagianFaktor === undefined) masalah.push('Bagian "### FAKTOR" tidak ditemukan.');
  const faktor: FaktorPapi[] = [];
  for (const chunk of (bagianFaktor ?? '').split(/(?=^KODE\s*:)/m)) {
    const kode = chunk.match(/^KODE\s*:\s*(\S+)/m)?.[1]?.trim().toUpperCase() ?? '';
    if (!kode) continue;
    faktor.push({
      kode,
      nama: chunk.match(/^NAMA\s*:\s*(.+)$/m)?.[1]?.trim() ?? '',
      kelompok: chunk.match(/^KELOMPOK\s*:\s*(.+)$/m)?.[1]?.trim() ?? '',
      keterangan: paragraf(chunk, 'KETERANGAN'),
      artiRendah: butir(section(chunk, 'ARTI SKOR RENDAH')),
      artiTinggi: butir(section(chunk, 'ARTI SKOR TINGGI')),
    });
  }
  // Urutan tampil mengikuti lembar kerja, bukan urutan blok di berkas — sama
  // dengan `sortOrder` yang dulu ditulis importer.
  const urut = new Map<string, number>(URUTAN_FAKTOR_PAPI.map((f, i) => [f, i]));
  faktor.sort((a, b) => (urut.get(a.kode) ?? 99) - (urut.get(b.kode) ?? 99));
  return { isi: { kode: 'PAPI', faktor, kelompok }, masalah };
}

function bacaBelbin(teks: string): HasilBacaTafsir {
  const text = rapikanBaris(teks);
  const section = (chunk: string, heading: string): string | null => {
    const start = chunk.search(new RegExp(`^${heading}\\s*:`, 'im'));
    if (start === -1) return null;
    const after = chunk.slice(start).replace(new RegExp(`^${heading}\\s*:`, 'i'), '');
    const next = after.search(/^(KELEBIHAN|KEKURANGAN)\s*:/im);
    return (next === -1 ? after : after.slice(0, next)).replace(/={5,}/g, '').trim();
  };
  const peran: PeranBelbin[] = [];
  for (const chunk of text.split(/(?=KODE\s*:)/i).filter((c) => /KODE\s*:/i.test(c))) {
    const kode = chunk.match(/KODE\s*:\s*(\S+)/i)?.[1]?.trim().toUpperCase() ?? '';
    if (!kode) continue;
    peran.push({
      kode,
      nama: chunk.match(/PERAN\s*:\s*(.+)/i)?.[1]?.trim() ?? '',
      kelebihan: butir(section(chunk, 'KELEBIHAN')),
      kekurangan: butir(section(chunk, 'KEKURANGAN')),
    });
  }
  return { isi: { kode: 'BELBIN', peran }, masalah: [] };
}

function bacaAturanDisc(teks: string): { aturan: AturanDisc[]; masalah: string[] } {
  let raw: { rules?: Array<{ rule: unknown; signs: unknown; order: unknown }> };
  try {
    raw = JSON.parse(rapikanBaris(teks));
  } catch {
    return { aturan: [], masalah: ['Berkas aturan DISC bukan JSON yang sah.'] };
  }
  if (!Array.isArray(raw?.rules) || raw.rules.length === 0) {
    return { aturan: [], masalah: ['Berkas aturan DISC: kunci "rules" kosong atau bukan array.'] };
  }
  const masalah: string[] = [];
  const aturan: AturanDisc[] = [];
  for (const r of raw.rules) {
    if (!Number.isInteger(r.rule)) {
      masalah.push('Berkas aturan DISC: ada nomor rumus yang bukan bilangan bulat.');
      continue;
    }
    try {
      const e = parseRuleExpression({ signs: r.signs, order: r.order ?? [] }, r.rule as number);
      aturan.push({ nomor: r.rule as number, signs: e.signs, order: e.order });
    } catch (err) {
      masalah.push(err instanceof ProfileRuleError ? err.message : `Rumus ${String(r.rule)} tidak terbaca.`);
    }
  }
  return { aturan, masalah };
}

function bacaProfilDisc(teks: string): ProfilDisc[] {
  const text = rapikanBaris(teks);
  const section = (chunk: string, heading: string): string | null => {
    const start = chunk.search(new RegExp(`^${heading}\\s*:`, 'im'));
    if (start === -1) return null;
    const after = chunk.slice(start).replace(new RegExp(`^${heading}\\s*:`, 'i'), '');
    const next = after.search(/^(DETAILS|PROFESI YANG SESUAI|DESKRIPSI KEPRIBADIAN)\s*:/im);
    return (next === -1 ? after : after.slice(0, next)).replace(/={5,}/g, '').trim();
  };
  const bersih = (v: string | null): string | null => {
    if (!v) return null;
    const t = v.replace(/\n{3,}/g, '\n\n').trim();
    return t.length > 0 ? t : null;
  };
  const profil: ProfilDisc[] = [];
  for (const chunk of text.split(/(?=NO PROFIL\s*:)/i).filter((c) => /NO PROFIL\s*:/i.test(c))) {
    const nomor = Number(chunk.match(/NO PROFIL\s*:\s*(\d+)/i)?.[1]);
    if (!Number.isInteger(nomor)) continue;
    profil.push({
      nomor,
      kodeDisc: chunk.match(/KODE DISC\s*:\s*(.+)/i)?.[1]?.trim() ?? '',
      personality: chunk.match(/PERSONALITY\s*:\s*(.+)/i)?.[1]?.trim() ?? '',
      details: butir(section(chunk, 'DETAILS')),
      profesi: bersih(section(chunk, 'PROFESI YANG SESUAI')),
      deskripsi: bersih(section(chunk, 'DESKRIPSI KEPRIBADIAN')),
    });
  }
  return profil.sort((a, b) => a.nomor - b.nomor);
}

function bacaJson<K extends 'KRAEPELIN' | 'CFIT'>(kode: K, teks: string): HasilBacaTafsir {
  try {
    const data = JSON.parse(rapikanBaris(teks)) as Record<string, unknown>;
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return { isi: null, masalah: ['Isi berkas bukan objek JSON.'] };
    }
    return { isi: { ...data, kode } as unknown as IsiTafsir, masalah: [] };
  } catch {
    return { isi: null, masalah: ['Berkas bukan JSON yang sah.'] };
  }
}

/**
 * Membaca berkas tafsir (format SAMA dengan `prisma/data/`). `teks` diberi per
 * id berkas. DISC boleh satu berkas saja — yang tidak diberikan disalin dari
 * `cadangan` (versi berlaku), aturan yang sama dengan unggah norma DISC.
 */
export function bacaBerkasTafsir(
  kode: KodeTafsir,
  teks: Readonly<Record<string, string | undefined>>,
  cadangan: IsiTafsir | null = null,
): HasilBacaTafsir {
  const [utama] = SPEK_TAFSIR[kode].berkas;
  if (kode === 'DISC') {
    const lama = cadangan?.kode === 'DISC' ? cadangan : null;
    const tAturan = teks.ATURAN;
    const tProfil = teks.PROFIL;
    if (tAturan === undefined && tProfil === undefined) return { isi: null, masalah: ['Belum ada berkas yang dipilih.'] };
    let aturan = lama?.aturan ?? [];
    const masalah: string[] = [];
    if (tAturan !== undefined) {
      const h = bacaAturanDisc(tAturan);
      aturan = h.aturan;
      masalah.push(...h.masalah);
    } else if (!lama) masalah.push('Berkas aturan belum dipilih, dan belum ada versi berlaku untuk disalin.');
    let profil = lama?.profil ?? [];
    if (tProfil !== undefined) profil = bacaProfilDisc(tProfil);
    else if (!lama) masalah.push('Berkas profil belum dipilih, dan belum ada versi berlaku untuk disalin.');
    return { isi: { kode: 'DISC', aturan, profil }, masalah };
  }
  const t = teks[utama.id];
  if (t === undefined) return { isi: null, masalah: ['Belum ada berkas yang dipilih.'] };
  if (kode === 'PAPI') return bacaPapi(t);
  if (kode === 'BELBIN') return bacaBelbin(t);
  return bacaJson(kode, t);
}

// ============================================================
// PENULIS BERKAS — kebalikan pembaca; berkas bernama sama dengan di repo
// ============================================================

const GARIS = '='.repeat(50);

export function tulisBerkasTafsir(isi: IsiTafsir, catatan: readonly string[] = []): { id: string; nama: string; teks: string }[] {
  const kepala = catatan.length > 0 ? catatan.join('\n') + '\n\n' : '';
  const satu = (id: string, teks: string) => {
    const b = SPEK_TAFSIR[isi.kode].berkas.find((x) => x.id === id)!;
    return { id, nama: namaBerkasTafsir(b), teks };
  };
  switch (isi.kode) {
    case 'PAPI': {
      const baris: string[] = [kepala + 'Keterangan 20 faktor PAPI Kostick.', '', '### KELOMPOK', ''];
      for (const k of isi.kelompok) baris.push(`${k.nama} | ${k.deskripsi}`);
      baris.push('', '### FAKTOR', '');
      for (const f of isi.faktor) {
        baris.push(`KODE: ${f.kode}`, `NAMA: ${f.nama}`, `KELOMPOK: ${f.kelompok}`, 'KETERANGAN:', f.keterangan);
        baris.push('ARTI SKOR RENDAH:', ...f.artiRendah.map((x) => `- ${x}`));
        baris.push('ARTI SKOR TINGGI:', ...f.artiTinggi.map((x) => `- ${x}`), '');
      }
      return [satu('FAKTOR', baris.join('\n'))];
    }
    case 'BELBIN': {
      const baris: string[] = [kepala + 'KETERANGAN PERAN BELBIN', ''];
      for (const p of isi.peran) {
        baris.push(GARIS, `KODE : ${p.kode}`, `PERAN : ${p.nama}`, GARIS, '');
        baris.push('KELEBIHAN:', ...p.kelebihan.map((x) => `- ${x}`), '');
        baris.push('KEKURANGAN:', ...p.kekurangan.map((x) => `- ${x}`), '');
      }
      return [satu('PERAN', baris.join('\n'))];
    }
    case 'DISC': {
      const aturan = {
        _keterangan: [
          ...catatan,
          'Aturan penentuan No Profil DISC. Dievaluasi berurutan terhadap SKOR STANDAR satu line; nomor pertama yang bernilai benar menjadi No Profil.',
          'signs = syarat tanda tiap dimensi; order = pasangan [kiri, kanan] yang berarti kiri >= kanan.',
        ],
        rules: isi.aturan.map((a) => ({ rule: a.nomor, signs: a.signs, order: a.order })),
      };
      const baris: string[] = [kepala + 'RUJUKAN PROFIL DISC', ''];
      for (const p of isi.profil) {
        baris.push(GARIS, `NO PROFIL : ${p.nomor}`, `KODE DISC : ${p.kodeDisc}`, `PERSONALITY : ${p.personality}`, GARIS, '');
        baris.push('DETAILS:', ...p.details.map((x) => `- ${x}`), '');
        baris.push('PROFESI YANG SESUAI:', p.profesi ?? '', '');
        baris.push('DESKRIPSI KEPRIBADIAN:', p.deskripsi ?? '', '');
      }
      return [satu('ATURAN', JSON.stringify(aturan, null, 2) + '\n'), satu('PROFIL', baris.join('\n'))];
    }
    case 'KRAEPELIN':
    case 'CFIT': {
      const { kode, ...data } = isi;
      return [satu(kode === 'KRAEPELIN' ? 'INTERPRETASI' : 'KATEGORI', JSON.stringify(data, null, 2) + '\n')];
    }
  }
}

// ============================================================
// SIDIK & PERBANDINGAN
// ============================================================

function stabil(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stabil);
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.keys(v as Record<string, unknown>)
        .sort()
        .map((k) => [k, stabil((v as Record<string, unknown>)[k])]),
    );
  }
  return v;
}

/** Bentuk baku untuk sidik — urutan kunci objek tidak ikut menentukan. */
export function teksBakuTafsir(isi: IsiTafsir): string {
  return JSON.stringify(stabil(isi));
}

export type PerubahanTafsir = { letak: string; semula: string; menjadi: string };

/** Nama tiap elemen daftar — supaya letak terbaca "Faktor A · keterangan", bukan indeks. */
function namaElemen(kunci: string, el: unknown, i: number): string {
  const o = (el ?? {}) as Record<string, unknown>;
  if (kunci === 'faktor') return `Faktor ${String(o.kode)}`;
  if (kunci === 'peran') return `Peran ${String(o.kode)}`;
  if (kunci === 'aturan') return `Aturan ${String(o.nomor)}`;
  if (kunci === 'profil') return `Profil ${String(o.nomor)}`;
  if (kunci === 'kombinasi') return `Ketelitian ${String(o.ketelitian)} × Kecepatan ${String(o.kecepatan)}`;
  if (kunci === 'kelompok') return `Kelompok ${String(o.nama ?? i + 1)}`;
  if (kunci === 'kategori') return `Kategori ${i + 1}`;
  return `${kunci} ${i + 1}`;
}

function ratakan(v: unknown, letak: string, keluar: Map<string, string>) {
  if (Array.isArray(v) && v.every((x) => typeof x !== 'object' || x === null)) {
    keluar.set(letak, v.map((x) => String(x)).join(' | '));
    return;
  }
  if (Array.isArray(v)) {
    const kunci = letak.split(' · ').pop() ?? '';
    v.forEach((el, i) => ratakan(el, `${letak ? letak.slice(0, -kunci.length) : ''}${namaElemen(kunci, el, i)}`, keluar));
    return;
  }
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (k === 'kode' && letak === '') continue;
      ratakan(x, letak ? `${letak} · ${k}` : k, keluar);
    }
    return;
  }
  keluar.set(letak, v === null || v === undefined ? '' : String(v));
}

export function bandingkanTafsir(lama: IsiTafsir, baru: IsiTafsir): PerubahanTafsir[] {
  const a = new Map<string, string>();
  const b = new Map<string, string>();
  ratakan(lama, '', a);
  ratakan(baru, '', b);
  const hasil: PerubahanTafsir[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(k) ?? '';
    const y = b.get(k) ?? '';
    if (x !== y) hasil.push({ letak: k, semula: x, menjadi: y });
  }
  return hasil;
}

// ============================================================
// PEMERIKSA
// ============================================================

export const BATAS_TEKS_TAFSIR = 8000;

const kosong = (s: unknown) => typeof s !== 'string' || s.trim() === '';
const terlaluPanjang = (s: unknown) => typeof s === 'string' && s.length > BATAS_TEKS_TAFSIR;
const daftarTeks = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/**
 * Pemeriksa SATU-SATUNYA untuk isi tafsir — importer, route, dan layar.
 *
 * `masalah` menolak penyimpanan. Yang dijaga: jumlah & kode tetap, dan
 * KALIMAT KOSONG untuk keadaan yang bisa terjadi (setiap faktor/peran/profil/
 * kombinasi/kategori memang bisa muncul sebagai hasil seseorang). Juga: isi
 * harus bisa ditulis kembali sebagai berkas repo lalu terbaca sama persis —
 * kalimat yang diawali "NAMA:" di tengah keterangan PAPI, misalnya, akan
 * terpotong saat berkasnya diimpor ulang.
 *
 * Aturan DISC yang bentrok / kehilangan cakupan diperiksa terpisah di
 * `disc-aturan.ts`, karena butuh norma untuk menyusun kombinasi skor.
 */
export function periksaTafsir(isi: IsiTafsir): { masalah: string[]; peringatan: string[] } {
  // Isi datang juga dari browser dan dari berkas unggahan: bentuk yang tidak
  // dikenal ditolak dengan kalimat, bukan membuat route gagal.
  try {
    return periksaIsi(isi);
  } catch {
    return { masalah: ['Bentuk isi tafsir tidak dikenal — periksa berkas atau isiannya.'], peringatan: [] };
  }
}

function periksaIsi(isi: IsiTafsir): { masalah: string[]; peringatan: string[] } {
  if (!isi || !(KODE_TAFSIR as readonly string[]).includes((isi as { kode?: string }).kode ?? '')) {
    return { masalah: ['Kode tes pada isi tafsir tidak dikenal.'], peringatan: [] };
  }
  const masalah: string[] = [];
  const peringatan: string[] = [];
  const teksWajib = (letak: string, s: unknown) => {
    if (kosong(s)) masalah.push(`${letak} kosong.`);
    else if (terlaluPanjang(s)) masalah.push(`${letak} lebih dari ${BATAS_TEKS_TAFSIR} huruf.`);
  };
  const daftarWajib = (letak: string, v: unknown) => {
    if (!daftarTeks(v) || v.length === 0) masalah.push(`${letak} kosong.`);
    else if (v.some(kosong)) masalah.push(`${letak} memuat butir kosong.`);
    else if (v.some(terlaluPanjang)) masalah.push(`${letak} memuat butir lebih dari ${BATAS_TEKS_TAFSIR} huruf.`);
  };

  switch (isi.kode) {
    case 'PAPI': {
      const kodeAda = isi.faktor.map((f) => f.kode);
      const kurang = URUTAN_FAKTOR_PAPI.filter((f) => !kodeAda.includes(f));
      const asing = kodeAda.filter((k) => !(URUTAN_FAKTOR_PAPI as readonly string[]).includes(k));
      if (kurang.length) masalah.push(`Faktor tanpa keterangan: ${kurang.join(', ')}.`);
      if (asing.length) masalah.push(`Faktor tidak dikenal: ${asing.join(', ')}.`);
      if (new Set(kodeAda).size !== kodeAda.length) masalah.push('Ada faktor yang muncul lebih dari sekali.');
      const namaKelompok = isi.kelompok.map((k) => k.nama.trim());
      if (isi.kelompok.length === 0) masalah.push('Daftar kelompok kosong.');
      if (new Set(namaKelompok).size !== namaKelompok.length) masalah.push('Ada nama kelompok yang kembar.');
      isi.kelompok.forEach((k, i) => {
        teksWajib(`Kelompok ${i + 1}: nama`, k.nama);
        teksWajib(`Kelompok ${k.nama || i + 1}: penjelasan`, k.deskripsi);
        if (k.nama.includes('|')) masalah.push(`Kelompok ${k.nama}: nama tidak boleh memuat "|".`);
      });
      for (const f of isi.faktor) {
        teksWajib(`Faktor ${f.kode}: nama`, f.nama);
        teksWajib(`Faktor ${f.kode}: kelompok`, f.kelompok);
        teksWajib(`Faktor ${f.kode}: keterangan`, f.keterangan);
        daftarWajib(`Faktor ${f.kode}: arti skor rendah`, f.artiRendah);
        daftarWajib(`Faktor ${f.kode}: arti skor tinggi`, f.artiTinggi);
        if (f.kelompok && !namaKelompok.includes(f.kelompok.trim())) {
          masalah.push(`Faktor ${f.kode}: kelompok "${f.kelompok}" tidak ada di daftar kelompok.`);
        }
      }
      const terpakai = new Set(isi.faktor.map((f) => f.kelompok.trim()));
      for (const k of namaKelompok) if (!terpakai.has(k)) peringatan.push(`Kelompok "${k}" tidak dipakai faktor mana pun.`);
      break;
    }
    case 'BELBIN': {
      const kodeAda = isi.peran.map((p) => p.kode);
      const kurang = PERAN_BELBIN.filter((r) => !kodeAda.includes(r));
      const asing = kodeAda.filter((k) => !(PERAN_BELBIN as readonly string[]).includes(k));
      if (kurang.length) masalah.push(`Peran tanpa keterangan: ${kurang.join(', ')}.`);
      if (asing.length) masalah.push(`Peran tidak dikenal: ${asing.join(', ')}.`);
      if (new Set(kodeAda).size !== kodeAda.length) masalah.push('Ada peran yang muncul lebih dari sekali.');
      for (const p of isi.peran) {
        teksWajib(`Peran ${p.kode}: nama`, p.nama);
        daftarWajib(`Peran ${p.kode}: kelebihan`, p.kelebihan);
        daftarWajib(`Peran ${p.kode}: kekurangan`, p.kekurangan);
      }
      break;
    }
    case 'DISC': {
      if (isi.aturan.length !== JUMLAH_ATURAN_DISC) {
        masalah.push(`Aturan profil harus tepat ${JUMLAH_ATURAN_DISC} — ditemukan ${isi.aturan.length}.`);
      }
      isi.aturan.forEach((a, i) => {
        if (a.nomor !== i + 1) masalah.push(`Nomor aturan harus urut 1..${JUMLAH_ATURAN_DISC} — masalah di aturan ${a.nomor}.`);
        const dims = Object.keys(a.signs).sort().join(',');
        if (dims !== [...DIMENSI_DISC].sort().join(',')) masalah.push(`Aturan ${a.nomor}: tanda wajib untuk D, I, S, dan C.`);
        for (const v of Object.values(a.signs)) {
          if (v !== '>0' && v !== '<=0') masalah.push(`Aturan ${a.nomor}: tanda "${String(v)}" tidak dikenal.`);
        }
        for (const [k, n] of a.order) {
          if (!(DIMENSI_DISC as readonly string[]).includes(k) || !(DIMENSI_DISC as readonly string[]).includes(n) || k === n) {
            masalah.push(`Aturan ${a.nomor}: syarat urutan "${k} ≥ ${n}" tidak sah.`);
          }
        }
      });
      const nomorProfil = isi.profil.map((p) => p.nomor);
      const tanpa = isi.aturan.filter((a) => !nomorProfil.includes(a.nomor)).map((a) => a.nomor);
      if (tanpa.length) masalah.push(`Aturan tanpa isi profil: No ${tanpa.join(', ')}.`);
      const lebih = nomorProfil.filter((n) => !isi.aturan.some((a) => a.nomor === n));
      if (lebih.length) masalah.push(`Profil tanpa aturan: No ${lebih.join(', ')}.`);
      if (new Set(nomorProfil).size !== nomorProfil.length) masalah.push('Ada nomor profil yang muncul lebih dari sekali.');
      for (const p of isi.profil) {
        teksWajib(`Profil ${p.nomor}: kode DISC`, p.kodeDisc);
        teksWajib(`Profil ${p.nomor}: nama profil (personality)`, p.personality);
        daftarWajib(`Profil ${p.nomor}: details`, p.details);
        teksWajib(`Profil ${p.nomor}: deskripsi kepribadian`, p.deskripsi);
        if (p.profesi !== null && terlaluPanjang(p.profesi)) masalah.push(`Profil ${p.nomor}: profesi terlalu panjang.`);
      }
      break;
    }
    case 'KRAEPELIN': {
      teksWajib('Catatan penting', isi.catatan);
      if (!Array.isArray(isi.kombinasi)) {
        masalah.push('Daftar kombinasi tidak ada.');
        break;
      }
      for (let k = 1; k <= SKALA_KRAEPELIN; k++) {
        for (let c = 1; c <= SKALA_KRAEPELIN; c++) {
          const ada = isi.kombinasi.filter((x) => x.ketelitian === k && x.kecepatan === c);
          if (ada.length === 0) masalah.push(`Kombinasi Ketelitian ${k} × Kecepatan ${c} tidak ada.`);
          if (ada.length > 1) masalah.push(`Kombinasi Ketelitian ${k} × Kecepatan ${c} muncul ${ada.length} kali.`);
        }
      }
      if (isi.kombinasi.length !== SKALA_KRAEPELIN ** 2) {
        masalah.push(`Kombinasi harus tepat ${SKALA_KRAEPELIN ** 2} — ditemukan ${isi.kombinasi.length}.`);
      }
      for (const x of isi.kombinasi) {
        const l = `Ketelitian ${x.ketelitian} × Kecepatan ${x.kecepatan}`;
        teksWajib(`${l}: judul`, x.judul);
        teksWajib(`${l}: profil umum`, x.profilUmum);
        teksWajib(`${l}: pola kerja`, x.polaKerja);
        teksWajib(`${l}: implikasi`, x.implikasi);
        teksWajib(`${l}: rekomendasi`, x.rekomendasi);
      }
      if (!Array.isArray(isi.ringkasanPola) || !daftarTeks(isi.halDihindari) || !Array.isArray(isi.tingkatKetelitian)) {
        masalah.push('Bagian ringkasan pola / hal dihindari / tingkat ketelitian tidak berbentuk daftar.');
      } else {
        // 9 pola & 4 hal (M3b): kalimatnya boleh disunting, tapi tidak boleh
        // kosong, dan tiap kombinasi harus jatuh ke TEPAT satu pola — pencocok
        // yang sama dengan kartu hasil (`polaYangMemuat`).
        isi.ringkasanPola.forEach((p, i) => {
          teksWajib(`Pola ${i + 1}: sebutan`, p.sebutan);
          teksWajib(`Pola ${i + 1}: interpretasi`, p.interpretasi);
        });
        isi.halDihindari.forEach((h, i) => teksWajib(`Hal yang dihindari ${i + 1}`, h));
        if (isi.ringkasanPola.length > 0) {
          for (const x of isi.kombinasi) {
            const n = polaYangMemuat(x.ketelitian, x.kecepatan, isi.ringkasanPola).length;
            if (n !== 1) {
              masalah.push(`Ketelitian ${x.ketelitian} × Kecepatan ${x.kecepatan} masuk ${n} pola — harus tepat satu.`);
            }
          }
        }
      }
      break;
    }
    case 'CFIT': {
      if (!Number.isInteger(isi.ambang) || isi.ambang < 1 || isi.ambang > 300) masalah.push('Ambang harus bilangan bulat 1–300.');
      if (!Array.isArray(isi.kategori) || isi.kategori.length === 0) {
        masalah.push('Daftar kategori kosong.');
        break;
      }
      isi.kategori.forEach((k, i) => {
        const l = `Kategori ${i + 1}`;
        const terakhir = i === isi.kategori.length - 1;
        if (terakhir && k.batasBawah !== null) masalah.push(`${l}: kategori terbawah harus tanpa batas bawah (menampung semua sisanya).`);
        if (!terakhir && (typeof k.batasBawah !== 'number' || !Number.isFinite(k.batasBawah))) {
          masalah.push(`${l}: batas bawah wajib angka.`);
        }
        const sebelum = isi.kategori[i - 1]?.batasBawah;
        if (i > 0 && typeof k.batasBawah === 'number' && typeof sebelum === 'number' && !(k.batasBawah < sebelum)) {
          masalah.push(`${l}: batas bawah ${k.batasBawah} harus lebih kecil dari kategori di atasnya (${sebelum}).`);
        }
        teksWajib(`${l}: rentang`, k.rentang);
        teksWajib(`${l}: sebutan`, k.label);
        teksWajib(`${l}: interpretasi`, k.interpretasi);
      });
      if (!daftarTeks(isi.catatan) || isi.catatan.some(kosong)) masalah.push('Catatan penting memuat butir kosong.');
      break;
    }
  }

  // Bisa ditulis kembali sebagai berkas repo dan terbaca sama persis.
  if (masalah.length === 0) {
    const berkas = Object.fromEntries(tulisBerkasTafsir(isi).map((b) => [b.id, b.teks]));
    const ulang = bacaBerkasTafsir(isi.kode, berkas);
    if (!ulang.isi || ulang.masalah.length > 0 || teksBakuTafsir(ulang.isi) !== teksBakuTafsir(isi)) {
      const beda = ulang.isi ? bandingkanTafsir(isi, ulang.isi).map((p) => p.letak) : [];
      masalah.push(
        'Isi ini tidak bisa disimpan sebagai berkas repo tanpa berubah' +
          (beda.length ? ` (${beda.slice(0, 3).join('; ')})` : '') +
          ' — biasanya karena baris yang diawali huruf besar dan titik dua (mis. "CATATAN:") di tengah kalimat, atau tanda "|" di nama kelompok.',
      );
    }
  }
  return { masalah, peringatan };
}

// ============================================================
// KE MASUKAN ENGINE & DARI TABEL LAMA
// ============================================================

export type DimensiEngine = {
  dimension: string;
  name: string;
  strengths: string[];
  weaknesses: string[];
  groupLabel: string | null;
  description: string | null;
  lowMeaning: string[];
  highMeaning: string[];
  sortOrder: number;
};
export type ProfilEngine = {
  profileNumber: number;
  discCode: string;
  personality: string;
  details: string[];
  professions: string | null;
  description: string | null;
};

/**
 * Isi tafsir → bagian `ScoringInput` yang dulu dibaca dari tabel. Bentuknya
 * SAMA PERSIS dengan yang dulu disusun `run.ts` dari baris importer, supaya
 * `summary` tidak berubah hanya karena sumbernya pindah.
 */
export function masukanEngine(isi: IsiTafsir): {
  profileRules?: { ruleNumber: number; expression: { signs: Record<string, Sign>; order: [string, string][] } }[];
  profiles?: ProfilEngine[];
  dimensionRefs?: DimensiEngine[];
  groups?: { name: string; description: string }[];
} {
  switch (isi.kode) {
    case 'PAPI':
      return {
        dimensionRefs: isi.faktor.map((f) => ({
          dimension: f.kode,
          name: f.nama,
          groupLabel: f.kelompok || null,
          description: f.keterangan || null,
          lowMeaning: f.artiRendah,
          highMeaning: f.artiTinggi,
          strengths: [],
          weaknesses: [],
          sortOrder: (URUTAN_FAKTOR_PAPI as readonly string[]).indexOf(f.kode) === -1 ? 99 : (URUTAN_FAKTOR_PAPI as readonly string[]).indexOf(f.kode),
        })),
        groups: isi.kelompok.length > 0 ? isi.kelompok.map((k) => ({ name: k.nama, description: k.deskripsi })) : undefined,
      };
    case 'BELBIN':
      return {
        dimensionRefs: isi.peran.map((p, i) => ({
          dimension: p.kode,
          name: p.nama,
          strengths: p.kelebihan,
          weaknesses: p.kekurangan,
          groupLabel: null,
          description: null,
          lowMeaning: [],
          highMeaning: [],
          sortOrder: i,
        })),
      };
    case 'DISC':
      return {
        profileRules: isi.aturan.map((a) => ({ ruleNumber: a.nomor, expression: { signs: a.signs, order: a.order } })),
        profiles: isi.profil.map((p) => ({
          profileNumber: p.nomor,
          discCode: p.kodeDisc,
          personality: p.personality,
          details: p.details,
          professions: p.profesi,
          description: p.deskripsi,
        })),
      };
    default:
      return {};
  }
}

/**
 * Isi versi pertama dari TABEL LAMA — yang benar-benar dipakai hasil sebelum
 * tafsir berversi (`npm run tafsir:awal`). Hanya PAPI, DISC, Belbin; Kraepelin
 * dan CFIT diambil dari berkasnya (yang memang dibaca layar selama ini).
 */
export function isiDariTabel(
  kode: 'PAPI' | 'DISC' | 'BELBIN',
  t: {
    dimensions: readonly DimensiEngine[];
    groups: readonly { name: string; description: string }[];
    profileRules: readonly { ruleNumber: number; expression: unknown }[];
    profiles: readonly ProfilEngine[];
  },
): HasilBacaTafsir {
  const dim = [...t.dimensions].sort((a, b) => a.sortOrder - b.sortOrder);
  if (kode === 'PAPI') {
    return {
      isi: {
        kode,
        faktor: dim.map((d) => ({
          kode: d.dimension,
          nama: d.name,
          kelompok: d.groupLabel ?? '',
          keterangan: d.description ?? '',
          artiRendah: [...d.lowMeaning],
          artiTinggi: [...d.highMeaning],
        })),
        kelompok: t.groups.map((g) => ({ nama: g.name, deskripsi: g.description })),
      },
      masalah: [],
    };
  }
  if (kode === 'BELBIN') {
    return {
      isi: { kode, peran: dim.map((d) => ({ kode: d.dimension, nama: d.name, kelebihan: [...d.strengths], kekurangan: [...d.weaknesses] })) },
      masalah: [],
    };
  }
  const masalah: string[] = [];
  const aturan: AturanDisc[] = [];
  for (const r of [...t.profileRules].sort((a, b) => a.ruleNumber - b.ruleNumber)) {
    try {
      const e = parseRuleExpression(r.expression, r.ruleNumber);
      aturan.push({ nomor: r.ruleNumber, signs: e.signs, order: e.order });
    } catch (err) {
      masalah.push(err instanceof Error ? err.message : `Rumus ${r.ruleNumber} tidak terbaca.`);
    }
  }
  return {
    isi: {
      kode,
      aturan,
      profil: [...t.profiles]
        .sort((a, b) => a.profileNumber - b.profileNumber)
        .map((p) => ({
          nomor: p.profileNumber,
          kodeDisc: p.discCode,
          personality: p.personality,
          details: [...p.details],
          profesi: p.professions,
          deskripsi: p.description,
        })),
    },
    masalah,
  };
}

/**
 * Versi tafsir milik satu hasil. `tafsirVersiId` kosong = versi PERTAMA tes itu
 * (hasil sebelum tafsir berversi dihitung dengan isi yang disalin ke versi 1).
 * `null` kalau tes itu belum punya versi sama sekali.
 */
export function pilihTafsirHasil<T extends { id: string; versi: number }>(daftar: readonly T[], tafsirVersiId: string | null): T | null {
  if (tafsirVersiId) return daftar.find((v) => v.id === tafsirVersiId) ?? null;
  return daftar.reduce<T | null>((a, v) => (a === null || v.versi < a.versi ? v : a), null);
}

/** "tafsir v2 (ditinjau Dr. X, 3 Nov 2026)" — dipakai baris versi di layar. */
export function sebutanTinjauan(t: { ditinjauPsikologNama: string | null; ditinjauPsikologPada: Date | string | null }): string {
  if (!t.ditinjauPsikologNama) return 'belum ditinjau psikolog';
  const tgl = t.ditinjauPsikologPada
    ? new Date(t.ditinjauPsikologPada).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : '';
  return `ditinjau ${t.ditinjauPsikologNama}${tgl ? `, ${tgl}` : ''}`;
}

/** Penanda "ditinjau psikolog" dari isian layar: keduanya terisi, atau keduanya kosong. */
export function bacaTinjauan(nama: string | null | undefined, tanggal: string | null | undefined):
  | { ok: true; nama: string | null; pada: Date | null }
  | { ok: false; alasan: string } {
  const n = (nama ?? '').trim();
  const t = (tanggal ?? '').trim();
  if (!n && !t) return { ok: true, nama: null, pada: null };
  if (!n) return { ok: false, alasan: 'Nama psikolog peninjau wajib diisi kalau tanggal tinjauan diisi.' };
  if (n.length > 120) return { ok: false, alasan: 'Nama psikolog terlalu panjang.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return { ok: false, alasan: 'Tanggal tinjauan psikolog wajib diisi (YYYY-MM-DD).' };
  const d = new Date(`${t}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) {
    return { ok: false, alasan: 'Tanggal tinjauan psikolog tidak ada di kalender.' };
  }
  return { ok: true, nama: n, pada: d };
}
