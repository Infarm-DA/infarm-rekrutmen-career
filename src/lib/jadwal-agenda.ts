import { dihitungLibur, LABEL_JENIS_LIBUR, type BarisLibur } from './hari-libur';

/**
 * Halaman Jadwal interview (putaran 3, 3 Desember 2026 — keputusan pemilik 10.00,
 * mockup `mockup-fitur-berikutnya/Agenda` & `KandidatInterview`). BACA SAJA:
 * mengatur & mengubah jadwal tetap di Progress rekrutmen → tab Interview.
 *
 * Murni (tanpa database, tanpa jam mesin — `sekarang` selalu argumen). Dipakai
 * halaman Jadwal interview DAN bagian "Interview hari ini" di Kandidat, jadi
 * keduanya membaca satu aturan. Diuji `npm run cek:jadwal`.
 *
 * Semua tanggal & jam menurut WIB (UTC+7, tanpa musim panas).
 */

export type PenilaiAgenda = {
  nama: string;
  /** Baris "Tim HRD" (kotak surat HRD, keputusan 27 November 2026) — tidak ikut dihitung bentrok. */
  timHrd: boolean;
};

export type BarisAgenda = {
  lamaranId: string;
  sessionId: string;
  nama: string;
  lowongan: string | null;
  positionId: string | null;
  /** ISO UTC. */
  mulai: string;
  menit: number;
  jenis: 'ONLINE' | 'OFFLINE' | null;
  lokasi: string | null;
  penilai: PenilaiAgenda[];
  /** Ringkasan penilaian (Lembar kandidat) — null kalau belum ada penilai berlembar. */
  penilaian: { isi: number; total: number } | null;
  /** Formulir data diri yang ikut undangan interview. */
  formulir: 'SUDAH' | 'BELUM' | null;
  /** Saluran undangan terakhir ke kandidat: EMAIL / WHATSAPP / LUAR. */
  saluran: string | null;
};

export const CHIP_AGENDA = ['hari-ini', 'besok', 'minggu-ini', 'semua'] as const;
export type ChipAgenda = (typeof CHIP_AGENDA)[number];

export const LABEL_CHIP_AGENDA: Record<ChipAgenda, string> = {
  'hari-ini': 'Hari ini',
  besok: 'Besok',
  'minggu-ini': 'Minggu ini',
  semua: 'Semua mendatang',
};

const WIB_MS = 7 * 3600_000;

/** "2026-12-03" — tanggal WIB titik waktu itu. */
export function tanggalWib(d: Date): string {
  return new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
}

/** Tanggal WIB + n hari. */
export function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Awal hari WIB (titik waktu UTC) — batas "mendatang": interview HARI INI yang sudah lewat tetap ikut. */
export function awalHariIniWib(sekarang: Date): Date {
  return new Date(`${tanggalWib(sekarang)}T00:00:00.000+07:00`);
}

/** Minggu ini = hari ini sampai Minggu pekan ini (pekan Senin–Minggu). */
export function akhirMingguIni(hariIni: string): string {
  const hari = new Date(`${hariIni}T00:00:00.000Z`).getUTCDay(); // 0 = Minggu
  return tambahHari(hariIni, hari === 0 ? 0 : 7 - hari);
}

/** Masuk chip itu? (semua baris sudah dibatasi "mulai hari ini"). */
export function masukChip(chip: ChipAgenda, baris: Pick<BarisAgenda, 'mulai'>, sekarang: Date): boolean {
  const hariIni = tanggalWib(sekarang);
  const t = tanggalWib(new Date(baris.mulai));
  if (t < hariIni) return false;
  if (chip === 'hari-ini') return t === hariIni;
  if (chip === 'besok') return t === tambahHari(hariIni, 1);
  if (chip === 'minggu-ini') return t <= akhirMingguIni(hariIni);
  return true;
}

export function hitungChip(baris: readonly Pick<BarisAgenda, 'mulai'>[], sekarang: Date): Record<ChipAgenda, number> {
  const hasil = { 'hari-ini': 0, besok: 0, 'minggu-ini': 0, semua: 0 } as Record<ChipAgenda, number>;
  for (const b of baris) for (const c of CHIP_AGENDA) if (masukChip(c, b, sekarang)) hasil[c] += 1;
  return hasil;
}

/** "09.00" WIB. */
export function jamWib(iso: string): string {
  const d = new Date(new Date(iso).getTime() + WIB_MS);
  return `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** "Kamis, 3 Des 2026" */
export function tulisHari(tanggal: string): string {
  const [y, m, d] = tanggal.split('-').map(Number);
  return `${HARI[new Date(`${tanggal}T00:00:00.000Z`).getUTCDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
}

/** Baris libur yang meniadakan hari kerja di tanggal itu (cuti bersama yang kantornya masuk tidak). */
export function liburPada(tanggal: string, libur: readonly BarisLibur[]): BarisLibur | null {
  const b = libur.find((x) => x.tanggal === tanggal);
  return b && dihitungLibur(b) ? b : null;
}

/**
 * Kepala kelompok hari: "Kamis, 3 Des 2026 · hari ini", "… · besok", dan
 * "… · hari libur (Nasional)" — persis mockup Agenda. Nama liburnya di tooltip.
 */
export function kepalaHari(
  tanggal: string,
  sekarang: Date,
  libur: readonly BarisLibur[],
): { teks: string; libur: string | null; namaLibur: string | null } {
  const hariIni = tanggalWib(sekarang);
  const relatif = tanggal === hariIni ? 'hari ini' : tanggal === tambahHari(hariIni, 1) ? 'besok' : null;
  const b = liburPada(tanggal, libur);
  return {
    teks: `${tulisHari(tanggal)}${relatif ? ` · ${relatif}` : ''}`,
    libur: b ? `hari libur (${LABEL_JENIS_LIBUR[b.jenis]})` : null,
    namaLibur: b?.nama?.trim() || null,
  };
}

const akhir = (b: Pick<BarisAgenda, 'mulai' | 'menit'>) => new Date(b.mulai).getTime() + b.menit * 60_000;

/**
 * Peringatan kuning satu baris — dihitung atas SEMUA jadwal mendatang (bukan yang
 * sedang tersaring), supaya bentrok dengan jadwal yang tersembunyi saringan tetap
 * terbaca:
 * - "Bentrok: [penilai] juga di HH.MM" — penilai SAMA (bukan Tim HRD, yang berupa
 *   kotak surat bersama) dan rentang waktunya tumpang-tindih. Bersisian (selesai
 *   tepat saat yang lain mulai) tidak bentrok.
 * - "Jatuh di hari libur" — daftar hari libur Pengaturan.
 * - "Tanpa penilai".
 */
export function peringatanAgenda(baris: BarisAgenda, semua: readonly BarisAgenda[], libur: readonly BarisLibur[]): string[] {
  const hasil: string[] = [];
  const mulai = new Date(baris.mulai).getTime();
  const selesai = akhir(baris);
  const nyata = baris.penilai.filter((p) => !p.timHrd).map((p) => p.nama);
  for (const lain of [...semua].sort((a, b) => a.mulai.localeCompare(b.mulai))) {
    if (lain.sessionId === baris.sessionId) continue;
    const lm = new Date(lain.mulai).getTime();
    if (!(lm < selesai && mulai < akhir(lain))) continue;
    for (const p of lain.penilai) {
      if (p.timHrd || !nyata.includes(p.nama)) continue;
      const k = `Bentrok: ${p.nama} juga di ${jamWib(lain.mulai)}`;
      if (!hasil.includes(k)) hasil.push(k);
    }
  }
  if (liburPada(tanggalWib(new Date(baris.mulai)), libur)) hasil.push('Jatuh di hari libur');
  if (baris.penilai.length === 0) hasil.push('Tanpa penilai');
  return hasil;
}

/** Interview sudah dimulai — dasar "Penilaian N/M terisi" & tombol "Tinjau hasil". */
export function sudahMulai(baris: Pick<BarisAgenda, 'mulai'>, sekarang: Date): boolean {
  return new Date(baris.mulai).getTime() <= sekarang.getTime();
}

/** "Penilaian 2/2 terisi" — hanya sesudah jam interview, dan hanya kalau ada penilai berlembar. */
export function teksPenilaian(baris: BarisAgenda, sekarang: Date): { teks: string; lengkap: boolean } | null {
  if (!sudahMulai(baris, sekarang) || !baris.penilaian || baris.penilaian.total === 0) return null;
  const { isi, total } = baris.penilaian;
  return { teks: `Penilaian ${isi}/${total} terisi`, lengkap: isi >= total };
}

const KABAR: Record<string, string> = {
  EMAIL: 'Dikabari lewat email',
  WHATSAPP: 'Dikabari lewat WhatsApp',
  LUAR: 'Dikabari di luar aplikasi',
};

/**
 * Keterangan kecil di kolom Keadaan SEBELUM interview: saluran kabar + formulir
 * data diri. "Dikabari lewat WhatsApp · Formulir: belum diisi" (mockup baris D);
 * tanpa saluran tercatat, formulirnya ditulis lengkap — "Formulir data diri:
 * belum diisi" (baris B & C). Sesudah interview dimulai tidak ada keterangan ini.
 */
export function keteranganAgenda(baris: BarisAgenda, sekarang: Date): string | null {
  if (sudahMulai(baris, sekarang)) return null;
  const kabar = baris.saluran ? (KABAR[baris.saluran] ?? null) : null;
  const isi = baris.formulir === 'SUDAH' ? 'sudah diisi' : baris.formulir === 'BELUM' ? 'belum diisi' : null;
  if (kabar && isi) return `${kabar} · Formulir: ${isi}`;
  if (kabar) return kabar;
  if (isi) return `Formulir data diri: ${isi}`;
  return null;
}

/** "Online" / "Offline" — jadwal sebelum 9j (tanpa jenis) tidak ditebak dari lokasinya. */
export function sebutanJenis(jenis: BarisAgenda['jenis']): string | null {
  return jenis === 'ONLINE' ? 'Online' : jenis === 'OFFLINE' ? 'Offline' : null;
}

/** Kelompok per hari, urut jam. */
export function kelompokHari(baris: readonly BarisAgenda[]): { tanggal: string; baris: BarisAgenda[] }[] {
  const urut = [...baris].sort((a, b) => a.mulai.localeCompare(b.mulai) || a.nama.localeCompare(b.nama));
  const hasil: { tanggal: string; baris: BarisAgenda[] }[] = [];
  for (const b of urut) {
    const t = tanggalWib(new Date(b.mulai));
    const akhirKelompok = hasil[hasil.length - 1];
    if (akhirKelompok?.tanggal === t) akhirKelompok.baris.push(b);
    else hasil.push({ tanggal: t, baris: [b] });
  }
  return hasil;
}

/** Saringan Penilai & Lowongan (`?penilai=` nama, `?lowongan=` id). */
export function saringAgenda(
  baris: readonly BarisAgenda[],
  s: { chip: ChipAgenda; penilai?: string | null; lowongan?: string | null },
  sekarang: Date,
): BarisAgenda[] {
  return baris.filter(
    (b) =>
      masukChip(s.chip, b, sekarang) &&
      (!s.penilai || b.penilai.some((p) => p.nama === s.penilai)) &&
      (!s.lowongan || b.positionId === s.lowongan),
  );
}
