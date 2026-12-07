/**
 * Pengiriman berurutan yang SEDANG berjalan di peramban ini (model notifikasi,
 * 12 November 2026, permintaan HRD), dan sejak B1 (hari yang sama) BISA
 * DILANJUTKAN SETELAH HALAMAN DIMUAT ULANG.
 *
 * Jendela kirim/Tidak lolos tidak lagi menjalankan perulangannya sendiri.
 * Mereka menyusun daftar permintaan (satu per kandidat), lalu menyerahkannya ke
 * `jalankanKiriman()`. Daftar itu disimpan di `localStorage` beserta siapa yang
 * sudah dicoba. Kalau halamannya dimuat ulang atau tab ditutup, halaman HRD
 * berikutnya di peramban yang sama (`NotifikasiKirim` di layout) menemukan
 * sisanya, bertanya ke SERVER siapa yang sudah diproses (`STATUS_KIRIM`, supaya
 * permintaan yang sempat sampai sebelum dimuat ulang tidak dikirim dua kali),
 * lalu melanjutkan sisanya.
 *
 * Yang disimpan: id lamaran, nama, badan permintaan (perihal & isi pesan
 * bertanda {{link}}, BUKAN tautannya, karena link disusun server). Dihapus
 * begitu selesai. Tanpa server: menutup peramban = berhenti sampai halaman HRD
 * dibuka lagi. Antrean di server menyusul kalau dibutuhkan (rencana Tahap 5).
 */

import { tulisGagalKirim } from '@/lib/template-kiriman';
import { PESAN_KONEKSI_PUTUS, PESAN_SERVER_SIBUK } from '@/lib/galat-klien';
import type { JenisCatatanKirim } from './catatan-kirim';

/** Cara membaca jawaban server tiap kandidat. */
export type JenisHasil = 'EMAIL' | 'ANTREAN_WA' | 'TIDAK_LOLOS';

export type ButirKirim = {
  lamaranId: string;
  nama: string;
  url: string;
  body: Record<string, unknown>;
};

export type HasilKiriman = {
  n: number;
  gagal: string[];
  dilewati: string[];
  /** Nama yang belum dicoba karena Hentikan. */
  tidakDiproses: string[];
  ringkas: string;
};

export type JawabanButir = { ok: boolean; status: number | null; json: Record<string, unknown> };

type SpekKiriman = {
  id: string;
  judul: string;
  /** Untuk `STATUS_KIRIM` saat dilanjutkan. */
  jenisCatatan: JenisCatatanKirim;
  jenisHasil: JenisHasil;
  /** Bahan kalimat ringkasan. */
  sebutan: string;
  tahapTeks?: string;
  tanpaKabar?: boolean;
  mulai: string;
  butir: ButirKirim[];
  /** lamaranId yang sudah dicoba (berhasil, gagal, atau dilewati). */
  dicoba: string[];
  n: number;
  gagal: string[];
  dilewati: string[];
  sebelumMuatUlang: number;
  /** Detak terakhir tab yang menjalankannya. Tab lain tidak ikut melanjutkan selama masih segar. */
  detak: number;
  /** Tab yang menjalankannya (`sessionStorage`, tetap sama setelah muat ulang di tab itu). */
  pemilik?: string;
};

export type KirimanBerjalan = {
  id: string;
  judul: string;
  selesai: number;
  total: number;
  /** HRD menekan Hentikan. Berlaku sebelum kandidat berikutnya. */
  berhenti: boolean;
  /** Dilanjutkan setelah halaman dimuat ulang. */
  dilanjutkan: boolean;
  /** Tidak tersimpan (tindakan massal Progress rekrutmen): muat ulang menghentikannya, jadi ditanyakan dulu. */
  tahanMuatUlang?: boolean;
  /** T019: koneksi putus, sedang menunggu server menjawab lagi. */
  putus?: boolean;
  hasil: { teks: string; gagal: string[] } | null;
  /** T018: antrean WhatsApp yang dihasilkan kiriman ini — alamat tab tempat membukanya. */
  antreanDi?: string;
};

/* ---------- notifikasi (memori) ---------- */

let daftar: KirimanBerjalan[] = [];
const KOSONG: KirimanBerjalan[] = [];
const pendengar = new Set<() => void>();

function umumkan(baru: KirimanBerjalan[]) {
  daftar = baru;
  for (const f of pendengar) f();
}

function ubah(id: string, sebagian: Partial<KirimanBerjalan>) {
  umumkan(daftar.map((k) => (k.id === id ? { ...k, ...sebagian } : k)));
}

export function langganKiriman(f: () => void): () => void {
  pendengar.add(f);
  return () => pendengar.delete(f);
}

export function bacaKiriman(): KirimanBerjalan[] {
  return daftar;
}

export function bacaKirimanServer(): KirimanBerjalan[] {
  return KOSONG;
}

export function hentikanKiriman(id: string): void {
  ubah(id, { berhenti: true });
}

export function buangKiriman(id: string): void {
  umumkan(daftar.filter((k) => k.id !== id));
}

/* ---------- penyimpanan peramban (localStorage) ---------- */

const KUNCI = 'infarm.hrd.kirimanTersimpan';
/** Tab yang menjalankan memperbarui detak tiap 10 dtk; lebih lama dari ini = ditinggalkan. */
const DETAK_BASI_MS = 30_000;

function bacaTersimpan(): SpekKiriman[] {
  try {
    const mentah = window.localStorage.getItem(KUNCI);
    const isi = mentah ? (JSON.parse(mentah) as unknown) : [];
    return Array.isArray(isi) ? (isi as SpekKiriman[]) : [];
  } catch {
    return [];
  }
}

function tulisTersimpan(semua: SpekKiriman[]) {
  try {
    if (semua.length === 0) window.localStorage.removeItem(KUNCI);
    else window.localStorage.setItem(KUNCI, JSON.stringify(semua));
  } catch {
    // Tanpa penyimpanan, pengiriman tetap jalan. Hanya tidak bisa dilanjutkan setelah muat ulang.
  }
}

function simpanSpek(s: SpekKiriman) {
  tulisTersimpan([...bacaTersimpan().filter((x) => x.id !== s.id), s]);
}

function hapusSpek(id: string) {
  tulisTersimpan(bacaTersimpan().filter((x) => x.id !== id));
}

/**
 * Tanda tab ini. `sessionStorage` bertahan saat tab yang sama dimuat ulang,
 * tapi berbeda antar tab, jadi tab yang dimuat ulang langsung mengambil lagi
 * kirimannya sendiri, sedangkan tab lain menunggu detaknya basi.
 */
function tabSaya(): string {
  try {
    let id = window.sessionStorage.getItem('infarm.hrd.tab');
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem('infarm.hrd.tab', id);
    }
    return id;
  } catch {
    return 'tanpa-sesi';
  }
}

/** Ada kiriman tersimpan yang belum selesai (kotak "pengiriman terputus" mengalah). */
export function adaKirimanTersimpan(): boolean {
  return bacaTersimpan().length > 0;
}

/* ---------- pelaksana ---------- */

async function minta(url: string, body: Record<string, unknown>): Promise<JawabanButir> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) return { ok: false, status: null, json: { message: PESAN_KONEKSI_PUTUS } };
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, json };
}

type EmailHasil = { terkirim: boolean; alasan?: string; sebab?: string } | null | undefined;

/** Satu aturan membaca jawaban per jenis, sama untuk jalan langsung dan lanjutan. */
function catatJawaban(s: SpekKiriman, b: ButirKirim, r: JawabanButir) {
  const pesan = String(r.json.message ?? (r.status === null ? 'jaringan terputus' : 'gagal'));
  if (s.jenisHasil === 'TIDAK_LOLOS') {
    if (!r.ok) {
      // 409 = ditolak aturan → "dilewati". Selain itu gagal dan perlu diulang.
      (r.status === 409 ? s.dilewati : s.gagal).push(`${b.nama}: ${pesan}`);
      return;
    }
    s.n += 1;
    const email = r.json.email as EmailHasil;
    if (b.body.kabar === 'EMAIL' && email && !email.terkirim && email.sebab !== 'DIMATIKAN') {
      s.gagal.push(tulisGagalKirim(b.nama, 'ditandai tidak lolos, surat tidak terkirim', email));
    }
    return;
  }
  if (!r.ok) {
    s.gagal.push(`${b.nama}: ${pesan}`);
    return;
  }
  if (s.jenisHasil === 'EMAIL') {
    const email = r.json.email as EmailHasil;
    if (email && !email.terkirim) s.gagal.push(tulisGagalKirim(b.nama, 'link terbit, email gagal terkirim', email));
    else s.n += 1;
    return;
  }
  const wa = r.json.wa as { kirimanId?: string | null } | undefined;
  if (wa?.kirimanId) s.n += 1;
  else s.gagal.push(`${b.nama}: link sudah dibuat, tapi gagal masuk antrean. Salin linknya lewat menu ⋯ → Salin link, lalu kirim sendiri.`);
}

/**
 * Tempat HRD mengulang kandidat yang belum diproses (T019, 17 November 2026).
 * Yang belum diproses tetap di tabnya: prescreening di Lolos CV, link psikotes
 * di Psikotes, Tidak lolos di tab asal kandidat.
 */
/**
 * T018: tab Progress rekrutmen tempat antrean WhatsApp sebuah kiriman tampil,
 * beserta `antrean=1` supaya jendelanya langsung terbuka.
 */
export function alamatAntrean(jenis: JenisCatatanKirim): string {
  const tab = jenis === 'PRESCREENING' || jenis === 'PRESCREENING_WA' ? 'LOLOS_CV' : 'PSIKOTES';
  return `/hrd/lamaran?tab=${tab}&antrean=1`;
}

export function tempatUlang(jenis: JenisCatatanKirim): string {
  if (jenis === 'PRESCREENING' || jenis === 'PRESCREENING_WA') return 'Kirim ulang dari tab Lolos CV di Progress rekrutmen.';
  if (jenis === 'PSIKOTES') return 'Kirim ulang dari tab Psikotes di Progress rekrutmen.';
  if (jenis === 'UJIAN') return 'Kirim ulang lewat "Kirim ulang undangan" di tab Psikotes & Tes teknis.';
  return 'Ulangi Tidak lolos dari tab asalnya di Progress rekrutmen.';
}

/** Kalimat "server tidak menjawab" beserta nama yang belum diproses dan tempat mengulangnya. */
function kalimatServerDiam(jenis: JenisCatatanKirim, nama: string[]): string {
  return `Server tidak menjawab. Belum diproses: ${nama.join(', ')}. ${tempatUlang(jenis)}`;
}

function susunRingkas(s: SpekKiriman, tidakDiproses: string[], sebab: 'HENTI' | 'PUTUS' = 'HENTI'): string {
  const dulu = s.sebelumMuatUlang > 0 ? ` ${s.sebelumMuatUlang} sudah diproses sebelum halaman dimuat ulang.` : '';
  const henti = (sisa: string) =>
    tidakDiproses.length === 0
      ? ''
      : sebab === 'PUTUS'
        ? ` ${kalimatServerDiam(s.jenisCatatan, tidakDiproses)}`
        : ` Dihentikan. ${sisa}: ${tidakDiproses.join(', ')}.`;
  if (s.jenisHasil === 'TIDAK_LOLOS') {
    return (
      `${s.n} kandidat ditandai tidak lolos (tercatat “gugur di ${s.tahapTeks ?? '-'}”).` +
      dulu +
      (s.dilewati.length > 0 ? ` ${s.dilewati.length} dilewati.` : '') +
      (s.tanpaKabar ? ' Tidak ada kabar yang dikirim.' : '') +
      henti('Belum ditandai (tetap di tabnya)')
    );
  }
  if (s.jenisHasil === 'EMAIL') {
    return (
      // T023: yang sudah terkirim sebelum muat ulang BUKAN "tidak ada yang terkirim".
      (s.n > 0
        ? `${s.n} ${s.sebutan} terkirim lewat email.` + dulu
        : s.sebelumMuatUlang > 0
          ? `${s.sebelumMuatUlang} sudah terkirim sebelum halaman dimuat ulang.`
          : 'Tidak ada yang terkirim.') +
      henti('Belum dikirimi (tetap “belum dikirim”)')
    );
  }
  return `${s.n} pesan siap di antrean WhatsApp. Buka lewat tombol “Antrean WhatsApp” di tabnya.` + dulu + henti('Belum disiapkan');
}

/** Jeda antar percobaan saat koneksi putus, lalu berhenti setelah batasnya. */
const JEDA_PUTUS_MS = [2_000, 5_000, 10_000] as const;
const BATAS_PUTUS_MS = 180_000;

/**
 * T019 (17 November 2026): menunggu server kembali menjawab untuk satu butir.
 * Sebelum mengirim ulang, server ditanya dulu (`STATUS_KIRIM`) apakah butir
 * ini ternyata sudah diproses — permintaan yang terputus bisa sampai ke server
 * walau jawabannya tidak pernah kembali. Tanpa pertanyaan itu, kiriman ulang
 * menerbitkan link kedua atau mengirim surat dua kali.
 */
async function tungguSambung(s: SpekKiriman, b: ButirKirim): Promise<JawabanButir | 'BERHENTI' | 'HABIS'> {
  const mulai = Date.now();
  ubah(s.id, { putus: true });
  try {
    for (let ke = 0; Date.now() - mulai < BATAS_PUTUS_MS; ke++) {
      await new Promise((selesai) => window.setTimeout(selesai, JEDA_PUTUS_MS[Math.min(ke, JEDA_PUTUS_MS.length - 1)]));
      if (daftar.find((k) => k.id === s.id)?.berhenti) return 'BERHENTI';
      s.detak = Date.now();
      simpanSpek(s);
      const st = await minta('/api/hrd/kiriman', {
        action: 'STATUS_KIRIM',
        jenis: s.jenisCatatan,
        lamaranIds: [b.lamaranId],
        sejak: s.mulai,
      });
      if (!st.ok) continue;
      if (((st.json.diproses as string[] | undefined) ?? []).includes(b.lamaranId)) {
        return { ok: true, status: 200, json: { sudahDiproses: true } };
      }
      const r = await minta(b.url, b.body);
      if (r.status !== null) return r;
    }
    return 'HABIS';
  } finally {
    ubah(s.id, { putus: false });
  }
}

async function laksanakan(s: SpekKiriman, padaButir?: (b: ButirKirim, r: JawabanButir) => void): Promise<HasilKiriman> {
  const detak = window.setInterval(() => {
    s.detak = Date.now();
    simpanSpek(s);
  }, 10_000);
  const tidakDiproses: string[] = [];
  const sisa = () => s.butir.filter((x) => !s.dicoba.includes(x.lamaranId)).map((x) => x.nama);
  let sebab: 'HENTI' | 'PUTUS' = 'HENTI';
  try {
    for (const b of s.butir) {
      if (s.dicoba.includes(b.lamaranId)) continue;
      if (daftar.find((k) => k.id === s.id)?.berhenti) {
        tidakDiproses.push(...sisa());
        break;
      }
      ubah(s.id, { selesai: s.dicoba.length });
      let r = await minta(b.url, b.body);
      // "Server sedang sibuk" diperlakukan sama (7 Desember 2026): jeda, tanya server sudah
      // diproses atau belum, baru diulang — tidak dicatat gagal karena beban sesaat.
      if (r.status === null || r.json.message === PESAN_SERVER_SIBUK) {
        // T019: jaringan/server putus. Dulu butir ini langsung dicatat gagal dan
        // sisa daftar ikut habis dalam hitungan detik. Sekarang ditunggu.
        const t = await tungguSambung(s, b);
        if (t === 'BERHENTI' || t === 'HABIS') {
          sebab = t === 'HABIS' ? 'PUTUS' : 'HENTI';
          tidakDiproses.push(...sisa());
          break;
        }
        r = t;
      }
      if (r.json.sudahDiproses === true) {
        // Permintaan yang terputus ternyata sudah sampai server: tidak dikirim lagi.
        s.n += 1;
      } else {
        catatJawaban(s, b, r);
        padaButir?.(b, r);
      }
      s.dicoba.push(b.lamaranId);
      s.detak = Date.now();
      simpanSpek(s);
    }
  } finally {
    window.clearInterval(detak);
  }
  hapusSpek(s.id);
  const ringkas = susunRingkas(s, tidakDiproses, sebab);
  ubah(s.id, {
    selesai: Math.min(s.dicoba.length, s.butir.length),
    hasil: { teks: ringkas, gagal: [...s.gagal, ...s.dilewati] },
    antreanDi: s.jenisHasil === 'ANTREAN_WA' && s.n > 0 ? alamatAntrean(s.jenisCatatan) : undefined,
  });
  return { n: s.n, gagal: s.gagal, dilewati: s.dilewati, tidakDiproses, ringkas };
}

let nomor = 0;

/**
 * Jalankan pengiriman berurutan. Disimpan di peramban sebelum permintaan
 * pertama, jadi muat ulang di tengah jalan bisa dilanjutkan. `padaButir`
 * hanya untuk jendela yang memulainya (mis. menyusun antrean WhatsApp). Kalau
 * dilanjutkan setelah muat ulang, ia tidak ada.
 */
export function jalankanKiriman(
  o: {
    judul: string;
    jenisCatatan: JenisCatatanKirim;
    jenisHasil: JenisHasil;
    sebutan: string;
    tahapTeks?: string;
    tanpaKabar?: boolean;
    butir: ButirKirim[];
  },
  padaButir?: (b: ButirKirim, r: JawabanButir) => void,
): Promise<HasilKiriman> {
  nomor += 1;
  const id = `kirim-${Date.now().toString(36)}-${nomor}`;
  const s: SpekKiriman = {
    ...o,
    id,
    mulai: new Date().toISOString(),
    dicoba: [],
    n: 0,
    gagal: [],
    dilewati: [],
    sebelumMuatUlang: 0,
    detak: Date.now(),
    pemilik: tabSaya(),
  };
  simpanSpek(s);
  umumkan([
    ...daftar,
    { id, judul: o.judul, selesai: 0, total: o.butir.length, berhenti: false, dilanjutkan: false, hasil: null },
  ]);
  return laksanakan(s, padaButir);
}

/* ---------- pelacak tanpa simpanan (tindakan massal Progress rekrutmen) ---------- */

/**
 * Tindakan massal di Progress rekrutmen (Pindahkan ke Lolos CV, Cadangkan,
 * pindah tahap) memakai notifikasi yang sama, tapi TIDAK disimpan untuk
 * dilanjutkan setelah muat ulang: badannya beragam dan server tidak punya
 * pertanyaan "sudah diproses" untuk semuanya. Muat ulang menghentikannya dan
 * ditanyakan dulu (`tahanMuatUlang`). Pindah halaman di dalam aplikasi tidak.
 */
export function mulaiLacak(judul: string, total: number): string {
  nomor += 1;
  const id = `lacak-${Date.now().toString(36)}-${nomor}`;
  umumkan([
    ...daftar,
    { id, judul, selesai: 0, total, berhenti: false, dilanjutkan: false, tahanMuatUlang: true, hasil: null },
  ]);
  return id;
}

export function majukanLacak(id: string, selesai: number): void {
  ubah(id, { selesai });
}

export function harusBerhentiLacak(id: string): boolean {
  return daftar.find((k) => k.id === id)?.berhenti ?? false;
}

export function akhiriLacak(id: string, teks: string, gagal: string[]): void {
  ubah(id, { hasil: { teks, gagal } });
}

const sedangDiurus = new Set<string>();
/** Jeda sebelum bertanya ke server: permintaan yang terputus saat muat ulang bisa masih diproses server. */
const JEDA_SEBELUM_CEK_MS = 5_000;

/**
 * Dipanggil `NotifikasiKirim` saat halaman dibuka dan lalu berkala: lanjutkan
 * kiriman tersimpan milik tab ini (muat ulang), atau milik tab lain yang
 * detaknya sudah basi (tab ditutup). Server ditanya dulu siapa yang sudah
 * diproses sejak kiriman itu dimulai. Kalau server tidak menjawab, kirimannya
 * TIDAK dilanjutkan: lebih baik berhenti daripada terkirim dua kali.
 */
export async function lanjutkanTersimpan(): Promise<void> {
  const sekarang = Date.now();
  const saya = tabSaya();
  const tinggal = bacaTersimpan().filter(
    (s) =>
      !sedangDiurus.has(s.id) &&
      !daftar.some((k) => k.id === s.id) &&
      (s.pemilik === saya || sekarang - (s.detak ?? 0) > DETAK_BASI_MS),
  );
  for (const s of tinggal) {
    sedangDiurus.add(s.id);
    s.detak = Date.now();
    s.pemilik = saya;
    simpanSpek(s);
    umumkan([
      ...daftar,
      { id: s.id, judul: s.judul, selesai: s.dicoba.length, total: s.butir.length, berhenti: false, dilanjutkan: true, hasil: null },
    ]);
    await new Promise((selesai) => window.setTimeout(selesai, JEDA_SEBELUM_CEK_MS));
    const belum = s.butir.filter((b) => !s.dicoba.includes(b.lamaranId)).map((b) => b.lamaranId);
    let pasti = true;
    for (let i = 0; i < belum.length && pasti; i += 200) {
      const r = await minta('/api/hrd/kiriman', {
        action: 'STATUS_KIRIM',
        jenis: s.jenisCatatan,
        lamaranIds: belum.slice(i, i + 200),
        sejak: s.mulai,
      });
      if (!r.ok) {
        pasti = false;
        break;
      }
      for (const id of (r.json.diproses as string[] | undefined) ?? []) {
        if (!s.dicoba.includes(id)) {
          s.dicoba.push(id);
          s.sebelumMuatUlang += 1;
        }
      }
    }
    if (!pasti) {
      hapusSpek(s.id);
      ubah(s.id, {
        hasil: {
          teks:
            'Pengiriman sebelum muat ulang tidak bisa dilanjutkan karena server tidak menjawab.' +
            ` Belum diproses: ${s.butir.filter((b) => !s.dicoba.includes(b.lamaranId)).map((b) => b.nama).join(', ')}.` +
            ` ${tempatUlang(s.jenisCatatan)}`,
          gagal: [...s.gagal, ...s.dilewati],
        },
      });
      continue;
    }
    simpanSpek(s);
    ubah(s.id, { selesai: s.dicoba.length });
    void laksanakan(s);
  }
}
