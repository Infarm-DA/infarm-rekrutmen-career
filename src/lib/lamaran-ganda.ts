/**
 * Lamaran lain dari ORANG YANG SAMA — email ATAU nomor (13 November 2026; diperluas
 * 27 November 2026, keputusan pemilik) — murni, tanpa database, diuji `cek:tahap`.
 *
 * Penarikan email hanya menolak pesan yang SAMA (Message-ID); dua email dari satu
 * orang jadi dua lamaran. Dua penanda, keduanya hanya untuk HRD (kandidat tidak
 * diberi tahu apa pun):
 *
 *  - **Lamaran ganda** (kapsul kuning): lamaran lain di POSISI SAMA masih berjalan. Sejak
 *    28 November 2026 (keputusan pemilik) kapsulnya ada di KEDUA lamaran dan melompat ke
 *    pasangannya (`pasanganGanda()`). Hanya yang TERTINGGAL yang boleh ditandai ganda
 *    (`calonUtama()`), MANUAL ("Tandai sebagai ganda"); sesudah itu ia hilang dari tab
 *    kerja & statistik. Yang lebih maju tidak bisa ditandai.
 *  - **Pernah melamar** (kapsul cokelat muda): ada lamaran SEBELUMNYA di posisi APA PUN.
 *    Tidak ada masa tunggu, tidak ada penolakan otomatis.
 *
 * Tidak ada yang digabung atau ditandai otomatis.
 */
import { EMAIL_TERUSAN_HRD } from './data-uji';
import { masihBerjalan, type TabLamaran } from './tahap';
import { tabLamaranLabel } from './labels';

/**
 * Kunci pencocokan: huruf kecil, spasi tepi dibuang.
 *
 * `hrd@infarm.co.id` TIDAK dicocokkan (K-F, 24 Oktober 2026): alamat itu dipakai
 * untuk CV pelamar sungguhan yang diteruskan HRD dari kotak suratnya sendiri,
 * jadi puluhan orang berbeda berbagi satu alamat. Mencocokkannya menandai
 * mereka semua sebagai satu orang.
 */
export function kunciEmail(email: string | null | undefined): string | null {
  const k = (email ?? '').trim().toLowerCase();
  if (!k || k === EMAIL_TERUSAN_HRD) return null;
  return k;
}

/**
 * Kunci nomor: 9 digit terakhir (cara yang sama dengan "Nomor sama", `nomor-sama-db.ts`) —
 * `0812…`, `62812…`, dan `+62 812-…` jatuh ke kunci yang sama. Kurang dari 9 digit = tidak
 * dicocokkan (nomor yang tidak masuk akal tidak boleh menyatukan dua orang).
 */
export function kunciNomorPendek(nomor: string | null | undefined): string | null {
  const d = (nomor ?? '').replace(/[^0-9]/g, '');
  return d.length >= 9 ? d.slice(-9) : null;
}

/**
 * Kunci posisi untuk "posisi sama": id lowongan kalau sudah dipetakan, kalau belum
 * ketikan pelamar yang dirapikan (huruf kecil, spasi tunggal). Lamaran email yang belum
 * dipetakan tetap bisa dikenali ganda kalau ketikannya sama persis dengan nama lowongan
 * lamaran lain — lihat `posisiSama()`.
 */
export type KunciPosisi = { id: string | null; teks: string | null };
const rapikan = (t: string | null | undefined) => {
  const k = (t ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return k || null;
};
export function kunciPosisi(p: { positionId: string | null; namaLowongan?: string | null; positionApplied?: string | null }): KunciPosisi {
  return { id: p.positionId, teks: rapikan(p.positionId ? p.namaLowongan : p.positionApplied) };
}
export function posisiSama(a: KunciPosisi, b: KunciPosisi): boolean {
  if (a.id && b.id) return a.id === b.id;
  return Boolean(a.teks && b.teks && a.teks === b.teks);
}

/** Satu lamaran lain dari orang yang sama, sebagaimana dikirim ke layar. */
export type LamaranLain = {
  id: string;
  /** Tab tempat lamaran itu sekarang — dihitung `tahapLamaran()`, bukan disimpan. Lamaran GANDA: lihat `ganda`. */
  tab: TabLamaran;
  receivedAt: string;
  /** Sebutan posisi lewat `sebutanPosisi()`; `dipetakan` = pemetaan HRD, bukan ketikan. */
  posisi: string | null;
  dipetakan: boolean;
  /** Tahap tempat orangnya gugur/mundur, kalau tercatat. */
  tahapKeluar: TabLamaran | null;
  /** Label alasan tidak lolos, kalau ada kodenya. */
  alasan: string | null;
  // ---- 27 November 2026 ----
  /** Lamaran ini bertanda GANDA (tidak punya tab; `tab` diisi Inbox hanya supaya bertipe). */
  ganda: boolean;
  /** Lamaran utamanya, kalau `ganda`. */
  gandaDariId: string | null;
  /** Kapan & oleh siapa ditandai ganda (nama HRD), kalau `ganda`. */
  gandaPada?: string | null;
  gandaOleh?: string | null;
  kunciPosisi: KunciPosisi;
  /** Dikenali dari apa. */
  dikenali: 'email' | 'nomor' | 'email & nomor';
  /** Sebutan sumber lamaran ("Email lamaran", "Glints", …). */
  sumber: string;
  /** Kapan gugur/mundur. */
  keluarPada: string | null;
  /** Tahap tempat dicadangkan (tab CADANGAN). */
  tahapCadangan: TabLamaran | null;
  /** Ringkas psikotes: sesi, berapa tes selesai, kapan mulai dikerjakan. */
  psikotes: { sesiId: string; selesai: number; total: number; pada: string | null } | null;
  /** Sudah punya hasil (`adaHasilDitinjau()`) — pada tahap yang sama, lamaran inilah yang diutamakan. */
  adaHasil: boolean;
};

/**
 * Lamaran lain yang MASIH BERJALAN.
 *
 * Cadangan ikut dihitung berjalan walau tabnya "tertutup": orang yang
 * dicadangkan bisa dihidupkan lagi kapan saja, dan justru di situ dua lamaran
 * aktif untuk satu orang bisa terjadi. Bergabung, Tidak lolos, dan Mengundurkan
 * diri = riwayat. Lamaran GANDA bukan lamaran berjalan.
 */
export function lainBerjalan(tab: TabLamaran): boolean {
  return masihBerjalan(tab) || tab === 'CADANGAN';
}

/**
 * Seberapa jauh satu tahap — dasar "tahap paling jauh". Cadangan dihitung di tahap tempat
 * ia dicadangkan.
 */
const PERINGKAT: Partial<Record<TabLamaran, number>> = {
  BELUM_SCREENING: 0,
  LOLOS_CV: 1,
  PSIKOTES: 2,
  TES_TEKNIS: 3,
  INTERVIEW: 4,
  OFFERING: 5,
  BERGABUNG: 6,
};
export function peringkatTahap(tab: TabLamaran, tahapCadangan: TabLamaran | null = null): number {
  if (tab === 'CADANGAN') return PERINGKAT[tahapCadangan ?? 'BELUM_SCREENING'] ?? 0;
  return PERINGKAT[tab] ?? -1;
}

/** Lamaran yang sedang dilihat, sebagaimana dibutuhkan aturan di bawah. */
export type LamaranIni = {
  id: string;
  tab: TabLamaran;
  tahapCadangan: TabLamaran | null;
  receivedAt: string;
  kunciPosisi: KunciPosisi;
  /** Sudah ada jawaban prescreening, tes selesai, atau jawaban tes teknis (`adaHasilDitinjau()`). */
  adaHasil: boolean;
  /** Hasil APA (`sebutanHasil()`), mis. "mengirim jawaban prescreening" — untuk kalimat penolakan. */
  sebutanHasil?: string | null;
  /** Kandidat sedang mengerjakan tes lewat lamaran ini (ada attempt IN_PROGRESS). */
  sedangMengerjakan: boolean;
};

/**
 * Urutan "lamaran mana yang diutamakan" (28 November 2026, keputusan pemilik): TAHAP lebih
 * dulu, lalu — pada tahap yang SAMA — lamaran yang sudah punya hasil menang atas yang
 * belum. Hasil tidak pernah mengalahkan tahap yang lebih jauh.
 */
function bobotUtama(tab: TabLamaran, tahapCadangan: TabLamaran | null, adaHasil: boolean): number {
  return peringkatTahap(tab, tahapCadangan) * 2 + (adaHasil ? 1 : 0);
}

/**
 * Calon lamaran UTAMA untuk lamaran ini — kalau ada, lamaran ini berkapsul "Lamaran ganda".
 *
 * Syarat: orang sama (sudah dijamin pemanggil), POSISI SAMA, bukan GANDA, masih berjalan,
 * dan SAMA DIUTAMAKAN ATAU LEBIH (`bobotUtama()`: tahap lebih jauh; pada tahap yang sama,
 * yang punya hasil). Yang paling diutamakan dipilih otomatis; kalau beberapa setara,
 * semuanya dikembalikan dan HRD memilih.
 *
 * Lamaran yang paling diutamakan sendiri TIDAK berkapsul (ia utamanya). Dua lamaran yang
 * setara (tahap sama, sama-sama punya/tidak punya hasil) sama-sama berkapsul.
 */
export function calonUtama(ini: LamaranIni, lain: readonly LamaranLain[]): LamaranLain[] {
  if (!lainBerjalan(ini.tab)) return [];
  const bIni = bobotUtama(ini.tab, ini.tahapCadangan, ini.adaHasil);
  const bobot = (l: LamaranLain) => bobotUtama(l.tab, l.tahapCadangan, l.adaHasil);
  const calon = lain.filter(
    (l) =>
      !l.ganda &&
      l.id !== ini.id &&
      lainBerjalan(l.tab) &&
      posisiSama(l.kunciPosisi, ini.kunciPosisi) &&
      bobot(l) >= bIni,
  );
  if (calon.length === 0) return [];
  const puncak = Math.max(...calon.map(bobot));
  return calon.filter((l) => bobot(l) === puncak).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}

/**
 * PASANGAN kapsul "Lamaran ganda" (28 November 2026, keputusan pemilik) — kapsul ada di
 * KEDUA lamaran dan, ditekan, melompat ke pasangannya.
 *
 *  - Lamaran ini tertinggal / setara (`calonUtama()` tidak kosong) → pasangan = lamaran
 *    utamanya; `lebihMaju` = false. Lamaran ini yang boleh ditandai ganda.
 *  - Lamaran ini yang lebih maju → pasangan = lamaran yang TERTINGGAL (posisi sama, masih
 *    berjalan, bukan GANDA), terlama dulu; `lebihMaju` = true. Lamaran ini tidak bisa
 *    ditandai ganda — yang ditandai pasangannya.
 *
 * Kosong = tidak ada lamaran lain yang perlu diputuskan (tidak berkapsul).
 */
export function pasanganGanda(ini: LamaranIni, lain: readonly LamaranLain[]): { pasangan: LamaranLain[]; lebihMaju: boolean } {
  const utama = calonUtama(ini, lain);
  if (utama.length > 0) return { pasangan: utama, lebihMaju: false };
  if (!lainBerjalan(ini.tab)) return { pasangan: [], lebihMaju: false };
  const tertinggal = lain
    .filter((l) => !l.ganda && l.id !== ini.id && lainBerjalan(l.tab) && posisiSama(l.kunciPosisi, ini.kunciPosisi))
    .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  return { pasangan: tertinggal, lebihMaju: tertinggal.length > 0 };
}

/**
 * Catatan (BUKAN penghalang) saat lamaran yang sudah punya hasil akan ditandai ganda —
 * null kalau belum punya hasil. Kalimatnya menyebut hasil APA (`sebutanHasil()`).
 */
export function catatanGanda(ini: Pick<LamaranIni, 'adaHasil' | 'sebutanHasil'>): string | null {
  if (!ini.adaHasil) return null;
  return `Kandidat sudah ${ini.sebutanHasil ?? 'punya hasil'} di lamaran ini. Hasilnya tetap tersimpan; penandaan bisa dibatalkan.`;
}

/** Sebab lamaran ini TIDAK boleh ditandai ganda dari `utama` — null = boleh. Satu aturan, layar & server. */
export function sebabTidakBolehGanda(ini: LamaranIni, utama: LamaranLain | null, semuaLain: readonly LamaranLain[]): string | null {
  // "Sudah punya hasil" TIDAK menghalangi lagi (28 November 2026, keputusan pemilik):
  // lamaran yang tertinggal selalu boleh ditandai. Hasil sudah ikut menentukan mana yang
  // utama (`bobotUtama()`), dan menandai ganda tidak menghapus apa pun — hasilnya tetap
  // tersimpan, penandaan bisa dibatalkan. HRD diberi tahu lewat `catatanGanda()`.
  // Mematikan link di tengah pengerjaan memutus orang yang sedang dites (27 Nov 2026).
  if (ini.sedangMengerjakan) {
    return 'Kandidat sedang mengerjakan tes lewat lamaran ini. Tunggu sampai selesai, lalu jadikan lamaran ini utama.';
  }
  if (!utama) return 'Tidak ada lamaran lain di posisi yang sama yang masih berjalan.';
  if (!calonUtama(ini, semuaLain).some((l) => l.id === utama.id)) {
    return 'Lamaran utama harus di posisi yang sama, masih berjalan, dan tahapnya sama jauh atau lebih jauh.';
  }
  return null;
}

/**
 * Lamaran SEBELUMNYA yang terbaru (posisi apa pun, bukan GANDA) — dasar kapsul
 * "Pernah melamar …". Null = belum pernah.
 */
export function pernahMelamar(ini: Pick<LamaranIni, 'id' | 'receivedAt'>, lain: readonly LamaranLain[]): LamaranLain | null {
  const sebelum = lain
    .filter((l) => !l.ganda && l.id !== ini.id && l.receivedAt < ini.receivedAt)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return sebelum[0] ?? null;
}

/**
 * Bunyi kapsul, dihitung dari tanggal melamar lamaran sebelumnya yang terbaru sampai HARI INI
 * ("… lalu"): < 1 bulan → "N hari lalu" ("hari ini" kalau 0), < 1 tahun → "N bulan lalu"
 * (paling sedikit 1), sesudahnya "N tahun lalu".
 */
export function bunyiPernahMelamar(sebelumIso: string, sekarang: Date): string {
  const hari = Math.max(0, Math.floor((sekarang.getTime() - Date.parse(sebelumIso)) / 86_400_000));
  if (hari === 0) return 'Pernah melamar hari ini';
  if (hari < 30) return `Pernah melamar ${hari} hari lalu`;
  if (hari < 365) return `Pernah melamar ${Math.max(1, Math.floor(hari / 30))} bulan lalu`;
  return `Pernah melamar ${Math.floor(hari / 365)} tahun lalu`;
}

// ============================================================
// Riwayat lamaran kandidat ini (mockup R-02, 27 November 2026).
// ============================================================

/** Lamaran SEBELUMNYA (bukan GANDA), terbaru dulu — isi bagian "Riwayat lamaran kandidat ini". */
export function lamaranSebelumnya(ini: Pick<LamaranIni, 'id' | 'receivedAt'>, lain: readonly LamaranLain[]): LamaranLain[] {
  return lain
    .filter((l) => !l.ganda && l.id !== ini.id && l.receivedAt < ini.receivedAt)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** Potongan kalimat; `tebal` = ditulis tebal (posisi & akhir lamaran, seperti mockup). */
export type Potongan = { teks: string; tebal?: boolean };

const tglPanjang = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
/** Sebutan tahap di kalimat: Inbox = "CV" (yang diperiksa di sana memang CV-nya). */
const sebutTahap = (t: TabLamaran) => (t === 'BELUM_SCREENING' ? 'CV' : tabLamaranLabel[t].text);
const kecilAwal = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const lewat = (sumber: string) => (sumber === 'Email' ? 'email' : sumber);

/**
 * Satu paragraf untuk satu lamaran sebelumnya. `pertama` = yang terbaru (dibuka
 * "{nama} pernah melamar …"); yang lebih lama dibuka "Sebelumnya, pada …".
 * Hanya dari data yang tercatat — yang tidak tercatat tidak ditulis, tidak ditebak.
 */
export function kalimatRiwayatLamaran(nama: string, l: LamaranLain, pertama: boolean, sesudah = false): Potongan[] {
  const p: Potongan[] = [];
  const posisi = l.posisi ?? 'yang tidak tercatat';
  if (sesudah) {
    p.push({ teks: `Sesudah lamaran ini, pada ${tglPanjang(l.receivedAt)}, ${nama} melamar posisi ` }, { teks: posisi, tebal: true }, { teks: ` lewat ${lewat(l.sumber)}. ` });
  } else if (pertama) {
    p.push({ teks: `${nama} pernah melamar posisi ` }, { teks: posisi, tebal: true }, { teks: ` pada ${tglPanjang(l.receivedAt)} lewat ${lewat(l.sumber)}. ` });
  } else {
    p.push({ teks: `Sebelumnya, pada ${tglPanjang(l.receivedAt)}, ${nama} melamar posisi ` }, { teks: posisi, tebal: true }, { teks: ` lewat ${lewat(l.sumber)}. ` });
  }

  const tutup = l.tab === 'TIDAK_LOLOS' || l.tab === 'MENGUNDURKAN_DIRI';
  const jauh: TabLamaran | null = tutup ? l.tahapKeluar : l.tab === 'CADANGAN' ? l.tahapCadangan : l.tab;
  const peringkat = jauh ? peringkatTahap(jauh) : -1;
  let perjalanan = false;
  if (peringkat >= 1 && l.psikotes?.pada && l.psikotes.selesai > 0) {
    p.push({
      teks: `Lamaran itu lolos CV, lalu mengerjakan psikotes pada ${tglPanjang(l.psikotes.pada)} dan menyelesaikan ${l.psikotes.selesai} dari ${l.psikotes.total} tes. `,
    });
    perjalanan = true;
  } else if (peringkat >= 1) {
    p.push({ teks: 'Lamaran itu lolos CV. ' });
    perjalanan = true;
  }

  const alasan = l.alasan ? ` dengan alasan ${kecilAwal(l.alasan)}` : '';
  if (tutup) {
    const akhir =
      l.tab === 'TIDAK_LOLOS'
        ? l.tahapKeluar
          ? `tidak lolos di tahap ${sebutTahap(l.tahapKeluar)}`
          : 'tidak lolos'
        : l.tahapKeluar
          ? `mengundurkan diri di tahap ${sebutTahap(l.tahapKeluar)}`
          : 'mengundurkan diri';
    const kapan = l.keluarPada ? tglPanjang(l.keluarPada) : null;
    if (perjalanan) {
      p.push({ teks: kapan ? `Pada ${kapan} lamaran tersebut dinyatakan ` : 'Lamaran tersebut dinyatakan ' }, { teks: akhir, tebal: true }, { teks: `${alasan}. ` });
    } else {
      p.push({ teks: 'Lamaran itu ' }, { teks: akhir, tebal: true }, { teks: `${kapan ? ` pada ${kapan}` : ''}${alasan}. ` });
    }
  } else if (l.tab === 'BERGABUNG') {
    p.push({ teks: 'Dari lamaran itu kandidat ' }, { teks: 'bergabung', tebal: true }, { teks: '. ' });
  } else if (l.tab === 'CADANGAN') {
    p.push(
      { teks: 'Lamaran itu sekarang ' },
      { teks: `dicadangkan${l.tahapCadangan ? ` di tahap ${sebutTahap(l.tahapCadangan)}` : ''}`, tebal: true },
      { teks: '. ' },
    );
  } else {
    p.push({ teks: 'Lamaran itu masih berjalan, sekarang di tahap ' }, { teks: tabLamaranLabel[l.tab].text, tebal: true }, { teks: '. ' });
  }

  const dari = l.dikenali === 'email' ? 'alamat email' : l.dikenali === 'nomor' ? 'nomor HP' : 'alamat email dan nomor HP';
  p.push({ teks: `Kandidat dikenali dari ${dari} yang sama.` });
  return p;
}

/**
 * SATU bagian "Riwayat lamaran kandidat ini" di Detail kandidat (putaran 2, 27 November
 * 2026 — menggantikan dua bagian yang mengulang isi yang sama): SEMUA lamaran lain dari
 * orang yang sama, terbaru dulu. `sebelum`/`sesudah` = dibanding lamaran yang sedang
 * dibuka; `ganda` = lamaran bertanda GANDA (kalimat singkat). `pertama` = lamaran
 * SEBELUMNYA yang terbaru (dibuka "… pernah melamar …", R-02).
 */
export type BarisRiwayat = { l: LamaranLain; jenis: 'sebelum' | 'sesudah' | 'ganda'; pertama: boolean };
export function susunRiwayatLamaran(ini: Pick<LamaranIni, 'id' | 'receivedAt'>, lain: readonly LamaranLain[]): BarisRiwayat[] {
  const urut = lain.filter((l) => l.id !== ini.id).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const pertamaId = lamaranSebelumnya(ini, urut)[0]?.id ?? null;
  return urut.map((l) => ({
    l,
    jenis: l.ganda ? 'ganda' : l.receivedAt < ini.receivedAt ? 'sebelum' : 'sesudah',
    pertama: l.id === pertamaId,
  }));
}

/**
 * Batas tampil Riwayat lamaran (putaran 4, 27 November 2026, keputusan pemilik): hanya
 * `BATAS_RIWAYAT` lamaran SEBELUMNYA yang terbaru tampil; sisanya di balik "Tampilkan N
 * lamaran lainnya". Selalu tampil: lamaran ganda dari lamaran INI (supaya "Batalkan tanda
 * ganda" mudah dijangkau, walau jadi lebih dari 3), lamaran sesudah lamaran ini, dan lamaran
 * ganda dari lamaran lain — yang dibatasi hanya deret lamaran sebelumnya, yang bisa panjang
 * (satu nomor/email dipakai banyak lamaran). Urutan terbaru-dulu tidak berubah.
 */
export const BATAS_RIWAYAT = 3;
export function pilahRiwayat(baris: readonly BarisRiwayat[], batas = BATAS_RIWAYAT): { tampil: BarisRiwayat[]; sembunyi: BarisRiwayat[] } {
  const tampil: BarisRiwayat[] = [];
  const sembunyi: BarisRiwayat[] = [];
  let sebelum = 0;
  for (const b of baris) {
    if (b.jenis !== 'sebelum') tampil.push(b);
    else if (sebelum < batas) {
      tampil.push(b);
      sebelum += 1;
    } else sembunyi.push(b);
  }
  // Lamaran GANDA (termasuk yang ganda dari lamaran ini) tidak pernah berjenis 'sebelum',
  // jadi selalu masuk `tampil`.
  return { tampil, sembunyi };
}

/**
 * Kalimat singkat lamaran GANDA. `utama` = 'ini' kalau ditandai ganda dari lamaran yang
 * sedang dibuka; selain itu tanggal lamaran utamanya (null = sudah tidak ada).
 */
export function kalimatGanda(l: LamaranLain, utama: 'ini' | { receivedAt: string } | null): Potongan[] {
  const dari = utama === 'ini' ? 'lamaran ini' : utama ? `lamaran ${tglPanjang(utama.receivedAt)}` : 'lamaran yang sudah tidak ada';
  const kapan = l.gandaPada ? ` pada ${tglPanjang(l.gandaPada)}` : '';
  const oleh = ` oleh ${l.gandaOleh ?? 'HRD'}`;
  return [
    { teks: `Lamaran ${tglPanjang(l.receivedAt)} untuk posisi ` },
    { teks: l.posisi ?? 'yang tidak tercatat', tebal: true },
    { teks: ` lewat ${lewat(l.sumber)} ditandai sebagai ` },
    { teks: 'lamaran ganda', tebal: true },
    { teks: ` dari ${dari}${kapan}${oleh}.` },
  ];
}

// ============================================================
// U1 (27 November 2026): link psikotes KEDUA untuk orang sama + posisi sama.
// ============================================================

/**
 * Lamaran lain yang membuat link psikotes untuk lamaran ini DITOLAK: orang sama (dijamin
 * pemanggil), POSISI SAMA, bukan GANDA, masih berjalan, dan sudah memegang sesi psikotes
 * (link hidup atau tes selesai). Lamaran lama yang sudah tertutup TIDAK menghalangi —
 * di situ jalannya "Pakai hasil psikotes" (R-04). Posisi berbeda = lamaran sah.
 */
export function lamaranPemegangLink(iniKunci: KunciPosisi, lain: readonly LamaranLain[]): LamaranLain | null {
  return lain.find((l) => !l.ganda && lainBerjalan(l.tab) && posisiSama(l.kunciPosisi, iniKunci) && l.psikotes !== null) ?? null;
}

export function pesanLinkKembar(l: LamaranLain): string {
  const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(l.receivedAt));
  return `Kandidat ini sudah punya lamaran lain di posisi yang sama yang masih berjalan dan sudah memegang link psikotes (lamaran ${tgl} · ${tabLamaranLabel[l.tab].text}). Tandai salah satunya sebagai ganda lewat menu ⋯, lalu lanjutkan dari lamaran utama.`;
}
