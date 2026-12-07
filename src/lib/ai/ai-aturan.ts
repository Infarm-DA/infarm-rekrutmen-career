/**
 * Ringkasan psikotes AI — aturan MURNI (putaran 5, 3 Desember 2026; keputusan
 * pemilik 13.30, mockup `AiPengaturan`, `AiTinjauRingkasan`, `AiUserRingkasan`).
 * Tanpa database, tanpa env — dipakai layar DAN server, dikunci `npm run cek:ai`.
 *
 * Tiga hal yang dijaga di sini dan jangan dilonggarkan:
 *
 * - **Yang dikirim ke penyedia HANYA skor & tafsir tes** (`susunMasukanAi()`).
 *   Bahannya bertipe tertutup — kode tes, nama tes, butir angka, kalimat tafsir —
 *   jadi nama, email, HP, NIK, lowongan, jawaban mentah, dan catatan pengerjaan
 *   tidak punya jalan masuk sama sekali. `cek:ai` membuktikan isinya.
 * - **Batas biaya**: 80% → peringatan ke admin; 100% → Susun mati sampai bulan
 *   (WIB) berikutnya. Server memeriksa ulang sebelum memanggil penyedia.
 * - **Ringkasan tidak pernah berangkat tanpa disetujui HRD**: hanya baris
 *   `DISETUJUI` yang dibekukan ke tautan /u.
 */

export const FITUR_RINGKASAN = 'RINGKASAN_PSIKOTES';

/** Keterangan prompt versi 1 — teks HRD/psikolog belum ada. */
export const KETERANGAN_PROMPT_SEMENTARA = 'sementara — menunggu teks HRD (psikolog)';

export const NAMA_BERKAS_ATURAN_BAWAAN = 'aturan-psikometri.md';

/** Batas panjang — jaring pengaman terhadap salah tempel, bukan aturan isi. */
export const BATAS_PROMPT = 20_000;
export const BATAS_ATURAN = 50_000;
export const BATAS_RINGKASAN = 6_000;
/** Batas biaya per bulan yang boleh diisi: US$ 0,01 – US$ 10.000. */
export const BATAS_BIAYA_MAKS_SEN = 1_000_000;

/** Label di /u dan kalimat di bawahnya — persis mockup `AiUserRingkasan`. */
export const LABEL_RINGKASAN_USER = 'Disusun dengan bantuan AI, ditinjau HRD';
export const KALIMAT_RINGKASAN_USER =
  'Ringkasan ini hanya membantu membaca. Angka dan tafsir lengkap ada di bawah; baca juga catatan "Cara membaca angkanya".';

/** Kalimat di Tinjau hasil — persis mockup `AiTinjauRingkasan`. */
/** AI OFF: ringkasan yang sudah ada tinggal dibaca (keputusan pemilik 7 Desember 2026). */
export const KALIMAT_AI_OFF = 'Fitur ringkasan AI sedang dimatikan di Pengaturan → AI.';

export const KALIMAT_KIRIMAN_AI = 'Yang dikirim ke AI: skor dan tafsir tes saja — tanpa nama, email, atau data pribadi kandidat.';

export type StatusRingkasan = 'DRAF' | 'DISETUJUI';

// ── Biaya ──────────────────────────────────────────────────────────────────

/** "YYYY-MM" menurut WIB. Batas biaya berlaku per bulan WIB, bukan UTC. */
export function bulanWib(t: Date): string {
  const w = new Date(t.getTime() + 7 * 3600_000);
  return `${w.getUTCFullYear()}-${String(w.getUTCMonth() + 1).padStart(2, '0')}`;
}

export type TingkatBiaya = 'TANPA_BATAS' | 'AMAN' | 'PERINGATAN' | 'HABIS';

/**
 * Keadaan batas biaya bulan ini. Batas kosong = belum diatur → tidak dibatasi
 * angka (tetap tercatat). Batas 0 = HABIS: admin sengaja menghentikannya.
 */
export function statusBiaya(terpakaiSen: number, batasSen: number | null): { tingkat: TingkatBiaya; persen: number } {
  if (batasSen === null) return { tingkat: 'TANPA_BATAS', persen: 0 };
  if (batasSen <= 0) return { tingkat: 'HABIS', persen: 100 };
  const persen = Math.min(100, Math.floor((terpakaiSen / batasSen) * 100));
  if (terpakaiSen >= batasSen) return { tingkat: 'HABIS', persen: 100 };
  if (terpakaiSen >= batasSen * 0.8) return { tingkat: 'PERINGATAN', persen };
  return { tingkat: 'AMAN', persen };
}

/** "US$ 1,23" — sen USD, koma desimal. */
export function tulisUsd(sen: number): string {
  const rupa = (Math.max(0, sen) / 100).toFixed(2).replace('.', ',');
  return `US$ ${rupa.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** "20", "20,5", "US$ 20" → sen. Tidak menebak singkatan. */
export function bacaUsd(teks: string): number | null {
  const t = teks.trim().replace(/^US\$\s*/i, '').replace(/^\$\s*/, '');
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(t)) return null;
  const sen = Math.round(Number(t.replace(',', '.')) * 100);
  return sen >= 1 && sen <= BATAS_BIAYA_MAKS_SEN ? sen : null;
}

/** Kalimat peringatan untuk admin (80%) dan saat habis (100%). */
export function kalimatBiaya(tingkat: TingkatBiaya, bulanDepan: string): string | null {
  if (tingkat === 'PERINGATAN') return 'Biaya AI bulan ini sudah lewat 80% dari batas. Kalau habis, tombol "Susun ringkasan (AI)" berhenti sampai bulan berikutnya.';
  if (tingkat === 'HABIS') return `Batas biaya AI bulan ini sudah habis — "Susun ringkasan (AI)" berhenti sampai ${bulanDepan}.`;
  return null;
}

/** "1 Januari 2027" — awal bulan WIB berikutnya, untuk kalimat batas habis. */
export function awalBulanDepan(t: Date): string {
  const [y, m] = bulanWib(t).split('-').map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return `1 ${BULAN[nm - 1]} ${ny}`;
}

// ── Prompt & berkas aturan ─────────────────────────────────────────────────

export function periksaPrompt(isi: string): string | null {
  if (!isi.trim()) return 'Prompt tidak boleh kosong.';
  if (isi.length > BATAS_PROMPT) return `Prompt terlalu panjang (lebih dari ${BATAS_PROMPT.toLocaleString('id-ID')} huruf).`;
  return null;
}

export function periksaAturan(nama: string, isi: string): string | null {
  if (!/\.(md|txt)$/i.test(nama.trim())) return 'Berkas aturan harus .md atau .txt.';
  if (!isi.trim()) return 'Berkas aturan kosong.';
  if (isi.length > BATAS_ATURAN) return `Berkas aturan terlalu panjang (lebih dari ${BATAS_ATURAN.toLocaleString('id-ID')} huruf).`;
  return null;
}

/** "Versi 3 · aktif sejak 3 Des 2026 · sementara — …" */
export function sebutanPrompt(v: { versi: number; aktifSejak: string | null; keterangan: string | null }, tanggal: (iso: string) => string): string {
  return [`Versi ${v.versi}`, v.aktifSejak ? `aktif sejak ${tanggal(v.aktifSejak)}` : null, v.keterangan].filter(Boolean).join(' · ');
}

export function periksaRingkasan(isi: string): string | null {
  if (!isi.trim()) return 'Ringkasan tidak boleh kosong.';
  if (isi.length > BATAS_RINGKASAN) return `Ringkasan terlalu panjang (lebih dari ${BATAS_RINGKASAN.toLocaleString('id-ID')} huruf).`;
  return null;
}

// ── Masukan ke penyedia ────────────────────────────────────────────────────

/**
 * SATU tes, dalam bentuk yang boleh dikirim. Bidangnya tertutup: tambahkan
 * bidang baru HANYA kalau isinya skor atau tafsir, lalu perbarui `cek:ai`.
 */
export type TesUntukAi = {
  /** Kode test (PAPI, DISC, …). */
  kode: string;
  /** Nama ASLI tes ("Tes CFIT") — bukan data kandidat. */
  nama: string;
  /** Butir angka dari `ringkasHasil()` — dibaca apa adanya dari summary. */
  skor: { label: string; nilai: string }[];
  /** Kalimat tafsir yang sudah ada (kategori CFIT, interpretasi Kraepelin, …). */
  tafsir: string[];
};

export type MasukanAi = {
  /** Hanya tes yang hasilnya sudah terhitung. */
  tes: TesUntukAi[];
};

/**
 * Menyusun masukan dari bahan yang SUDAH tersaring. Menyalin bidang satu per
 * satu (bukan menyebar objek) — bidang tambahan yang ikut terbawa dari
 * pemanggil (mis. nama kandidat) dibuang di sini, bukan dipercaya hilang.
 */
export function susunMasukanAi(tes: readonly TesUntukAi[]): MasukanAi {
  return {
    tes: tes
      .filter((t) => t.skor.length > 0 || t.tafsir.length > 0)
      .map((t) => ({
        kode: String(t.kode),
        nama: String(t.nama),
        skor: t.skor.map((b) => ({ label: String(b.label), nilai: String(b.nilai) })),
        tafsir: t.tafsir.map((x) => String(x)).filter((x) => x.trim() !== ''),
      })),
  };
}

/** Teks masukan yang benar-benar dikirim (dan ditampilkan untuk diperiksa). */
export function teksMasukanAi(m: MasukanAi): string {
  return m.tes
    .map((t) =>
      [
        `## ${t.nama}`,
        ...t.skor.map((b) => `- ${b.label}: ${b.nilai}`),
        ...(t.tafsir.length ? ['Tafsir:', ...t.tafsir.map((x) => `- ${x}`)] : []),
      ].join('\n'),
    )
    .join('\n\n');
}

/**
 * Pemeriksa terakhir sebelum berangkat: masukan tidak boleh memuat satu pun
 * nilai identitas yang diketahui server (nama, email, HP, NIK, lowongan).
 * Mengembalikan daftar yang bocor; kosong = aman. Server MENOLAK kalau tidak
 * kosong — kalimat tafsir yang kebetulan memuat nama orang lebih baik tidak
 * terkirim daripada terkirim.
 */
export function identitasBocor(teks: string, identitas: readonly (string | null | undefined)[]): string[] {
  const t = teks.toLowerCase();
  return identitas
    .map((x) => (x ?? '').trim())
    .filter((x) => x.length >= 4)
    .filter((x) => t.includes(x.toLowerCase()));
}

/** Kerangka draf yang dikembalikan adaptor Uji — empat bagian mockup. */
export const BAGIAN_RINGKASAN = [
  'Kemampuan berpikir (CFIT)',
  'Ketelitian & ketahanan kerja (Kraepelin)',
  'Gaya kerja (DISC, PAPI)',
  'Hal yang bisa digali saat interview',
] as const;
