'use client';

import { KETERANGAN_LINK_PERTAMA } from '@/lib/kunci-paket';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Modal from './Modal';
import { TanyaKaki } from './PenegasanTingkat';
import { Lencana } from './Lencana';
import type { NomorSama } from '@/lib/nomor-sama';
import type { PilihanHasilLama } from '@/lib/hasil-rujukan';
import { HURUF, TOMBOL_BARIS, TOMBOL_STATUS } from './SkalaHuruf';
import UbahTesKirim, { type TesPilihan } from './UbahTesKirim';
import { KELAS_ISIAN } from './Isian';
import { KotakPeringatan } from './KotakPeringatan';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { PeringatanCekNama } from './PeringatanCekNama';
import { IconGembok } from './Icons';
import { PenyuntingPesan } from './PenyuntingPesan';
import { TeksBerformat } from './TeksBerformat';
import { uraiBaris } from '@/lib/format-pesan';
import { jalankanKiriman, type ButirKirim } from './kiriman-berjalan';
import { tautanWa } from '@/lib/whatsapp';
import type { TabLamaran } from '@/lib/tahap';
import {
  bagiVersi,
  barisTerkunci,
  BATAS_EMAIL_SEKALI,
  cakupanTemplate,
  halanganPrescreeningWa,
  isiTemplateKiriman,
  memakaiPertanyaan,
  penandaKiriman,
  penandaTes,
  pesanBatasEmail,
  periksaTemplateKiriman,
  pratinjauTemplate,
  TAUTAN_CONTOH_PRATINJAU,
  type DataKiriman,
  type JenisKiriman,
  type PenandaTes,
  type SaluranKiriman,
} from '@/lib/template-kiriman';
import { PESAN_GAGAL_MEMUAT, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { Bagian, Info, Kaki, KartuPilih, Kepala, KELAS_ISIAN_JENDELA, Lipat, SebabMati, YangAkanTerjadi, tombolJendela, SegmenJendela, KELAS_TAUTAN_JENDELA, tombolJendelaKecil, KELAS_AREA_JENDELA, KELAS_PIL_JENDELA, KELAS_PIL_AMBER_JENDELA, KELAS_PIL_NETRAL_JENDELA } from './PolaJendela';
import { sebutanPesan } from './JendelaKerja';
import { hitungAntrean } from '@/lib/antrean-tab';
import { useBatasWaktu } from './BatasWaktuKonteks';
import { bolehUbahTemplate, KALIMAT_SUNTINGAN_SEKALI } from '@/lib/hak-template';

/**
 * Jendela kirim — satu untuk 1 atau banyak kandidat (20 Oktober 2026,
 * keputusan HRD bagian 6). Tombol di baris membukanya untuk satu orang;
 * centang + tombol di bilah tindakan membukanya untuk banyak orang. Isinya sama.
 *
 * Dipakai untuk prescreening (tab Lolos CV) dan link psikotes (tab Psikotes).
 * Kabar penolakan memakai potongan yang sama (`PesanPerLowongan`,
 * `AntreanWa`) dari `JendelaKeluar.tsx`.
 *
 * Empat hal yang jangan diubah tanpa membaca ini:
 *
 *  - **WhatsApp tidak pernah terkirim otomatis.** Antreannya satu tombol
 *    "Buka WhatsApp" per orang, statusnya "Dibuka jam" — bukan "terkirim".
 *  - **Antrean TIDAK hilang saat jendela ditutup** — disimpan pemanggilnya
 *    (`onAntrean`), dan bisa dibuka kembali dari bilah di atas tabel.
 *    Tautannya sudah terbit saat antrean disiapkan; antrean yang hilang berarti
 *    tautan hidup yang tidak pernah sampai ke siapa pun. Setelah halaman dimuat
 *    ulang, antrean disusun lagi dari `kiriman_kandidat` (status DISIAPKAN_WA)
 *    — TANPA tautan; tautannya disusun ulang per butir saat tombolnya ditekan.
 *  - **Email paling banyak `BATAS_EMAIL_SEKALI` sekaligus** (sementara, sampai
 *    antrean per jam ada). Tombolnya tetap tampil; penolakannya dibaca di
 *    jendela. Server menjaga jatah per jamnya sendiri.
 *  - **Pesan per lowongan dalam tab**, bukan satu pesan untuk semua: template
 *    dan isi tautannya berbeda per lowongan.
 *  - **Template diperiksa di layar DAN di server** dengan fungsi yang sama
 *    (`periksaTemplateKiriman()`). Yang DITOLAK mematikan tombol kirim; yang
 *    cuma PERINGATAN tampil amber dan tidak menahan (Tahap H3). Baris
 *    `{{link}}` tampil abu bergembok.
 *  - **Undangan psikotes & penolakan punya SATU template umum** (Tahap H3):
 *    suntingannya satu untuk semua tab lowongan, dan "perbarui" menyimpan
 *    template umum. Prescreening tetap per lowongan.
 */

export type KandidatKirim = {
  id: string;
  nama: string;
  email: string;
  nomor: { e164: string; tampil: string } | null;
  nomorAlasan: string | null;
  nomorMentah: string | null;
  posisi: string | null;
  positionId: string | null;
  halangan: string | null;
  /** T021: belum punya nama — sapaan pesannya "Halo," saja. */
  tanpaNama?: boolean;
  /**
   * Link BARU (`ulang`): masa berlaku & isi tes SESInya, dari server — pratinjau
   * {{isi_tes}} memakai nilai yang sama dengan pesan sungguhan.
   */
  sesiUlang?: { berlakuSampai: string; isiTes: PenandaTes } | null;
  /**
   * Tes teknis di link lama (jenis UJIAN, 24 November 2026): tes yang terbuka &
   * tetap tertutup bagi kandidat — aturan yang sama dengan Perpanjang link.
   */
  tesTerbuka?: { akanTerbuka: string[]; tetapTertutup: string[] } | null;
  /** Hasil psikotes lamaran lama orang ini (R-04, 27 Nov 2026) — hanya link psikotes pertama. */
  hasilLama?: PilihanHasilLama | null;
};

export type TemplateKirim = { perihal: string | null; isi: string; sumber: 'LOWONGAN' | 'UMUM' | 'BAWAAN' };

/** Satu versi WhatsApp tersimpan. */
export type VersiKirim = { id: string; varian: number; sebutan: string; isi: string };

/**
 * Versi yang bisa dipakai satu lowongan lewat WhatsApp. Tanpa versi tersimpan
 * = satu "versi" semu ber-id null berisi `template.WHATSAPP` (naskah bawaan
 * atau contoh awal) — supaya seluruh jalur di bawah cukup memikirkan satu
 * bentuk.
 */
export function versiLowongan(l: LowonganKirim): { id: string | null; sebutan: string | null; isi: string }[] {
  if (l.versiWa.length > 0) return l.versiWa;
  return [{ id: null, sebutan: null, isi: l.template.WHATSAPP.isi }];
}

export type LowonganKirim = {
  positionId: string | null;
  nama: string;
  isiTautan: { sow: string | null; prescreening: string[]; dilewati: string[] } | null;
  paketTes: { kode: string; nama: string; samaran: string; aktif: boolean }[] | null;
  /**
   * Link psikotes PERTAMA lowongan ini (9i 6a) — ringkasan tes teknis yang ikut
   * paket; null = lowongan sudah pernah mengirim link (paketnya terkunci).
   */
  linkPertama?: { ujian: string[] } | null;
  /** Tes teknis yang ikut link ini (alur gabung, 9i Tahap 6). */
  tesTeknis?: string[];
  /** "Ubah tes" (12 November 2026): penerima link = kunci paket; penjaga dua HRD. */
  jumlahPenerima?: number;
  diubahPada?: string | null;
  template: Record<SaluranKiriman, TemplateKirim>;
  /**
   * Versi WhatsApp aktif (27 Oktober 2026), urut A, B, C — dibagi ke kandidat
   * lewat `bagiVersi()`. Kosong = tanpa versi tersimpan; yang dipakai
   * `template.WHATSAPP` apa adanya.
   */
  versiWa: VersiKirim[];
  /**
   * Prescreening lewat WhatsApp saja (20 Oktober 2026, siang): isi
   * `{{pertanyaan}}` untuk lowongan ini — soal pustaka yang berlaku, sudah
   * jadi teks WA — dan berapa soalnya.
   */
  prescreeningWa?: {
    pertanyaan: string;
    jumlahSoal: number;
    /** Tautan SoW lowongan ini — isi `{{sow}}`; null = lowongan tanpa SoW. */
    sow: string | null;
  };
};

/**
 * Satu butir antrean WhatsApp.
 *
 * Sejak H7b (21 Oktober 2026) setiap butir yang masuk antrean DIRUJUK LEWAT
 * `kirimanId` — baris DISIAPKAN_WA di server — dan teks bertautannya baru ada
 * sesudah "Siapkan pesan", yang memeriksa ulang keadaan kandidat tepat sebelum
 * WhatsApp dibuka. `kirimanId` null = tidak pernah masuk antrean (nomor tidak
 * terbaca, atau gagal disiapkan) — butir itu hanya hidup di layar.
 */
/**
 * Nama yang muncul lebih dari sekali di satu daftar penerima (T026, uji manual
 * 20 November 2026). Dua "Budi Santoso" berjajar tidak bisa dibedakan, dan yang
 * keliru dibuka/dikeluarkan adalah orang yang salah — karena itu emailnya
 * ditulis di sebelah namanya. Huruf besar-kecil & spasi berlebih diabaikan.
 * `id` (lamaran) dihitung sekali: satu orang dengan dua butir antrean
 * (psikotes + undangan interview) bukan nama kembar.
 */
export function namaKembar(daftar: readonly { nama: string; id?: string }[]): Set<string> {
  const kunci = (n: string) => n.trim().replace(/\s+/g, ' ').toLowerCase();
  const orang = new Map<string, Set<string>>();
  daftar.forEach((d, i) => {
    const k = kunci(d.nama);
    orang.set(k, (orang.get(k) ?? new Set()).add(d.id ?? `#${i}`));
  });
  return new Set(daftar.map((d) => d.nama).filter((n) => (orang.get(kunci(n))?.size ?? 0) > 1));
}

/** Email di sebelah nama yang kembar — kosong kalau namanya tidak kembar. */
export function EmailPembeda({ nama, email, kembar }: { nama: string; email: string | null | undefined; kembar: Set<string> }) {
  if (!email || !kembar.has(nama)) return null;
  return <span className="text-meta font-normal text-jendela-abu">({email})</span>;
}

/** T05 (23 November 2026): nomor WhatsApp sama dengan lamaran aktif orang lain. Peringatan, tidak memblokir. */
function LencanaNomorSama({ n }: { n: NomorSama }) {
  return (
    <Lencana nada="amber" title={n.judul}>
      {n.teks}
    </Lencana>
  );
}

/** Sebutan jenis pesan di baris antrean WhatsApp. */
const LABEL_JENIS_ANTREAN: Record<JenisKiriman, string> = {
  PRESCREENING: 'prescreening',
  PRESCREENING_WA: 'prescreening',
  PSIKOTES: 'undangan psikotes',
  UJIAN: 'tes teknis',
  PENOLAKAN: 'kabar tidak lolos',
  UNDANGAN_INTERVIEW: 'undangan interview',
};

export type ButirAntrean = {
  kirimanId: string | null;
  lamaranId: string;
  jenis: JenisKiriman;
  nama: string;
  posisi: string | null;
  tampil: string | null;
  e164: string | null;
  /** Teks lengkap bertautan — hanya di browser, sesudah "Siapkan pesan". */
  teks: string | null;
  /**
   * Prescreening WhatsApp yang baru disiapkan: teks pesan (tanpa tautan)
   * beserta suntingan sekali pakainya. Teks itu tidak pernah disimpan server,
   * jadi hanya di sini ia bisa bertahan sampai WhatsApp dibuka.
   */
  teksLokal?: string;
  /** Prescreening WhatsApp: judul template pesan yang dibuka. */
  judul?: string;
  dibukaPada: string | null;
  /**
   * Tab Progress rekrutmen tempat butir ini ditampilkan (10 November 2026) —
   * `tabAntrean()` untuk butir dari server, tab yang sedang dibuka untuk butir
   * yang baru disiapkan. Kosong = tampil di tab mana pun.
   */
  tab?: TabLamaran | null;
  /** T018: disiapkan di halaman ini (bukan dibaca dari antrean sebelumnya). */
  baru?: boolean;
  /** Dilewati / tidak bisa lewat WA, beserta alasannya. */
  alasan: string | null;
  /**
   * WhatsApp sudah terbuka tetapi "dibuka" belum tercatat di server. `ulangi`
   * false = server MENOLAK (keadaan kandidat berubah) — pesannya tidak boleh
   * dikirim.
   */
  gagalCatat?: { pesan: string; ulangi: boolean } | null;
};

export type Antrean = {
  judul: string;
  butir: ButirAntrean[];
};

type DataKirim = {
  kandidat: KandidatKirim[];
  lowongan: LowonganKirim[];
  namaTes?: string[];
  /** Pemilih "Ubah tes" — hanya link psikotes pertama. */
  tesPilihan?: TesPilihan[];
  admin?: boolean;
};

const JUDUL: Record<'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA' | 'UJIAN', string> = {
  PRESCREENING: 'Kirim prescreening',
  PSIKOTES: 'Kirim link psikotes',
  // Saluran WhatsApp disebut di baris kecil di bawah judul (pola 2), bukan di judul.
  PRESCREENING_WA: 'Kirim prescreening',
  // Tes teknis di link /t/ lama (24 November 2026): link yang sama, template "Tes teknis".
  UJIAN: 'Kirim tes teknis',
};


/**
 * Pengganti fieldset "Suntingan ini berlaku untuk" untuk HRD biasa pada template
 * selain prescreening (putaran 3, mockup KirimHrdBiasa) — suntingan sekali pakai
 * tetap boleh; memperbarui template admin saja (route menolak 403).
 */
export function KalimatSuntinganSekali({ className = 'mt-4' }: { className?: string }) {
  return (
    <p className={`m-0 ${className} text-isi text-zinc-700`}>
      <strong className="font-semibold">{KALIMAT_SUNTINGAN_SEKALI.tebal}</strong> {KALIMAT_SUNTINGAN_SEKALI.sisa}
    </p>
  );
}

async function panggil(body: unknown): Promise<{ ok: boolean; json: Record<string, unknown> }> {
  const res = await fetch('/api/hrd/kiriman', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) return { ok: false, json: { message: PESAN_KONEKSI_PUTUS } };
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, json };
}

export default function JendelaKirim({
  jenis,
  lamaranIds,
  tutup,
  selesai,
  onAntrean,
  ulang = false,
  sama = false,
  saluranAwal,
  cekNama = [],
  nomorSama = {},
  ubahData,
}: {
  /** T05: penerima yang nomor WhatsApp-nya sama dengan lamaran aktif orang lain (lamaranId → tanda). */
  nomorSama?: Record<string, NomorSama>;
  /** Penerima bertanda "cek nama" (26 Oktober 2026) — peringatan, tidak menghalangi. */
  cekNama?: { id: string; nama: string }[];
  /** Tautan "Ubah data" di peringatan cek nama. */
  ubahData?: (id: string) => void;
  /**
   * `PRESCREENING` = lewat aplikasi (tautan /s/), `PRESCREENING_WA` = lewat
   * WhatsApp (teks bebas, WhatsApp saja, tanpa tautan apa pun).
   */
  jenis: 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA' | 'UJIAN';
  lamaranIds: string[];
  tutup: () => void;
  /** Dipanggil sesudah pengiriman email; pemanggil menyegarkan halaman. */
  /** `diproses` (T024): lamaran yang permintaannya diterima server — barisnya ditandai sampai tabel segar. */
  selesai: (kabar: string, gagal: string[], diproses?: string[]) => void;
  /**
   * Butir antrean WhatsApp yang barusan disiapkan. Pemanggilnya MEMUAT ULANG
   * antrean dari server dan menggabungkannya (H7b) — bukan memasang daftar
   * ini apa adanya di atas antrean yang belum selesai.
   */
  onAntrean: (butir: ButirAntrean[]) => void;
  /**
   * Link psikotes BARU untuk sesi yang sudah ada — sesudah link diganti lewat
   * Ganti link / Buat link baru (aksi `GANTI_LINK` / `RELINK`) (keputusan HRD 21 Oktober 2026). Tidak ada yang diterbitkan di sini; masa
   * berlakunya tidak ditanyakan karena linknya memakai masa berlaku sesinya.
   */
  ulang?: boolean;
  /**
   * Bersama `ulang`: kirim ULANG link yang SAMA (jendela "Link tes" → WhatsApp,
   * 27 November 2026). Jalur server sama; kalimatnya tidak menyebut link baru.
   */
  sama?: boolean;
  /** Saluran yang terpilih saat jendela dibuka (bawaan Email). */
  saluranAwal?: SaluranKiriman;
}) {
  const judul = ulang ? (sama ? 'Kirim ulang link tes' : 'Kirim link baru') : JUDUL[jenis];
  const [data, setData] = useState<DataKirim | null>(null);
  /**
   * Tes disusun khusus per kandidat (12 November 2026) — id lamaran → kode tes.
   * Tidak disebut = paket lowongan. Ikut di badan KIRIM kandidat itu saja.
   */
  const [tesKhusus, setTesKhusus] = useState<Record<string, string[]>>({});
  const [ubahTesFor, setUbahTesFor] = useState<string | null>(null);
  /** R-04: pakai hasil psikotes lama, atau psikotes ulang. `lewatPilih` = langkah pilihan sudah dilewati. */
  const [pilihLama, setPilihLama] = useState<'PAKAI' | 'ULANG'>('PAKAI');
  const [lewatPilih, setLewatPilih] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Prescreening WhatsApp tidak punya jalur email (keputusan HRD 4.3).
  const lewatWa = jenis === 'PRESCREENING_WA';
  const [saluran, setSaluran] = useState<SaluranKiriman>(lewatWa ? 'WHATSAPP' : (saluranAwal ?? 'EMAIL'));
  // Angka pertama = Pengaturan → Batas waktu: link tes (psikotes & tes teknis) atau link /s/ lewat aplikasi.
  const batasWaktu = useBatasWaktu();
  const [hari, setHari] = useState(jenis === 'PSIKOTES' ? batasWaktu.linkTes : batasWaktu.linkAplikasi);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [tanya, setTanya] = useState(false);
  const [pesan, setPesan] = useState<Record<string, { perihal: string; isi: string; disunting: boolean }>>({});
  const [simpanDefault, setSimpanDefault] = useState(false);
  // Hak ubah template (putaran 3): peran dari SIAPKAN (server). Selama belum terbaca
  // dianggap HRD biasa — arah salah yang aman; fieldset baru tampil sesudah ada suntingan.
  const bolehPerbarui = bolehUbahTemplate(data?.admin ? 'ADMIN' : 'HRD', jenis);
  /** Link psikotes (dua kolom): pratinjau terlipat di layar < 1100px, dan mode sunting pesannya. */
  const [lihatPratinjau, setLihatPratinjau] = useState(false);
  const [suntingPratinjau, setSuntingPratinjau] = useState(false);
  /** Kemajuan pengiriman berurutan — layar yang diam membuat orang menekan dua kali. */
  const [maju, setMaju] = useState<{ selesai: number; total: number } | null>(null);
  /**
   * Menutup jendela SELAMA mengirim (12 November 2026, model notifikasi):
   * jendelanya boleh ditutup, perulangannya jalan terus, dan kemajuan serta
   * tombol Hentikan pindah ke notifikasi di pojok (`NotifikasiKirim`).
   * Menggantikan "tanya dulu, lalu berhenti" (H7b, S5).
   */
  /**
   * Klik ganda (BUG-001, audit 28 Oktober 2026). `sibuk` baru mematikan tombol
   * di render BERIKUTNYA, jadi dua klik dalam satu frame sama-sama sempat
   * memulai pengiriman. Ref ini berlaku seketika. Server tetap yang menjaga
   * (penautan sesi bersyarat); ini cuma supaya permintaan kedua tidak berangkat.
   */
  const jalanRef = useRef(false);
  function sekali(fn: () => Promise<void>) {
    return async () => {
      if (jalanRef.current) return;
      jalanRef.current = true;
      try {
        await fn();
      } finally {
        jalanRef.current = false;
      }
    };
  }
  function mintaTutup() {
    tutup();
  }

  useEffect(() => {
    let batal = false;
    void panggil({ action: 'SIAPKAN', jenis, lamaranIds, ulang }).then(({ ok, json }) => {
      if (batal) return;
      if (!ok) {
        setError(String(json.message ?? PESAN_GAGAL_MEMUAT));
        return;
      }
      setData(json as unknown as DataKirim);
    });
    return () => {
      batal = true;
    };
  }, [jenis, lamaranIds]);

  const kunciLow = (pid: string | null) => pid ?? '__tanpa__';
  const siap = data ? data.kandidat.filter((k) => !k.halangan) : [];
  // R-04: hanya SATU kandidat, link psikotes pertama, dan orangnya memang punya hasil lama.
  const kLama = !ulang && jenis === 'PSIKOTES' && data?.kandidat.length === 1 && !data.kandidat[0].halangan ? data.kandidat[0] : null;
  const pilihanLama = kLama?.hasilLama && (kLama.hasilLama.ada || kLama.hasilLama.kurang) ? kLama.hasilLama : null;
  const pakaiLama = pilihanLama?.ada && pilihLama === 'PAKAI' ? pilihanLama.ada : null;
  /** T026: nama yang sama di daftar penerima — emailnya ikut ditulis. */
  const kembarPenerima = namaKembar(data?.kandidat ?? []);
  const terhalang = data ? data.kandidat.filter((k) => k.halangan) : [];

  /**
   * Kunci suntingan. Template UMUM (psikotes) = satu suntingan untuk semua tab
   * lowongan — kalau per lowongan, "perbarui template umum" tidak tahu
   * suntingan mana yang disimpan.
   */
  const umumSaja = cakupanTemplate(jenis) === 'UMUM';
  const kunciPesan = (l: LowonganKirim, versiId: string | null = null) =>
    `${umumSaja ? '__umum__' : kunciLow(l.positionId)}|${saluran}${saluran === 'WHATSAPP' ? `|${versiId ?? '-'}` : ''}`;

  /**
   * Versi WhatsApp per kandidat (27 Oktober 2026) — dibagi SEKALI saat data
   * termuat, acak berimbang (`bagiVersi()`): template umum dirotasi melintasi
   * seluruh antrean, prescreening per lowongan. HRD boleh menggantinya per
   * kandidat di daftar Penerima.
   */
  const [versiKandidat, setVersiKandidat] = useState<Record<string, string | null>>({});
  /** Versi yang sedang ditinjau/disunting per lowongan di bagian Pesan. */
  const [versiTampil, setVersiTampil] = useState<Record<string, string | null>>({});
  useEffect(() => {
    if (!data) return;
    const siapIni = data.kandidat.filter((k) => !k.halangan);
    const hasil: Record<string, string | null> = {};
    const kelompok = umumSaja
      ? [{ l: data.lowongan[0], ids: siapIni.map((k) => k.id) }]
      : data.lowongan.map((l) => ({
          l,
          ids: siapIni.filter((k) => kunciLow(k.positionId) === kunciLow(l.positionId)).map((k) => k.id),
        }));
    for (const { l, ids } of kelompok) {
      if (!l) continue;
      const bagian = bagiVersi(ids, versiLowongan(l).map((v) => v.id));
      for (const id of ids) hasil[id] = bagian.get(id) ?? null;
    }
    setVersiKandidat(hasil);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const kunciTampil = (l: LowonganKirim) => (umumSaja ? '__umum__' : kunciLow(l.positionId));

  /**
   * Versi yang sedang DITINJAU. Selama HRD belum memilih, yang ditinjau versi
   * milik kandidat pertama (hasil rotasi) — bukan versi pertama di daftar. Dulu
   * pratinjau satu kandidat menampilkan "Pesan 1" sementara kandidatnya
   * dirotasi ke "Pesan 2", dan yang terkirim bukan yang dibaca HRD.
   */
  function versiDitinjau(l: LowonganKirim): string | null | undefined {
    const k = kunciTampil(l);
    if (k in versiTampil) return versiTampil[k];
    const pertama = umumSaja ? siap[0] : siap.find((x) => kunciLow(x.positionId) === kunciLow(l.positionId));
    return pertama ? versiKandidat[pertama.id] : undefined;
  }

  /** Memilih versi yang ditinjau; kandidat TUNGGAL ikut dikirimi versi itu (yang dibaca = yang dikirim). */
  function pilihVersiTinjau(l: LowonganKirim, id: string | null) {
    setVersiTampil((s) => ({ ...s, [kunciTampil(l)]: id }));
    if (siap.length === 1) setVersiKandidat({ [siap[0].id]: id });
  }

  function versiDari(l: LowonganKirim, versiId: string | null | undefined) {
    const daftar = versiLowongan(umumSaja && data ? (data.lowongan[0] ?? l) : l);
    return daftar.find((v) => v.id === versiId) ?? daftar[0];
  }

  /**
   * Pesan yang berlaku untuk satu lowongan × saluran (× versi, WhatsApp) —
   * suntingan atau template. Tanpa `versiId` = versi yang sedang ditinjau.
   */
  function pesanUntuk(l: LowonganKirim, versiId?: string | null) {
    if (saluran === 'EMAIL') {
      const sunting = pesan[kunciPesan(l)];
      const t = l.template.EMAIL;
      return sunting ?? { perihal: t.perihal ?? '', isi: t.isi, disunting: false };
    }
    const v = versiDari(l, versiId === undefined ? versiDitinjau(l) : versiId);
    return pesan[kunciPesan(l, v.id)] ?? { perihal: '', isi: v.isi, disunting: false };
  }

  /** Pasangan lowongan × versi yang benar-benar dipakai kandidat — yang diperiksa. */
  function versiDipakai(l: LowonganKirim): (string | null)[] {
    if (saluran === 'EMAIL') return [null];
    const ids = siap
      .filter((k) => kunciLow(k.positionId) === kunciLow(l.positionId))
      .map((k) => versiDari(l, versiKandidat[k.id]).id);
    return [...new Set(ids)];
  }

  const lowonganDipakai = useMemo(
    () =>
      data
        ? data.lowongan.filter((l) => siap.some((k) => kunciLow(k.positionId) === kunciLow(l.positionId)))
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  /** Pemeriksa yang sama dengan server — tolak menahan, peringatan tidak. */
  function periksa(l: LowonganKirim, versiId?: string | null) {
    const p = pesanUntuk(l, versiId);
    return periksaTemplateKiriman(
      { jenis, saluran, perihal: saluran === 'EMAIL' ? p.perihal : null, isi: p.isi },
      {
        namaTesTambahan: data?.namaTes,
        untukKirim: true,
        // Hanya prescreening WhatsApp yang membawa tautan SoW lowongan.
        ...(lewatWa ? { tautanSow: l.prescreeningWa?.sow ?? null } : {}),
      },
    );
  }

  /** "Lowongan X · Pesan 2" — dipakai pesan masalah & peringatan (sebutan tampil, UX7). */
  const sebutLowVersi = (l: LowonganKirim, versiId: string | null) => {
    const daftar = versiLowongan(l);
    if (saluran !== 'WHATSAPP' || daftar.length < 2) return l.nama;
    const v = versiDari(l, versiId);
    return `${l.nama} · ${sebutanPesan(v.sebutan, Math.max(0, daftar.findIndex((x) => x.id === v.id)))}`;
  };

  // Peringatan per lowongan × versi, beserta NAMA kandidatnya — yang membaca
  // perlu tahu siapa yang menerima pesan itu, bukan cuma berapa. Tidak menahan.
  const peringatanPesan = lowonganDipakai.flatMap((l) =>
    versiDipakai(l).flatMap((vid) =>
      periksa(l, vid).peringatan.map((m) => ({
        lowongan: sebutLowVersi(l, vid),
        pesan: m,
        nama: siap
          .filter(
            (k) =>
              kunciLow(k.positionId) === kunciLow(l.positionId) &&
              (saluran === 'EMAIL' || versiDari(l, versiKandidat[k.id]).id === vid),
          )
          .map((k) => k.nama),
      })),
    ),
  );

  const masalahPesan = lowonganDipakai.flatMap((l) =>
    versiDipakai(l).flatMap((vid) => {
      const p = pesanUntuk(l, vid);
      const masalah = periksa(l, vid).tolak;
      if (lewatWa) {
        // Lowongan tanpa template sendiri hanya bisa dikirimi dengan suntingan
        // sekali pakai — contoh awal bukan template, dan aturan yang sama dipakai
        // server (`halanganPrescreeningWa()`).
        const isi = p.disunting || vid !== null ? p.isi : null;
        const h = halanganPrescreeningWa({ isi, jumlahSoal: l.prescreeningWa?.jumlahSoal ?? 0 });
        if (h) masalah.push(h);
      }
      return masalah.map((m) => `${sebutLowVersi(l, vid)}: ${m}`);
    }),
  );

  async function simpanTemplateKalauDiminta(): Promise<boolean> {
    if (!simpanDefault) return true;
    const umum = cakupanTemplate(jenis) === 'UMUM';
    // Template umum: satu suntingan per versi, disimpan sekali.
    const sasaran = umum ? lowonganDipakai.slice(0, 1) : lowonganDipakai;
    for (const l of sasaran) {
      // WhatsApp: setiap versi yang disunting disimpan ke VERSI ITU SENDIRI.
      const versi = saluran === 'WHATSAPP' ? versiLowongan(l).map((v) => v.id) : [null];
      for (const vid of versi) {
        const p = pesanUntuk(l, vid);
        if (!p.disunting || (!umum && !l.positionId)) continue;
        const { ok, json } = await panggil({
          action: 'TEMPLATE',
          jenis,
          saluran,
          positionId: umum ? null : l.positionId,
          perihal: saluran === 'EMAIL' ? p.perihal : null,
          isi: p.isi,
          ...(vid ? { templateId: vid } : {}),
        });
        if (!ok) {
          setError(`Template ${umum ? 'umum' : l.nama} tidak tersimpan: ${String(json.message ?? 'gagal')}`);
          return false;
        }
      }
    }
    return true;
  }

  function lowonganOf(k: KandidatKirim) {
    return data?.lowongan.find((l) => kunciLow(l.positionId) === kunciLow(k.positionId)) ?? null;
  }

  /**
   * R-04: hasil lama dipakai dan lowongan tanpa tes teknis — tidak ada link yang dikirim;
   * server membuat sesi yang langsung selesai (hasil siap ditinjau). Satu permintaan.
   */
  async function pakaiTanpaKirim(k: KandidatKirim, l: LowonganKirim) {
    if (!pakaiLama) return;
    setSibuk('kirim');
    setError(null);
    const p = pesanUntuk(l);
    const res = await fetchAtauGagal(
      '/api/hrd/kiriman',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'KIRIM',
          jenis: 'PSIKOTES',
          lamaranId: k.id,
          saluran: 'EMAIL',
          validForDays: hari,
          perihal: p.perihal,
          isi: p.isi,
          hasilLamaSesiId: pakaiLama.sesiId,
        }),
      },
      PESAN_KONEKSI_PUTUS,
    );
    const j = await res.json().catch(() => ({}));
    setSibuk(null);
    if (!res.ok) {
      setError(j.message ?? 'Gagal memakai hasil psikotes lama.');
      return;
    }
    selesai(`Hasil psikotes ${tglLama(pakaiLama.dikerjakanPada ?? pakaiLama.lamaranPada)} dipakai untuk ${k.nama}. Lowongan ini tanpa tes teknis, jadi tidak ada link yang dikirim — hasilnya siap ditinjau.`, [], [k.id]);
  }

  async function kirimEmail() {
    if (!data) return;
    setTanya(false);
    setSibuk('kirim');
    setError(null);
    if (!(await simpanTemplateKalauDiminta())) {
      setSibuk(null);
      return;
    }
    const sebutan = jenis === 'PRESCREENING' ? 'prescreening' : jenis === 'UJIAN' ? 'undangan tes teknis' : 'link psikotes';
    // Satu permintaan per kandidat, disimpan di peramban supaya bisa dilanjutkan
    // setelah muat ulang (B1, 12 November 2026). Lihat `kiriman-berjalan.ts`.
    const butirKirim: ButirKirim[] = [];
    for (const k of siap) {
      const l = lowonganOf(k);
      if (!l) continue;
      const p = pesanUntuk(l);
      butirKirim.push({
        lamaranId: k.id,
        nama: k.nama,
        url: '/api/hrd/kiriman',
        body: {
          action: 'KIRIM',
          jenis,
          lamaranId: k.id,
          saluran: 'EMAIL',
          validForDays: hari,
          perihal: p.perihal,
          isi: p.isi,
          ulang,
          ...(sama ? { sama: true } : {}),
          ...(tesKhusus[k.id] ? { tesKhusus: tesKhusus[k.id] } : {}),
          ...(pakaiLama && k.id === kLama?.id ? { hasilLamaSesiId: pakaiLama.sesiId } : {}),
        },
      });
    }
    let i = 0;
    const diproses: string[] = [];
    setMaju({ selesai: 0, total: butirKirim.length });
    const hasil = await jalankanKiriman(
      {
        judul: `Mengirim ${sebutan} lewat email`,
        jenisCatatan: jenis,
        jenisHasil: 'EMAIL',
        sebutan,
        butir: butirKirim,
      },
      (b, r) => {
        if (r.ok) diproses.push(b.lamaranId);
        setMaju({ selesai: ++i, total: butirKirim.length });
      },
    );
    setMaju(null);
    setSibuk(null);
    selesai(hasil.ringkas, hasil.gagal, diproses);
  }

  async function siapkanAntrean() {
    if (!data) return;
    setSibuk('antrean');
    setError(null);
    if (!(await simpanTemplateKalauDiminta())) {
      setSibuk(null);
      return;
    }
    const butir: ButirAntrean[] = [];
    const butirKirim: ButirKirim[] = [];
    const kandidatOf = new Map(siap.map((k) => [k.id, k]));
    for (const k of siap) {
      if (!k.nomor) {
        butir.push({
          kirimanId: null,
          lamaranId: k.id,
          jenis,
          nama: k.nama,
          posisi: k.posisi,
          tampil: k.nomorMentah,
          e164: null,
          teks: null,
          dibukaPada: null,
          alasan: lewatWa
            ? `${k.nomorAlasan ?? 'Nomor tidak terbaca.'} Betulkan lewat menu ⋯ → “Detail kandidat” → Edit.`
            : (k.nomorAlasan ?? 'Nomor tidak terbaca.'),
        });
        continue;
      }
      const l = lowonganOf(k);
      if (!l) continue;
      // Versi kandidat ini (rotasi atau pilihan HRD), dicatat di butirnya.
      const versiId = versiDari(l, versiKandidat[k.id]).id;
      const p = pesanUntuk(l, versiId);
      butirKirim.push({
        lamaranId: k.id,
        nama: k.nama,
        url: '/api/hrd/kiriman',
        body: {
          action: 'KIRIM',
          jenis,
          lamaranId: k.id,
          saluran: 'WHATSAPP',
          validForDays: hari,
          perihal: null,
          isi: p.isi,
          ulang,
          ...(sama ? { sama: true } : {}),
          ...(versiId ? { templateId: versiId } : {}),
          ...(tesKhusus[k.id] ? { tesKhusus: tesKhusus[k.id] } : {}),
          ...(pakaiLama && k.id === kLama?.id ? { hasilLamaSesiId: pakaiLama.sesiId } : {}),
        },
      });
    }
    const diproses = new Set<string>();
    setMaju({ selesai: 0, total: butirKirim.length });
    const hasil = await jalankanKiriman(
      {
        judul: 'Menyiapkan antrean WhatsApp',
        jenisCatatan: jenis,
        jenisHasil: 'ANTREAN_WA',
        sebutan: 'antrean WhatsApp',
        butir: butirKirim,
      },
      (b, { ok, json }) => {
        diproses.add(b.lamaranId);
        setMaju({ selesai: diproses.size, total: butirKirim.length });
        const k = kandidatOf.get(b.lamaranId);
        if (!k) return;
        // Tautannya TIDAK kembali ke sini (H7b): butirnya dirujuk lewat
        // `kirimanId`, dan teks bertautannya disusun saat "Siapkan pesan", tepat
        // sebelum WhatsApp dibuka, sesudah keadaan kandidat diperiksa ulang.
        const wa = json.wa as
          | { kirimanId: string | null; e164: string; tampil: string; teksLokal?: string; judul?: string }
          | undefined;
        butir.push({
          kirimanId: ok ? (wa?.kirimanId ?? null) : null,
          lamaranId: k.id,
          jenis,
          nama: k.nama,
          posisi: k.posisi,
          tampil: wa?.tampil ?? k.nomor?.tampil ?? k.nomorMentah,
          e164: wa?.e164 ?? null,
          teks: null,
          dibukaPada: null,
          alasan: !ok
            ? String(json.message ?? 'gagal disiapkan')
            : !wa?.kirimanId
              ? 'Link sudah dibuat, tapi gagal masuk antrean. Salin linknya lewat menu ⋯ → Salin link, lalu kirim sendiri.'
              : null,
          ...(wa?.teksLokal ? { teksLokal: wa.teksLokal } : {}),
          ...(wa?.judul ? { judul: wa.judul } : {}),
        });
      },
    );
    // Yang belum disiapkan karena Hentikan disebut di antrean, bukan hilang diam-diam.
    if (hasil.tidakDiproses.length > 0) {
      for (const b of butirKirim) {
        if (diproses.has(b.lamaranId)) continue;
        const x = kandidatOf.get(b.lamaranId);
        if (!x) continue;
        butir.push({
          kirimanId: null,
          lamaranId: x.id,
          jenis,
          nama: x.nama,
          posisi: x.posisi,
          tampil: x.nomor?.tampil ?? x.nomorMentah,
          e164: null,
          teks: null,
          dibukaPada: null,
          alasan: 'Belum disiapkan karena pengiriman dihentikan. Kirim lagi dari barisnya.',
        });
      }
    }
    setMaju(null);
    setSibuk(null);
    onAntrean(butir);
  }

  const tanpaEmail = siap.filter((k) => !k.email);
  /** Tombolnya tetap tampil walau ditolak — penolakannya sendiri yang perlu dibaca. */
  const lewatBatasEmail = saluran === 'EMAIL' && siap.length > BATAS_EMAIL_SEKALI;
  const teksMaju = maju ? ` ${maju.selesai}/${maju.total}…` : '…';
  const tanpaNomor = siap.filter((k) => !k.nomor);

  /**
   * Baris kecil di bawah judul (pola 2): nama atau jumlah kandidat + lowongan.
   * Angka tidak lagi di judul — judul menyebut tindakannya saja.
   */
  const subJudul = !data
    ? 'Memuat…'
    : [
        data.kandidat.length === 1 ? data.kandidat[0].nama : `${data.kandidat.length} kandidat`,
        lowonganDipakai.length === 1
          ? lowonganDipakai[0].nama
          : lowonganDipakai.length > 1
            ? `${lowonganDipakai.length} lowongan`
            : null,
        lewatWa ? 'lewat WhatsApp' : null,
      ]
        .filter(Boolean)
        .join(' · ');

  /**
   * Batas link psikotes — rumus yang SAMA dengan server (`createTestSession()`:
   * sekarang + hari × 24 jam). Hanya info untuk HRD di sebelah isian hari:
   * pesan ke kandidat TETAP menulis "24 jam" dan tidak pernah menyebut tanggal
   * ini (keputusan HRD 7 & 14 September 2026, ditegaskan lagi pemilik
   * 20 November 2026 — putaran 5 membatalkan {{batas_link}} putaran 4).
   */
  const batasBaru = new Date(Date.now() + hari * 24 * 60 * 60 * 1000);

  /** Sebab tombol utama mati — satu kalimat di kiri kaki (pola 6), bukan daftar. */
  const sebabMati = !data
    ? null
    : siap.length === 0
      ? 'Tidak ada kandidat yang bisa dikirimi.'
      : masalahPesan.length > 0
        ? 'Pesan belum bisa dikirim: lihat yang merah di bagian Pesan.'
        : lewatBatasEmail
          ? `Lebih dari ${BATAS_EMAIL_SEKALI} email sekaligus.`
          : null;

  const sebutanSurat =
    jenis === 'PSIKOTES'
      ? 'undangan psikotes berisi link tes'
      : jenis === 'UJIAN'
        ? 'undangan tes teknis berisi link tes yang sama'
        : 'link prescreening';
  let nomorBagian = 0;
  const nomor = () => ++nomorBagian;

  /**
   * Pemilih "Ubah tes" untuk SATU kandidat (12 November 2026). Dipakai di baris
   * penerima (banyak kandidat) DAN di kartu "Tes yang dikirim" (satu kandidat,
   * mockup J04/J05) — satu fungsi supaya keduanya tidak menyimpang.
   */
  function panelUbahTes(k: KandidatKirim) {
    if (!data || ubahTesFor !== k.id) return null;
    const l = lowonganOf(k);
    if (!l || !l.positionId) return null;
    const paket = (l.paketTes ?? []).map((x) => x.kode);
    return (
      <UbahTesKirim
        namaKandidat={k.nama}
        tesPilihan={data.tesPilihan ?? []}
        paket={paket}
        awal={tesKhusus[k.id] ?? paket}
        lowongan={{ positionId: l.positionId, nama: l.nama, jumlahPenerima: l.jumlahPenerima ?? 0, diubahPada: l.diubahPada ?? null }}
        admin={data.admin === true}
        batal={() => setUbahTesFor(null)}
        pakaiUntukKandidat={(kode) => {
          setTesKhusus((s) => {
            const baru = { ...s };
            if (kode) baru[k.id] = kode;
            else delete baru[k.id];
            return baru;
          });
          setUbahTesFor(null);
        }}
        paketLowonganDiubah={(kode, diubahPada) => {
          const pilihan = data.tesPilihan ?? [];
          setData((d) =>
            d && {
              ...d,
              lowongan: d.lowongan.map((x) =>
                x.positionId !== l.positionId
                  ? x
                  : {
                      ...x,
                      diubahPada,
                      paketTes: kode.map((kd) => {
                        const p = pilihan.find((y) => y.kode === kd);
                        return { kode: kd, nama: p?.nama ?? kd, samaran: p?.samaran ?? '', aktif: true };
                      }),
                    },
              ),
            },
          );
          // Paket baru berlaku untuk semua kandidat lowongan ini: susunan
          // khusus kandidat ini dilepas (kini sama dengan paketnya).
          setTesKhusus((s) => {
            const baru = { ...s };
            delete baru[k.id];
            return baru;
          });
          setUbahTesFor(null);
        }}
      />
    );
  }

  /** Daftar penerima — baris per kandidat beserta halangan, Ubah tes, dan pesan WA-nya. */
  const daftarPenerima = data ? (
    <ul className="divide-y divide-jendela-garis-bagian rounded-xl border border-jendela-garis-kartu">
      {data.kandidat.map((k) => (
        <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-isi">
          <span className="font-semibold text-jendela-teks">
            {k.nama}{' '}
            {/* T026: lewat email alamatnya sudah tertulis di sebelahnya. */}
            {saluran !== 'EMAIL' && <EmailPembeda nama={k.nama} email={k.email} kembar={kembarPenerima} />}
          </span>
          <span className="text-meta text-jendela-abu">
            {saluran === 'EMAIL'
              ? k.email || '(tanpa email)'
              : (k.nomor?.tampil ??
                // Kosong ≠ salah bentuk: yang kosong cukup diisi, yang salah bentuk perlu dibetulkan.
                (k.nomorMentah?.trim() ? 'nomor tidak terbaca' : 'belum ada nomor'))}
            {lowonganDipakai.length > 1 || !k.positionId ? ` · ${k.posisi ?? 'belum dipetakan'}` : ''}
          </span>
          {saluran === 'WHATSAPP' && nomorSama[k.id] && <LencanaNomorSama n={nomorSama[k.id]} />}
          {k.halangan && <Lencana nada="amber">dilewati — {k.halangan}</Lencana>}
          {/* Ubah tes (12 November 2026): tes psikotes kandidat ini saja, atau
              jadikan paket lowongan. Hanya link psikotes PERTAMA. */}
          {!k.halangan && jenis === 'PSIKOTES' && !ulang && k.positionId && (data.tesPilihan ?? []).length > 0 && (
            <span className="ml-auto flex items-center gap-2">
              {tesKhusus[k.id] && (
                <Lencana nada="amber">
                  tes diubah: {tesKhusus[k.id].map((kd) => (data.tesPilihan ?? []).find((x) => x.kode === kd)?.nama.replace(/\s*\(.*\)$/, '') ?? kd).join(', ')}
                </Lencana>
              )}
              <button
                type="button"
                onClick={() => setUbahTesFor((x) => (x === k.id ? null : k.id))}
                disabled={sibuk !== null}
                className="text-meta font-medium text-jendela-hijau underline-offset-2 hover:underline"
              >
                Ubah tes
              </button>
            </span>
          )}
          {panelUbahTes(k)}
          {/* Versi WhatsApp (27 Oktober 2026): dipilih rotasi, boleh
              diganti untuk orang ini saja. */}
          {!k.halangan && saluran === 'WHATSAPP' && (() => {
            const l = lowonganOf(k);
            const daftar = l ? versiLowongan(umumSaja ? (data.lowongan[0] ?? l) : l) : [];
            if (!l || daftar.length < 2) return null;
            return (
              <label className="ml-auto flex items-center gap-1.5 text-meta text-jendela-abu">
                <span className="sr-only">Pesan untuk {k.nama}</span>
                <select
                  value={versiDari(l, versiKandidat[k.id]).id ?? ''}
                  onChange={(e) => setVersiKandidat((s) => ({ ...s, [k.id]: e.target.value || null }))}
                  disabled={sibuk !== null}
                  className={`${KELAS_ISIAN} py-1 text-meta`}
                  aria-label={`Pesan untuk ${k.nama}`}
                >
                  {daftar.map((v, i) => (
                    <option key={v.id ?? '-'} value={v.id ?? ''}>
                      {sebutanPesan(v.sebutan, i)}
                    </option>
                  ))}
                </select>
              </label>
            );
          })()}
        </li>
      ))}
    </ul>
  ) : null;

  /** Label tombol utama — jujur soal akibatnya: berapa kandidat, lewat apa. */
  const labelKirimEmail = `Kirim email ke ${siap.length} kandidat`;

  /** Kaki bersama: sebab mati (jingga, kiri) · Batal · satu tombol utama. */
  const isiKaki = tanya && data ? (
    // Tingkat 1 di kaki (putaran 6, pola "Kirim sekarang?"): ringkasan penerima di tempat,
    // tanpa pop-up kedua. Daftar penerima & alamatnya sudah terlihat di jendela ini.
    <TanyaKaki
      pertanyaan={`Kirim email ke ${siap.length} kandidat sekarang?`}
      keterangan={`${siap.length <= 5 ? siap.map((k) => k.nama).join(', ') : `${siap.slice(0, 5).map((k) => k.nama).join(', ')}, dan ${siap.length - 5} lainnya`}. ${jenis === 'PRESCREENING' ? 'Link prescreening' : jenis === 'UJIAN' ? 'Undangan tes teknis' : 'Undangan psikotes'}, satu email per kandidat; surat yang sudah berangkat tidak bisa ditarik.`}
      labelYa="Ya, kirim"
      sedang={sibuk !== null}
      onBatal={() => setTanya(false)}
      onYa={() => void sekali(kirimEmail)()}
    />
  ) : (
    <>
      <SebabMati>{sebabMati}</SebabMati>
      <button onClick={mintaTutup} className={tombolJendela('sekunder')}>
        Batal
      </button>
      {saluran === 'EMAIL' ? (
        <button
          onClick={() => setTanya(true)}
          disabled={!data || sebabMati !== null || sibuk !== null}
          className={tombolJendela('utama')}
        >
          {/* T026: selama data dimuat tombolnya tidak berbunyi "Kirim 0 email". */}
          {sibuk === 'kirim' ? `Mengirim${teksMaju}` : !data ? 'Memuat…' : labelKirimEmail}
        </button>
      ) : (
        <button
          onClick={() => void sekali(siapkanAntrean)()}
          disabled={!data || sebabMati !== null || sibuk !== null}
          className={tombolJendela('utama')}
        >
          {sibuk === 'antrean' ? `Menyiapkan${teksMaju}` : 'Buka antrean WhatsApp'}
        </button>
      )}
    </>
  );

  /** Putaran 6: "Kirim email sekarang?" pindah ke kaki jendela (`isiKaki`). */
  const konfirmasi = null;

  /**
   * LINK PSIKOTES — tata letak DUA KOLOM (mockup pemilik M-J04, 20 November
   * 2026): kiri isian bernomor + "Yang akan terjadi", kanan pratinjau pesan.
   * Pratinjau ada di samping isian karena yang paling sering keliru di jendela
   * ini adalah pesan yang tidak sesuai isian (tanggal, posisi) — dan selisih itu
   * baru terlihat kalau keduanya berdampingan. Di bawah 1100px satu kolom,
   * pratinjau terlipat.
   *
   * Prescreening kini juga dua kolom (putaran 5, C2) — susunannya di bawah,
   * tanpa pratinjau berstabilo karena pesannya tidak membawa isian jendela ini.
   */
  if (jenis === 'PSIKOTES') {
    const kandidatContoh = siap[0] ?? null;
    const lContoh = (kandidatContoh ? lowonganOf(kandidatContoh) : null) ?? lowonganDipakai[0] ?? null;
    const pContoh = lContoh ? pesanUntuk(lContoh) : null;
    const adaPaket = (l: LowonganKirim) => (l.paketTes ?? []).length > 0 || (l.tesTeknis ?? []).length > 0;
    /**
     * Isian pratinjau — nilai yang SAMA dengan yang diisi server saat KIRIM:
     * nama & posisi kandidat pertama, {{isi_tes}} dari paket lowongannya (link
     * baru: dari sesinya). Server tetap
     * yang menulis pesan sungguhan; ini cuma bacaan HRD.
     */
    const isiContoh: DataKiriman = {
      nama: kandidatContoh && !kandidatContoh.tanpaNama ? kandidatContoh.nama : null,
      posisi: kandidatContoh?.posisi ?? lContoh?.nama ?? null,
      ...(kandidatContoh?.sesiUlang
        ? kandidatContoh.sesiUlang.isiTes
        : penandaTes({
            // Sama dengan `isiTesLowongan()`: tes khusus atau tanpa lowongan = psikotes.
            psikotes:
              !pakaiLama &&
              (Boolean(kandidatContoh && tesKhusus[kandidatContoh.id]) ||
                !lContoh?.positionId ||
                (lContoh.paketTes ?? []).length > 0),
            tesTeknis: (lContoh?.tesTeknis ?? []).length > 0,
          })),
    };
    const satuKandidat = data !== null && data.kandidat.length === 1;
    const tampilPenerima = data !== null && (data.kandidat.length > 1 || terhalang.length > 0);
    const daftarVersi = lContoh && saluran === 'WHATSAPP' ? versiLowongan(umumSaja && data ? (data.lowongan[0] ?? lContoh) : lContoh) : [];
    const versiKini = lContoh && saluran === 'WHATSAPP' ? versiDari(lContoh, versiDitinjau(lContoh)) : null;
    const sumberPesan = !lContoh
      ? null
      : saluran === 'WHATSAPP' && daftarVersi.length > 1 && versiKini
        ? sebutanPesan(versiKini.sebutan, Math.max(0, daftarVersi.findIndex((v) => v.id === versiKini.id)))
        : lContoh.template[saluran].sumber === 'BAWAAN'
          ? 'Template umum (bawaan aplikasi)'
          : 'Template umum';
    const adaSuntingan = Object.values(pesan).some((x) => x.disunting);
    const kunciSuntingContoh = lContoh ? kunciPesan(lContoh, saluran === 'WHATSAPP' ? (versiKini?.id ?? null) : null) : null;

    if (pilihanLama && kLama && !lewatPilih) {
      const lKini = lowonganOf(kLama);
      const tanpaTesTeknis = lKini !== null && (lKini.tesTeknis ?? []).length === 0;
      const h = pilihanLama.ada ?? pilihanLama.kurang!.hasil;
      const pakaiDipilih = Boolean(pilihanLama.ada) && pilihLama === 'PAKAI';
      return (
        <PilihHasilLama
          kandidat={kLama}
          pilihan={pilihanLama}
          hasil={h}
          pakai={pakaiDipilih}
          pilih={setPilihLama}
          tanpaTesTeknis={tanpaTesTeknis}
          sibuk={sibuk !== null}
          error={error}
          tutup={mintaTutup}
          lanjut={() => {
            if (pakaiDipilih && tanpaTesTeknis && lKini) void pakaiTanpaKirim(kLama, lKini);
            else setLewatPilih(true);
          }}
        />
      );
    }

    return (
      // P1 uji Preview (20 November 2026): kiriman massal (mis. 20 kandidat di 17
    // lowongan) memanjangkan kolom kiri — jendelanya dilebarkan sampai 1280px
    // supaya kartu tes bisa dua kolom. Satu kandidat tetap 1100px (mockup J04).
    <Modal tutup={mintaTutup} label={judul} lebar={data && (data.kandidat.length > 1 || lowonganDipakai.length > 1) ? 'luas' : 'pratinjau'} tinggiTetap>
        <Kepala judul={judul} sub={subJudul} tutup={mintaTutup} />
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1100px]:flex-row min-[1100px]:overflow-hidden">
          {/* ===== Kolom kiri: isian bernomor ===== */}
          <div className="flex min-w-0 flex-col gap-[22px] px-7 py-5 min-[1100px]:min-h-0 min-[1100px]:flex-[1_1_0%] min-[1100px]:overflow-y-auto min-[1100px]:border-r min-[1100px]:border-jendela-garis-bagian">
            {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
            {!data && !error && <p className="text-isi text-jendela-abu">Memuat kandidat dan template…</p>}
            {data && (
              <>
                {(cekNama.length > 0 || ulang) && (
                  <div className="space-y-2">
                    <PeringatanCekNama daftar={cekNama} ubahData={ubahData} />
                    {ulang && (
                      <Info className="m-0">
                        {sama
                          ? 'Link yang sama dengan yang dipegang kandidat — tidak ada link baru, link lama tetap hidup.'
                          : 'Link lama sudah mati. Kirim link barunya ke kandidat.'}
                      </Info>
                    )}
                  </div>
                )}
                <PeringatanDuaHrd
                  lamaranIds={lamaranIds}
                  jendela="KIRIM"
                  namaKandidat={new Map(data.kandidat.map((k) => [k.id, k.nama]))}
                />

                {/* Penerima: hanya kalau lebih dari satu orang atau ada yang dilewati —
                    satu kandidat sudah disebut di baris kecil di bawah judul. Daftar
                    dilipat (pola 3), terbuka sendiri kalau ada yang perlu dibaca. */}
                {tampilPenerima && (
                  <Bagian
                    nomor={nomor()}
                    judul="Penerima"
                    inti={
                      terhalang.length > 0
                        ? `${siap.length} kandidat dikirimi; ${terhalang.length} dilewati.`
                        : `${siap.length} kandidat dikirimi.`
                    }
                  >
                    {siap.some((k) => k.tanpaNama) && (
                      <p className="mb-2 text-meta text-jendela-amber-teks">
                        {siap.filter((k) => k.tanpaNama).length} kandidat belum punya nama. Pesan mereka dibuka dengan &ldquo;Halo,&rdquo; saja.
                      </p>
                    )}
                    <details
                      className="group"
                      open={
                        terhalang.length > 0 ||
                        ubahTesFor !== null ||
                        (saluran === 'WHATSAPP' && tanpaNomor.length > 0) ||
                        Object.keys(tesKhusus).length > 0
                      }
                    >
                      <summary className="cursor-pointer text-isi font-medium text-jendela-hijau hover:text-jendela-hijau">
                        Lihat daftar penerima
                      </summary>
                      <div className="mt-2">{daftarPenerima}</div>
                    </details>
                    {saluran === 'WHATSAPP' && lowonganDipakai.some((l) => versiLowongan(l).length > 1) && (
                      <Info>Pesan dibagi bergiliran supaya tidak berbunyi sama semua. Ganti per kandidat kalau perlu.</Info>
                    )}
                  </Bagian>
                )}

                <Bagian nomor={nomor()} judul="Tes yang dikirim">
                  <LipatBanyak
                    jumlah={lowonganDipakai.length}
                    terbuka={lowonganDipakai.some((l) => l.linkPertama && adaPaket(l))}
                  >
                  <div className={lowonganDipakai.length > 1 ? 'grid gap-2 min-[1100px]:grid-cols-2' : 'space-y-2'}>
                    {lowonganDipakai.map((l) => {
                      // "Ubah tes" di kartu hanya untuk SATU kandidat (mockup J05); untuk
                      // banyak kandidat tes diubah per orang di daftar Penerima.
                      const kSatu = satuKandidat && siap.length === 1 ? siap[0] : null;
                      const bisaUbah =
                        kSatu !== null && !ulang && !pakaiLama && Boolean(kSatu.positionId) && (data.tesPilihan ?? []).length > 0;
                      const tesTampil =
                        kSatu && tesKhusus[kSatu.id]
                          ? tesKhusus[kSatu.id].map((kd) => {
                              const t = (data.tesPilihan ?? []).find((x) => x.kode === kd);
                              return { kode: kd, nama: t?.nama ?? kd, samaran: t?.samaran ?? '', aktif: true };
                            })
                          : pakaiLama
                            ? []
                            : (l.paketTes ?? []);
                      return (
                        <div key={kunciLow(l.positionId)} className="rounded-[10px] border border-jendela-garis-kartu px-3.5 py-3">
                          {lowonganDipakai.length > 1 && <p className="mb-1.5 text-meta font-medium text-jendela-teks">{l.nama}</p>}
                          <div className="flex flex-wrap items-center gap-2">
                            {tesTampil.map((t) => (
                              <span
                                key={t.kode}
                                className="rounded-full bg-jendela-hijau-muda px-2.5 py-1 text-meta font-medium text-jendela-hijau"
                              >
                                {t.nama.replace(/\s*\(.*\)$/, '')}
                                {t.samaran && <> · {t.samaran}</>}
                                {!t.aktif && <span className="text-jendela-merah"> · dimatikan, link tidak bisa dibuat</span>}
                              </span>
                            ))}
                            {pakaiLama && (
                              <span className="text-meta text-jendela-teks">
                                Memakai hasil psikotes {tglLama(pakaiLama.dikerjakanPada ?? pakaiLama.lamaranPada)} ({pakaiLama.namaTes.map(pendekTes).join(', ')}) — kandidat tidak mengerjakan psikotes lagi.
                              </span>
                            )}
                            {!pakaiLama && tesTampil.length === 0 && (l.tesTeknis ?? []).length > 0 && (
                              <span className="text-meta text-jendela-abu">Tanpa psikotes, tes teknis saja.</span>
                            )}
                            {!pakaiLama && tesTampil.length === 0 && (l.tesTeknis ?? []).length === 0 && (
                              <span className="text-meta text-jendela-amber-teks">Belum ada paket tes.</span>
                            )}
                            {kSatu && tesKhusus[kSatu.id] && <Lencana nada="amber">diubah untuk kandidat ini</Lencana>}
                            {bisaUbah && kSatu && (
                              <button
                                type="button"
                                onClick={() => setUbahTesFor((x) => (x === kSatu.id ? null : kSatu.id))}
                                disabled={sibuk !== null}
                                className={`ml-auto ${KELAS_TAUTAN_JENDELA}`}
                              >
                                Ubah tes
                              </button>
                            )}
                          </div>
                          <p className="m-0 mt-2.5 text-meta text-jendela-abu">
                            Kandidat hanya melihat nama samaran
                            {tesTampil.length > 0 ? ` (${tesTampil.map((t) => t.samaran).filter(Boolean).join(', ')})` : ''}.{' '}
                            {(l.tesTeknis ?? []).length > 0 ? `Tes teknis: ${(l.tesTeknis ?? []).join(' · ')}.` : 'Tidak ada tes teknis.'}
                          </p>
                          {l.linkPertama && adaPaket(l) && (
                            <p className="m-0 mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-meta font-medium text-amber-900">
                              {KETERANGAN_LINK_PERTAMA}
                            </p>
                          )}
                          {kSatu && panelUbahTes(kSatu)}
                        </div>
                      );
                    })}
                  </div>
                  </LipatBanyak>
                </Bagian>

                {/* Saluran — dua kartu karena akibatnya berbeda (catatan pengiriman ada
                    atau tidak sama sekali). Tabel email vs WhatsApp di CLAUDE.md. */}
                <Bagian nomor={nomor()} judul="Cara mengirim">
                  <div role="radiogroup" aria-label="Cara mengirim" className="grid gap-2.5 sm:grid-cols-2">
                    <KartuPilih
                      aktif={saluran === 'EMAIL'}
                      onPilih={() => setSaluran('EMAIL')}
                      judul="Email"
                      ket="Dikirim aplikasi. Tercatat terkirim atau gagal."
                    />
                    <KartuPilih
                      aktif={saluran === 'WHATSAPP'}
                      onPilih={() => setSaluran('WHATSAPP')}
                      judul={siap.length > 1 ? 'WhatsApp · antrean' : 'WhatsApp'}
                      ket={
                        <>
                          Anda membuka dan mengirim sendiri. Tidak ada catatan terkirim.
                          {satuKandidat && siap[0] && (
                            <span className="mt-0.5 block">
                              {siap[0].nomor?.tampil ??
                                (siap[0].nomorMentah?.trim() ? 'Nomor tidak terbaca.' : 'Belum ada nomor.')}
                            </span>
                          )}
                        </>
                      }
                    />
                  </div>
                  {lewatBatasEmail && (
                    <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">
                      {pesanBatasEmail(siap.length)}
                    </p>
                  )}
                </Bagian>

                <Bagian nomor={nomor()} judul="Batas mengerjakan">
                  {ulang ? (
                    <p className="m-0 text-isi text-jendela-teks">
                      {satuKandidat && kandidatContoh?.sesiUlang ? (
                        <>
                          {sama ? 'Link berlaku sampai' : 'Link baru berlaku sampai'}{' '}
                          <span className="font-medium">{tanggalPendek(new Date(kandidatContoh.sesiUlang.berlakuSampai))}</span>
                          {sama ? ', tidak berubah.' : ', sama dengan link lama.'}
                        </>
                      ) : (
                        sama ? 'Masa berlaku link tidak berubah.' : 'Setiap link baru berlaku sampai tanggal yang sama dengan link lamanya.'
                      )}
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 text-isi text-jendela-teks">
                      <label className="flex items-center gap-2">
                        <span className="sr-only">Link berlaku (hari)</span>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={hari}
                          onChange={(e) => setHari(Math.min(90, Math.max(1, Number(e.target.value) || 1)))}
                          className={`${KELAS_ISIAN_JENDELA} w-20`}
                          aria-label="Link berlaku, dalam hari (1–90)"
                        />
                        <span>hari</span>
                      </label>
                      <span>
                        sampai <span className="font-medium">{tanggalPendek(batasBaru)}</span>
                      </span>
                    </div>
                  )}
                </Bagian>

                <div className="mt-auto">
                  <YangAkanTerjadi>
                    {saluran === 'EMAIL' ? (
                      <>
                        <li>
                          {satuKandidat && siap[0]
                            ? `${siap[0].nama} menerima email berisi link tes pribadi.`
                            : `${siap.length - tanpaEmail.length} kandidat menerima email berisi link tes pribadi, satu email per orang.`}
                        </li>
                        {tanpaEmail.length > 0 && <li>{tanpaEmail.length} kandidat tanpa alamat email tidak menerima apa pun.</li>}
                        {lowonganDipakai.some((l) => l.linkPertama && adaPaket(l)) && <li>{KETERANGAN_LINK_PERTAMA}</li>}
                        <li>Tidak ada salinan ke HRD. Yang gagal terkirim muncul di Surat belum terkirim.</li>
                      </>
                    ) : (
                      <>
                        <li>
                          {ulang
                            ? `Antrean WhatsApp terbuka untuk ${siap.length} kandidat.`
                            : `Link dibuat sekarang untuk ${siap.length} kandidat, lalu antrean WhatsApp terbuka.`}
                        </li>
                        <li>Anda membuka WhatsApp dan menekan Kirim sendiri, satu per satu. Aplikasi hanya mencatat jam dibukanya.</li>
                        {tanpaNomor.length > 0 && (
                          <li>{tanpaNomor.length} kandidat tanpa nomor yang terbaca tidak bisa dikirimi lewat WhatsApp.</li>
                        )}
                        {lowonganDipakai.some((l) => l.linkPertama && adaPaket(l)) && <li>{KETERANGAN_LINK_PERTAMA}</li>}
                      </>
                    )}
                    {terhalang.length > 0 && <li>{terhalang.length} kandidat dilewati dan tidak dikirimi apa pun.</li>}
                    {ulang && <li>{sama ? 'Linknya tetap yang lama; masa berlakunya tidak berubah.' : 'Link baru berlaku sampai tanggal yang sama dengan link lama.'}</li>}
                  </YangAkanTerjadi>
                </div>
              </>
            )}
          </div>

          {/* ===== Kolom kanan: pratinjau pesan ===== */}
          <div className="min-w-0 border-t border-jendela-garis-bagian bg-jendela-panel px-7 py-5 min-[1100px]:min-h-0 min-[1100px]:flex-[1.1_1_0%] min-[1100px]:overflow-y-auto min-[1100px]:border-t-0">
            {/* Di bawah 1100px pratinjau terlipat: tombol ini membukanya. Bukan
                <details>: editor & pilihan versi hidup di dalamnya, dan keadaan
                lipat harus sama dengan kolom lebar (satu tempat, satu keadaan). */}
            <button
              type="button"
              onClick={() => setLihatPratinjau((v) => !v)}
              aria-expanded={lihatPratinjau}
              className="flex w-full items-center gap-2 text-left text-dasar font-semibold text-jendela-teks min-[1100px]:hidden"
            >
              <span aria-hidden className={`text-meta text-jendela-abu transition ${lihatPratinjau ? 'rotate-90' : ''}`}>
                ▸
              </span>
              Pratinjau pesan
              {sumberPesan && <span className="text-meta font-normal text-jendela-abu">{sumberPesan}</span>}
            </button>
            <div className={`${lihatPratinjau ? 'mt-3 block' : 'hidden'} min-[1100px]:mt-0 min-[1100px]:block`}>
              <div className="mb-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h3 className="m-0 hidden text-[15px] font-semibold text-jendela-teks min-[1100px]:block">Pratinjau pesan</h3>
                {sumberPesan && <span className="hidden text-meta text-jendela-abu min-[1100px]:inline">{sumberPesan}</span>}
                {pContoh?.disunting && <Lencana nada="amber">disunting</Lencana>}
                {lContoh && (
                  <button
                    type="button"
                    onClick={() => setSuntingPratinjau((v) => !v)}
                    className="ml-auto text-isi font-medium text-jendela-hijau underline-offset-2 hover:underline"
                  >
                    {suntingPratinjau ? 'Selesai menyunting' : 'Sunting pesan'}
                  </button>
                )}
              </div>
              {lContoh && saluran === 'WHATSAPP' && daftarVersi.length > 1 && (
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <span className="text-meta text-jendela-abu">Pesan yang ditinjau</span>
                  <SegmenJendela
                    label="Pesan yang ditinjau"
                    nilai={versiKini?.id ?? ''}
                    onPilih={(id) => pilihVersiTinjau(lContoh, id || null)}
                    pilihan={daftarVersi.map((v, i) => ({
                      kunci: v.id ?? '',
                      teks: `${sebutanPesan(v.sebutan, i)}${pesan[kunciPesan(lContoh, v.id)] ? ' •' : ''}`,
                      ...(pesan[kunciPesan(lContoh, v.id)] ? { title: 'disunting untuk pengiriman ini' } : {}),
                    }))}
                  />
                </div>
              )}

              {!data && !error && <p className="text-isi text-jendela-abu">Memuat template…</p>}
              {lContoh && pContoh && kunciSuntingContoh && (
                suntingPratinjau ? (
                  <div className="space-y-2 rounded-[10px] border border-jendela-garis-kartu bg-white p-3">
                    {saluran === 'EMAIL' && (
                      <label className="block text-isi">
                        <span className="text-meta text-jendela-abu">Perihal</span>
                        <input
                          value={pContoh.perihal}
                          onChange={(e) =>
                            setPesan((s) => ({
                              ...s,
                              [kunciSuntingContoh]: { perihal: e.target.value, isi: pContoh.isi, disunting: true },
                            }))
                          }
                          className={`${KELAS_ISIAN_JENDELA} mt-1 w-full`}
                        />
                      </label>
                    )}
                    <PenyuntingPesan
                      label="Isi pesan"
                      nilai={pContoh.isi}
                      ubah={(isi) =>
                        setPesan((s) => ({
                          ...s,
                          [kunciSuntingContoh]: { perihal: pContoh.perihal, isi, disunting: true },
                        }))
                      }
                      baris={Math.min(18, Math.max(8, pContoh.isi.split('\n').length + 1))}
                    />
                    <p className="m-0 text-meta text-jendela-abu">
                      Penanda diisi per kandidat saat dikirim: {'{{nama}}'}, {'{{posisi}}'}, {'{{isi_tes}}'},{' '}
                      {'{{aturan_waktu}}'}. Baris {'{{link}}'} wajib ada. Nama
                      asli tes dan lama berlaku dalam hari ditolak.
                    </p>
                  </div>
                ) : (
                  <>
                    {data && data.kandidat.length > 1 && kandidatContoh && (
                      <p className="m-0 mb-2 text-meta text-jendela-abu">
                        Pratinjau untuk <strong className="font-medium text-jendela-teks">{kandidatContoh.nama}</strong> (kandidat
                        pertama). Nama, posisi, dan tanggal menyesuaikan tiap kandidat.
                      </p>
                    )}
                    <PratinjauPesanTes
                      perihal={saluran === 'EMAIL' ? pContoh.perihal : null}
                      isi={pContoh.isi}
                      data={isiContoh}
                    />
                    <p className="m-0 mt-2.5 text-meta text-jendela-abu">
                      Bagian bergembok selalu ada di pesan. Bagian berstabilo diambil dari isian di kiri.
                    </p>
                  </>
                )
              )}

              {/* "Suntingan ini berlaku untuk" — template UMUM: satu suntingan untuk
                  semua lowongan; "perbarui" menyimpannya ke Template pesan. */}
              {adaSuntingan && !bolehPerbarui && <KalimatSuntinganSekali />}
              {adaSuntingan && bolehPerbarui && (
                <fieldset className="mt-4 space-y-1.5 text-isi">
                  <legend className="text-isi font-semibold text-jendela-teks">Suntingan ini berlaku untuk</legend>
                  <label className="flex items-start gap-2">
                    <input type="radio" checked={!simpanDefault} onChange={() => setSimpanDefault(false)} className="mt-1" />
                    <span>
                      <strong>Pengiriman ini saja</strong>
                      <span className="block text-meta text-jendela-abu">
                        Template tidak berubah. Teks yang terkirim tetap tersimpan di riwayat kandidat.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input type="radio" checked={simpanDefault} onChange={() => setSimpanDefault(true)} className="mt-1" />
                    <span>
                      <strong>{daftarVersi.length > 1 ? 'Perbarui pesan yang disunting' : 'Perbarui template umum'}</strong>
                      <span className="block text-meta text-jendela-abu">
                        {daftarVersi.length > 1
                          ? 'Pesan bertanda • disimpan ke versinya sendiri di Template pesan.'
                          : 'Pengiriman berikutnya untuk semua lowongan memakai teks ini.'}
                      </span>
                    </span>
                  </label>
                </fieldset>
              )}

              {masalahPesan.length > 0 && (
                <ul className="mt-3 list-disc space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 pl-7 text-isi text-jendela-merah">
                  {masalahPesan.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              )}
              {/* Kotak kuning "Pesan tetap bisa dikirim, tapi perhatikan…" DIBUANG dari
                  jendela psikotes (putaran 5, keputusan pemilik): template "24 jam" adalah
                  bunyi yang benar, dan pesan psikotes tidak membawa isian yang perlu
                  diperingatkan di sini. Pesan yang DITOLAK pemeriksa tetap disebut merah
                  di atas dan tetap mematikan tombol kirim. Prescreening tetap punya
                  kotaknya ({{sow}} tanpa tautan SoW masih menuntut tindakan). */}
            </div>
          </div>
        </div>
        <Kaki>{isiKaki}</Kaki>
        {konfirmasi}
      </Modal>
    );
  }

  return (
    // Dua kolom seperti J04 (putaran 5, C2): isian di kiri, pesan di kanan —
    // pesan prescreening dibaca sambil memilih saluran, jadi keduanya terlihat bersamaan.
    <Modal tutup={mintaTutup} label={judul} lebar="pratinjau" tinggiTetap>
      <Kepala judul={judul} sub={subJudul} tutup={mintaTutup} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1100px]:flex-row min-[1100px]:overflow-hidden">
        <div className="flex min-w-0 flex-col gap-[22px] px-7 py-5 min-[1100px]:min-h-0 min-[1100px]:flex-[1_1_0%] min-[1100px]:overflow-y-auto min-[1100px]:border-r min-[1100px]:border-jendela-garis-bagian">
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>
        )}
        {!data && !error && <p className="text-isi text-jendela-abu">Memuat kandidat dan template…</p>}

        {data && (
          <>
            <PeringatanCekNama daftar={cekNama} ubahData={ubahData} />
            <PeringatanDuaHrd
              lamaranIds={lamaranIds}
              jendela="KIRIM"
              namaKandidat={new Map(data.kandidat.map((k) => [k.id, k.nama]))}
            />
            {ulang && (
                      <Info className="m-0">
                        {sama
                          ? 'Link yang sama dengan yang dipegang kandidat — tidak ada link baru, link lama tetap hidup.'
                          : 'Link lama sudah mati. Kirim link barunya ke kandidat.'}
                      </Info>
                    )}

            <Bagian
              nomor={nomor()}
              judul="Penerima"
              inti={
                terhalang.length > 0
                  ? `${siap.length} kandidat dikirimi; ${terhalang.length} dilewati.`
                  : undefined
              }
            >
              {/* T021: kandidat tanpa nama disebut sebelum dikirim. */}
              {siap.some((k) => k.tanpaNama) && (
                <p className="mb-2 text-meta text-jendela-amber-teks">
                  {siap.filter((k) => k.tanpaNama).length} kandidat belum punya nama. Pesan mereka dibuka dengan &ldquo;Halo,&rdquo; saja.
                </p>
              )}
              {daftarPenerima}
              {saluran === 'WHATSAPP' && lowonganDipakai.some((l) => versiLowongan(l).length > 1) && (
                <Info>Pesan dibagi bergiliran supaya tidak berbunyi sama semua. Ganti per kandidat kalau perlu.</Info>
              )}
            </Bagian>

            {/* Isi tautan / paket tes per lowongan — baca saja. Prescreening
                WhatsApp tidak punya tautan; yang ditampilkan isi {{pertanyaan}}. */}
            {lewatWa ? (
              <Bagian nomor={nomor()} judul="Soal prescreening">
                <IsiPertanyaanWa lowongan={lowonganDipakai} pesanUntuk={pesanUntuk} />
              </Bagian>
            ) : (
            <Bagian
              nomor={nomor()}
              judul="Isi link"
              inti="Diambil dari pemetaan lowongan."
            >
              {/* Kartu selebar isinya, bukan setengah kolom (27 Oktober 2026,
                  permintaan HRD): deret tes memanjang satu baris dulu, baru
                  turun kalau ruangnya habis. */}
              <div className="flex flex-wrap gap-2">
                {lowonganDipakai.map((l) => (
                  <div key={kunciLow(l.positionId)} className="min-w-0 max-w-full rounded-xl border border-jendela-garis-kartu p-3 text-isi">
                    <p className="font-semibold text-jendela-teks">{l.nama}</p>
                    {jenis === 'PRESCREENING' && l.isiTautan && (
                      <div className="mt-1 space-y-0.5 text-meta text-jendela-abu">
                        <p>
                          SoW: {l.isiTautan.sow ? <em>{l.isiTautan.sow}</em> : 'tidak ada'}
                        </p>
                        <p>
                          Prescreening:{' '}
                          {l.isiTautan.prescreening.length > 0
                            ? l.isiTautan.prescreening.join(' · ')
                            : 'tidak ada'}
                        </p>
                        {l.isiTautan.dilewati.length > 0 && (
                          <p className="text-jendela-amber-teks">Dilewati (belum terbit): {l.isiTautan.dilewati.join(', ')}</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Bagian>
            )}

            {/* Saluran & masa berlaku — dua kartu karena akibatnya berbeda
                (catatan pengiriman ada atau tidak sama sekali). */}
            <Bagian nomor={nomor()} judul="Cara mengirim">
              <div role="radiogroup" aria-label="Cara mengirim" className="grid gap-2 sm:grid-cols-2">
                <KartuPilih
                  aktif={saluran === 'EMAIL'}
                  mati={lewatWa}
                  onPilih={() => setSaluran('EMAIL')}
                  judul="Email"
                  ket={
                    lewatWa
                      ? 'Prescreening lewat WhatsApp tidak punya jalur email.'
                      : 'Dikirim aplikasi. Tercatat terkirim atau gagal.'
                  }
                />
                <KartuPilih
                  aktif={saluran === 'WHATSAPP'}
                  onPilih={() => setSaluran('WHATSAPP')}
                  judul={siap.length > 1 ? 'WhatsApp · antrean' : 'WhatsApp'}
                  ket="Anda membuka dan mengirim sendiri. Tidak ada catatan terkirim."
                />
              </div>
              {/* Tes teknis di link lama: masa berlakunya milik sesi (sudah diatur saat ditambahkan). */}
              {!lewatWa && !ulang && jenis !== 'UJIAN' && (
                <label className="mt-4 flex flex-wrap items-center gap-2 text-isi text-jendela-teks">
                  <span className="font-medium">Berlaku</span>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={hari}
                    onChange={(e) => setHari(Math.min(90, Math.max(1, Number(e.target.value) || 1)))}
                    className={`${KELAS_ISIAN_JENDELA} w-20`}
                  />
                  <span>hari (1–90)</span>
                </label>
              )}
              {lewatBatasEmail && (
                <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">
                  {pesanBatasEmail(siap.length)}
                </p>
              )}
            </Bagian>


            {/* Pola 5: siapa menerima apa. Undangan psikotes & link prescreening
                TIDAK memberi salinan ke HRD (`kirimUndanganTest`/
                `kirimTautanScreening` di mailer.ts tanpa tembusan) — dikatakan,
                supaya HRD tidak mencarinya di kotak masuknya. */}
            <YangAkanTerjadi>
              {saluran === 'EMAIL' ? (
                <>
                  <li>
                    {siap.length - tanpaEmail.length} kandidat menerima email {sebutanSurat}, satu email per orang.
                  </li>
                  {tanpaEmail.length > 0 && <li>{tanpaEmail.length} kandidat tanpa alamat email tidak menerima apa pun.</li>}
                  <li>Tidak ada salinan ke HRD. Yang gagal terkirim muncul di Surat belum terkirim.</li>
                </>
              ) : (
                <>
                  <li>
                    {lewatWa
                      ? `Antrean WhatsApp terbuka untuk ${siap.length - tanpaNomor.length} kandidat.`
                      : jenis === 'UJIAN'
                        ? `Antrean WhatsApp terbuka untuk ${siap.length - tanpaNomor.length} kandidat, dengan link tes yang sama.`
                        : `Link dibuat sekarang untuk ${siap.length} kandidat, lalu antrean WhatsApp terbuka.`}
                  </li>
                  <li>Anda membuka WhatsApp dan menekan Kirim sendiri, satu per satu. Aplikasi hanya mencatat jam dibukanya.</li>
                  {tanpaNomor.length > 0 && (
                    <li>{tanpaNomor.length} kandidat tanpa nomor yang terbaca tidak bisa dikirimi lewat WhatsApp.</li>
                  )}
                  {lewatWa && <li>Teks pesan dan jawaban kandidat tidak disimpan.</li>}
                </>
              )}
              {terhalang.length > 0 && <li>{terhalang.length} kandidat dilewati dan tidak dikirimi apa pun.</li>}
              {ulang && <li>{sama ? 'Linknya tetap yang lama; masa berlakunya tidak berubah.' : 'Link baru berlaku sampai tanggal yang sama dengan link lama.'}</li>}
              {jenis === 'UJIAN' && (
                <li>Tidak ada link baru: kandidat membuka link tes yang sama. Tes psikotes yang sudah selesai tidak diulang.</li>
              )}
              {/* Sama dengan Perpanjang link: psikotes yang belum pernah dimulai ikut terbuka. */}
              {jenis === 'UJIAN' &&
                siap.map((k) =>
                  k.tesTerbuka ? (
                    <li key={`terbuka-${k.id}`}>
                      {siap.length > 1 ? `${k.nama}: ` : ''}akan terbuka: {k.tesTerbuka.akanTerbuka.join(', ')}
                      {k.tesTerbuka.tetapTertutup.length > 0 ? `; tetap tertutup: ${k.tesTerbuka.tetapTertutup.join(', ')}` : ''}.
                    </li>
                  ) : null,
                )}
            </YangAkanTerjadi>
          </>
        )}
        </div>
        {data && (
          <div className="min-w-0 border-t border-jendela-garis-bagian bg-jendela-panel px-7 py-5 min-[1100px]:min-h-0 min-[1100px]:flex-[1.1_1_0%] min-[1100px]:overflow-y-auto min-[1100px]:border-t-0">
            {/* Pesan per lowongan */}
            <Bagian nomor={nomor()} judul={lowonganDipakai.length > 1 ? 'Pesan per lowongan' : 'Pesan'}>
            <PesanPerLowongan
              jenis={jenis}
              saluran={saluran}
              lowongan={lowonganDipakai}
              jumlahPer={(pid) => siap.filter((k) => kunciLow(k.positionId) === kunciLow(pid)).length}
              ambil={(l) => pesanUntuk(l)}
              ubah={(l, p) =>
                setPesan((s) => ({
                  ...s,
                  [kunciPesan(l, saluran === 'WHATSAPP' ? versiDari(l, versiDitinjau(l)).id : null)]: {
                    ...p,
                    disunting: true,
                  },
                }))
              }
              pemilihVersi={
                saluran === 'WHATSAPP'
                  ? (l) => {
                      const daftar = versiLowongan(umumSaja && data ? (data.lowongan[0] ?? l) : l);
                      if (daftar.length < 2) return null;
                      const kini = versiDari(l, versiDitinjau(l)).id;
                      return (
                        <SegmenJendela
                          label="Pesan yang ditinjau"
                          nilai={kini ?? ''}
                          onPilih={(id) => pilihVersiTinjau(l, id || null)}
                          pilihan={daftar.map((v, i) => ({
                            kunci: v.id ?? '',
                            teks: `${sebutanPesan(v.sebutan, i)}${pesan[kunciPesan(l, v.id)] ? ' •' : ''}`,
                            ...(pesan[kunciPesan(l, v.id)] ? { title: 'disunting untuk pengiriman ini' } : {}),
                          }))}
                        />
                      );
                    }
                  : undefined
              }
              simpanDefault={simpanDefault}
              setSimpanDefault={setSimpanDefault}
              bolehPerbarui={bolehPerbarui}
              adaSuntingan={Object.values(pesan).some((p) => p.disunting)}
              kandidatPertama={(l) => siap.find((k) => kunciLow(k.positionId) === kunciLow(l.positionId)) ?? null}
            />

            {masalahPesan.length > 0 && (
              <ul className="mt-3 list-disc space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 pl-7 text-isi text-jendela-merah">
                {masalahPesan.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}

            {/* Peringatan pemeriksa ({{sow}} tanpa tautan SoW, "mohon tidak
                diteruskan" dibuang, …): MEMPERINGATKAN, tidak menahan. Sengaja
                bukan bagian dari masalahPesan, yang mematikan tombol kirim. */}
            {peringatanPesan.length > 0 && (
              <div className="mt-3">
              <KotakPeringatan>
                <div>
                  <p>
                    <strong>Pesan tetap bisa dikirim, tapi perhatikan:</strong>
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {peringatanPesan.map((s) => (
                      <li key={`${s.lowongan}|${s.pesan}`}>
                        {lowonganDipakai.length > 1 && <strong>{s.lowongan}: </strong>}
                        {s.pesan}
                        {s.nama.length > 0 && <span className="block text-meta">Kandidat: {s.nama.join(', ')}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              </KotakPeringatan>
              </div>
            )}
            </Bagian>
          </div>
        )}
      </div>
      <Kaki>{isiKaki}</Kaki>
      {konfirmasi}
    </Modal>
  );
}

/**
 * Pesan per lowongan, dalam tab kalau lowongannya lebih dari satu. Dipakai juga
 * oleh jendela penolakan.
 */
export function PesanPerLowongan({
  jenis,
  saluran,
  lowongan,
  jumlahPer,
  ambil,
  ubah,
  simpanDefault,
  setSimpanDefault,
  kandidatPertama,
  pemilihVersi,
  adaSuntingan: adaSuntinganLuar,
  bolehPerbarui = true,
}: {
  /**
   * Boleh memilih "Perbarui template …"? (putaran 3) — `false` untuk HRD biasa pada
   * template selain prescreening: fieldset diganti `KalimatSuntinganSekali`.
   * Bawaan `true`: pemanggil lama tidak berubah; server tetap yang menjaga.
   */
  bolehPerbarui?: boolean;
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  lowongan: LowonganKirim[];
  jumlahPer: (positionId: string | null) => number;
  ambil: (l: LowonganKirim) => { perihal: string; isi: string; disunting: boolean };
  ubah: (l: LowonganKirim, p: { perihal: string; isi: string }) => void;
  simpanDefault: boolean;
  setSimpanDefault: (v: boolean) => void;
  /**
   * Kandidat pertama yang dipilih di satu lowongan — pratinjau prescreening
   * WhatsApp diisi untuknya (Tahap H3), bukan menampilkan penanda sebagai pil.
   */
  kandidatPertama?: (l: LowonganKirim) => { nama: string } | null;
  /**
   * Pemilih versi WhatsApp yang sedang ditinjau (27 Oktober 2026) — `ambil`
   * dan `ubah` pemanggil sudah mengikuti versi itu. Null = satu versi saja.
   */
  pemilihVersi?: (l: LowonganKirim) => import('react').ReactNode;
  /** Ada suntingan di versi mana pun — `ambil` hanya melihat versi yang ditinjau. */
  adaSuntingan?: boolean;
}) {
  const [aktif, setAktif] = useState(0);
  const [sunting, setSunting] = useState(false);
  const l = lowongan[Math.min(aktif, Math.max(0, lowongan.length - 1))];
  if (!l) return null;
  const p = ambil(l);
  const adaSuntingan = adaSuntinganLuar ?? lowongan.some((x) => ambil(x).disunting);
  const pemilih = pemilihVersi?.(l) ?? null;
  const umum = cakupanTemplate(jenis) === 'UMUM';
  const sumber =
    l.template[saluran].sumber === 'LOWONGAN'
      ? 'default lowongan'
      : jenis === 'PRESCREENING_WA'
        ? 'belum ada template (contoh awal)'
        : l.template[saluran].sumber === 'UMUM'
          ? 'template umum'
          : 'template umum (bawaan aplikasi)';
  // Pratinjau TERISI untuk prescreening WhatsApp: pesannya tidak punya tautan,
  // jadi yang diterima kandidat bisa ditampilkan utuh — SoW & soal sungguhan
  // dari lowongannya, nama kandidat pertama yang dipilih.
  const contoh = jenis === 'PRESCREENING_WA' && kandidatPertama ? kandidatPertama(l) : null;
  const terisi = contoh
    ? pratinjauTemplate(
        { perihal: null, isi: p.isi },
        {
          nama: contoh.nama,
          posisi: l.nama,
          pertanyaan: l.prescreeningWa?.pertanyaan ?? null,
          sow: l.prescreeningWa?.sow ?? null,
        },
      )
    : null;

  return (
    // Judul "Pesan" digambar pemanggil sebagai `Bagian` bernomor (pola 3).
    <section>
      {lowongan.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-1.5" role="tablist">
          {lowongan.map((x, i) => (
            <button
              key={x.positionId ?? 'tanpa'}
              role="tab"
              aria-selected={i === aktif}
              onClick={() => {
                setAktif(i);
                setSunting(false);
              }}
              className={`rounded-full border px-3 py-1 text-isi ${
                i === aktif ? 'border-jendela-hijau bg-jendela-hijau-muda font-semibold text-jendela-hijau' : 'border-jendela-garis-isian text-jendela-abu'
              }`}
            >
              {x.nama} · {jumlahPer(x.positionId)}
            </button>
          ))}
        </div>
      )}

      {pemilih && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-meta text-jendela-abu">Pesan yang ditinjau</span>
          {pemilih}
        </div>
      )}

      <div className="rounded-xl border border-jendela-garis-kartu">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-jendela-garis-bagian px-3.5 py-2">
          <p className="text-meta text-jendela-abu">
            {jenis === 'PSIKOTES'
              ? 'Undangan psikotes'
              : jenis === 'UJIAN'
                ? 'Undangan tes teknis'
                : jenis === 'PRESCREENING' || jenis === 'PRESCREENING_WA'
                ? 'Prescreening'
                : 'Penolakan'}
            {saluran === 'WHATSAPP' ? ' WA' : ''} — {l.nama} ({sumber})
          </p>
          {p.disunting && <Lencana nada="amber">disunting</Lencana>}
          <button onClick={() => setSunting((v) => !v)} className={tombolJendelaKecil('sekunder')}>
            {sunting ? 'Selesai menyunting' : 'Sunting pesan'}
          </button>
        </div>
        {saluran === 'EMAIL' && (
          <label className="block border-b border-jendela-garis-bagian px-3.5 py-2 text-isi">
            <span className="text-meta text-jendela-abu">Perihal: </span>
            {sunting ? (
              <input
                value={p.perihal}
                onChange={(e) => ubah(l, { perihal: e.target.value, isi: p.isi })}
                className={`${KELAS_AREA_JENDELA} mt-1 w-full`}
              />
            ) : (
              <TeksBerpenanda teks={p.perihal} />
            )}
          </label>
        )}
        {sunting ? (
          <PenyuntingPesan
            label="Isi pesan"
            nilai={p.isi}
            ubah={(isi) => ubah(l, { perihal: p.perihal, isi })}
            baris={Math.min(18, Math.max(8, p.isi.split('\n').length + 1))}
            className="p-2"
          />
        ) : terisi && contoh ? (
          <div className="px-3.5 py-3 text-isi text-jendela-teks">
            <p className="text-meta text-jendela-abu">
              Pratinjau untuk <strong className="text-jendela-teks">{contoh.nama}</strong>
              {jumlahPer(l.positionId) > 1 ? ' (kandidat pertama)' : ''}.
            </p>
            <div className="mt-2 whitespace-pre-wrap rounded-xl rounded-bl-sm bg-jendela-hijau-muda px-3.5 py-3 leading-5">
              <TeksBerformat teks={terisi.teks} />
            </div>
            {terisi.kosong.length > 0 && (
              <p className="mt-1.5 text-meta text-jendela-amber-teks">
                Kosong di pesan ini: {terisi.kosong.map((k) => `{{${k}}}`).join(', ')}.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-0.5 px-3.5 py-3 text-isi text-jendela-teks">
            {p.isi.split('\n').map((baris, i) => {
              const kunci = barisTerkunci(jenis, baris);
              return kunci === 'WAJIB_ADA' ? (
                <p key={i} className="flex items-start gap-2 rounded-md bg-jendela-inisial px-2 py-1 text-jendela-abu">
                  <IconGembok className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="flex-auto">
                    <TeksBerpenanda teks={baris} />
                  </span>
                  <span className="shrink-0 text-meta font-medium text-soil">wajib ada</span>
                </p>
              ) : kunci === 'DISARANKAN' ? (
                <p key={i} className="flex items-start gap-2 rounded-md bg-jendela-latar px-2 py-1">
                  <span className="flex-auto whitespace-pre-wrap">
                    <TeksBerpenanda teks={baris} />
                  </span>
                  <span className="shrink-0 text-meta font-medium text-jendela-abu">
                    disarankan
                  </span>
                </p>
              ) : (
                <p key={i} className="min-h-[1.2em] whitespace-pre-wrap">
                  <TeksBerpenanda teks={baris} />
                </p>
              );
            })}
          </div>
        )}
      </div>
      {/* Aturan penanda dilipat (pola 3): dibaca saat menyunting, bukan tiap kali mengirim. */}
      <Lipat ringkas="Aturan penanda di pesan">
        <div className="space-y-1 text-meta text-jendela-abu">
          {jenis === 'PSIKOTES' && (
            <p className="m-0">
              Baris {'{{link}}'} wajib ada. Nama asli tes dan masa berlaku dalam hari ditolak. Kalimat
              “disarankan” boleh diubah.
            </p>
          )}
          {jenis === 'PRESCREENING_WA' ? (
            <p className="m-0">
              Penanda yang diisi per kandidat: {'{{nama}}'}, {'{{posisi}}'}, {'{{pertanyaan}}'} (soal dari
              pustaka, opsional), dan {'{{sow}}'} (link SoW dari Rincian lowongan).
            </p>
          ) : (
            <p className="m-0">
              Penanda diisi per kandidat saat dikirim: {'{{nama}}'}, {'{{posisi}}'}
              {jenis !== 'PENOLAKAN' && <>, {'{{link}}'}</>}
              {(jenis === 'PRESCREENING' || jenis === 'UJIAN') && <>, {'{{tenggat}}'}</>}.
            </p>
          )}
        </div>
      </Lipat>

      {adaSuntingan && !bolehPerbarui && <KalimatSuntinganSekali className="mt-3" />}
      {adaSuntingan && bolehPerbarui && (
        <fieldset className="mt-3 space-y-1.5 text-isi">
          <legend className="text-isi font-semibold text-jendela-teks">Suntingan ini berlaku untuk</legend>
          <label className="flex items-start gap-2">
            <input type="radio" checked={!simpanDefault} onChange={() => setSimpanDefault(false)} className="mt-1" />
            <span>
              <strong>Pengiriman ini saja</strong>
              <span className="block text-meta text-jendela-abu">
                {jenis === 'PRESCREENING_WA'
                  ? 'Template tidak berubah. Yang tercatat hanya judul template, bukan teks pesannya.'
                  : 'Template default tidak berubah. Teks yang terkirim tetap tersimpan di riwayat kandidat.'}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" checked={simpanDefault} onChange={() => setSimpanDefault(true)} className="mt-1" />
            <span>
              <strong>
                {pemilih
                  ? 'Perbarui pesan yang disunting'
                  : umum
                    ? 'Perbarui template umum'
                    : 'Perbarui template default lowongan ini'}
              </strong>
              <span className="block text-meta text-jendela-abu">
                {pemilih
                  ? 'Pesan bertanda • disimpan ke versinya sendiri di Template pesan.'
                  : umum
                    ? 'Pengiriman berikutnya untuk semua lowongan memakai teks ini.'
                    : 'Pengiriman berikutnya untuk lowongan yang disunting memakai teks ini.'}
              </span>
            </span>
          </label>
        </fieldset>
      )}
    </section>
  );
}

/**
 * Isi `{{pertanyaan}}` per lowongan — prescreening WhatsApp (mockup
 * LolosCV-KirimWA, "Lihat isi {{pertanyaan}}"). Tertutup secara bawaan; kalau
 * pesannya tidak memakai penanda itu, dikatakan apa adanya.
 */
function IsiPertanyaanWa({
  lowongan,
  pesanUntuk,
}: {
  lowongan: LowonganKirim[];
  pesanUntuk: (l: LowonganKirim) => { isi: string };
}) {
  return (
    <section className="space-y-2">
      {/* Judul bagian ("Soal prescreening") digambar pemanggil. */}
      {lowongan.map((l) => (
        <details key={l.positionId ?? 'tanpa'} className="rounded-xl border border-jendela-garis-kartu text-isi">
          <summary className="cursor-pointer px-3.5 py-2 font-semibold text-jendela-teks">
            {l.nama}
            <span className="ml-2 font-normal text-meta text-jendela-abu">
              {memakaiPertanyaan(pesanUntuk(l).isi)
                ? `${l.prescreeningWa?.jumlahSoal ?? 0} soal dari pustaka`
                : 'pesan tidak memakai {{pertanyaan}}, soal ditulis langsung di pesan'}
            </span>
          </summary>
          <div className="border-t border-jendela-garis-bagian px-3.5 py-3">
            {l.prescreeningWa && l.prescreeningWa.jumlahSoal > 0 ? (
              <pre className="whitespace-pre-wrap font-sans text-isi text-jendela-teks">{l.prescreeningWa.pertanyaan}</pre>
            ) : (
              <p className="text-meta text-jendela-abu">Lowongan ini belum punya soal prescreening yang terbit.</p>
            )}
            <p className="mt-2 text-meta text-jendela-abu">
              Disusun otomatis dari pustaka prescreening lowongan: bernomor, pilihan ganda ditulis a/b/c, judul
              bagian tidak dinomori.
            </p>
          </div>
        </details>
      ))}
    </section>
  );
}

/** "Jum, 27 Nov 2026" — tanggal batas di isian (mockup J04). Selalu WIB. Info untuk HRD saja — pesan ke kandidat tetap "24 jam". */
function tanggalPendek(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d) +
    // Jam ikut, sama dengan pesan: link mati pada jam pembuatannya, bukan akhir hari.
    ` · ${new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(d).replace(':', '.')} WIB`;
}

/**
 * Penanda sementara di pratinjau: nilai isian dibungkus \uE000…\uE001 dan
 * `{{link}}` diganti \uE002 SEBELUM diisi `isiTemplateKiriman()` — pengisi yang
 * sama dengan pengiriman (baris `{{aturan_waktu}}` kosong ikut dibuang, spasi
 * sebelum tanda baca dirapikan). Sesudahnya penandanya dipecah jadi stabilo dan
 * kotak bergembok. Karakter Unicode area pribadi: tidak mungkin diketik HRD.
 */
const S_MULAI = '\uE000';
const S_AKHIR = '\uE001';
const S_LINK = '\uE002';
const POLA_SENTINEL = /(\uE000[^\uE001]*\uE001|\uE002)/g;

function bungkusNilai(data: DataKiriman): DataKiriman {
  const hasil: DataKiriman = {};
  for (const [k, v] of Object.entries(data) as [keyof DataKiriman, string | null | undefined][]) {
    hasil[k] = v && v.trim() ? `${S_MULAI}${v.trim()}${S_AKHIR}` : v;
  }
  return hasil;
}

/** Satu potongan teks pratinjau: stabilo untuk nilai isian, gembok untuk link. */
function PotonganPratinjau({ teks }: { teks: string }) {
  return (
    <>
      {teks.split(POLA_SENTINEL).map((x, i) =>
        x === S_LINK ? (
          <span
            key={i}
            className="inline-flex items-center gap-1.5 rounded-md border border-jendela-garis-hijau-muda bg-jendela-kartu-aktif px-2 py-0.5 font-medium text-jendela-hijau"
          >
            <IconGembok className="h-3.5 w-3.5 shrink-0" />
            {TAUTAN_CONTOH_PRATINJAU}
          </span>
        ) : x.startsWith(S_MULAI) ? (
          <mark key={i} className="rounded bg-jendela-stabilo px-1 text-inherit">
            {x.slice(1, -1)}
          </mark>
        ) : (
          // Sentinel yang terbelah gaya (*…* di tengah nilai) tidak tampil sebagai kotak kosong.
          <Fragment key={i}>{x.replace(/[-]/g, '')}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Pratinjau undangan psikotes (mockup J04): perihal, lalu isi berformat;
 * `{{link}}` jadi kotak hijau bergembok (selalu ada, tidak bisa dihapus dari
 * pesan yang sah), nilai dari isian di kiri (nama, posisi, isi tes, tanggal
 * batas) distabilo. Pengisinya `isiTemplateKiriman()` yang dipakai server, jadi
 * yang dibaca HRD = yang diterima kandidat, kecuali linknya.
 */
function PratinjauPesanTes({ perihal, isi, data }: { perihal: string | null; isi: string; data: DataKiriman }) {
  const terbungkus = { ...bungkusNilai(data), link: S_LINK };
  const isiTerisi = isiTemplateKiriman(isi, terbungkus);
  const perihalTerisi = perihal === null ? null : isiTemplateKiriman(perihal, terbungkus).teks;
  const baris = isiTerisi.teks.replace(/\r\n/g, '\n').split('\n');
  return (
    <div className="rounded-[10px] border border-jendela-garis-kartu bg-white px-5 py-[18px] text-isi leading-[1.65] text-jendela-pesan">
      {perihalTerisi !== null && (
        <p className="m-0 mb-3 border-b border-jendela-garis-bagian pb-2.5 text-meta text-jendela-abu">
          Perihal: <PotonganPratinjau teks={perihalTerisi} />
        </p>
      )}
      {baris.map((b, i) =>
        b.trim() === S_LINK ? (
          // Baris link berdiri sendiri: kotak selebar pesan, seperti mockup.
          <div
            key={i}
            className="my-1 flex items-center gap-2 rounded-lg border border-jendela-garis-hijau-muda bg-jendela-kartu-aktif px-3 py-2 font-medium text-jendela-hijau"
          >
            <IconGembok className="h-3.5 w-3.5 shrink-0" />
            {TAUTAN_CONTOH_PRATINJAU}
          </div>
        ) : b.trim() === '' ? (
          <div key={i} className="h-3" aria-hidden />
        ) : (
          <p key={i} className="m-0 whitespace-pre-wrap">
            {uraiBaris(b).map((r, j) => {
              let isiRuas: React.ReactNode = <PotonganPratinjau teks={r.teks} />;
              if (r.miring) isiRuas = <em>{isiRuas}</em>;
              if (r.tebal) isiRuas = <strong className="font-semibold">{isiRuas}</strong>;
              return <Fragment key={j}>{isiRuas}</Fragment>;
            })}
          </p>
        ),
      )}
      {isiTerisi.kosong.length > 0 && (
        <p className="m-0 mt-2 text-meta text-jendela-amber-teks">
          Kosong di pesan ini: {isiTerisi.kosong.map((k) => `{{${k}}}`).join(', ')}.
        </p>
      )}
    </div>
  );
}

/** Penanda {{…}} tampil sebagai pil hijau muda (mockup). */
/** Satu baris berpenanda: `{{x}}` jadi pil, `*tebal*`/`_miring_` digambar (26 Oktober 2026). */
function TeksBerpenanda({ teks }: { teks: string }) {
  return (
    <>
      {uraiBaris(teks).map((r, j) => {
        let isi: React.ReactNode = r.teks.split(/(\{\{[^{}]*\}\})/g).map((x, i) =>
          /^\{\{[^{}]*\}\}$/.test(x) ? (
            <span key={i} className="rounded-full bg-jendela-hijau-muda px-1.5 text-label font-semibold text-jendela-hijau">
              {x}
            </span>
          ) : (
            <span key={i}>{x}</span>
          ),
        );
        if (r.miring) isi = <em>{isi}</em>;
        if (r.tebal) isi = <strong className="font-semibold">{isi}</strong>;
        return <span key={j}>{isi}</span>;
      })}
    </>
  );
}

/**
 * Antrean WhatsApp — satu tombol "Buka WhatsApp" per orang. Statusnya
 * "Dibuka jam", bukan "terkirim": WhatsApp tidak punya catatan pengiriman.
 *
 * ## Tiga langkah per butir, dan urutannya yang menjaga (H7b, 21 Oktober 2026)
 *
 * 1. **Siapkan pesan** — server memeriksa ulang keadaan kandidat (masih di
 *    tabnya, belum dibuka siapa pun, linknya masih yang itu) lalu menyusun teks
 *    dengan link BERLAKU terbaru. Selalu, juga untuk butir yang barusan
 *    disiapkan: kandidat bisa ditolak atau linknya diganti di antara keduanya.
 * 2. **Buka WhatsApp** — tautan sungguhan (`target=_blank`); membukanya dari
 *    dalam `fetch` dihentikan pemblokir sembulan.
 * 3. **"Dibuka jam" baru ditulis SETELAH server mencatatnya.** Dulu ditulis
 *    lebih dulu dan kegagalannya ditelan: butir yang tidak tercatat muncul lagi
 *    di antrean, lalu kandidatnya dikirimi dua kali.
 *
 * Selama langkah 1 atau 3 berjalan, seluruh tombol butir itu terkunci.
 */
export function AntreanWa({
  antrean,
  ubah,
  tutup,
  kirimLewatEmail,
  onDibuka,
  memuat = false,
  emailButir,
  nomorSamaButir,
}: {
  /** T05: tanda "Nomor sama" per lamaran. Opsional. */
  nomorSamaButir?: (lamaranId: string) => NomorSama | null;
  /**
   * Antrean sedang dibaca ulang dari server (putaran 5) — "Siapkan pesan"
   * ditahan sampai selesai, supaya pesan yang disiapkan tidak tertimpa hasil
   * muat yang datang belakangan.
   */
  memuat?: boolean;
  antrean: Antrean;
  /** Pembaru STATE — selalu dipanggil dengan fungsi, bukan nilai basi. */
  ubah: (f: (a: Antrean | null) => Antrean | null) => void;
  tutup: () => void;
  /** Nomor tidak terbaca → tawarkan email. Null kalau jenis ini tidak bisa. */
  kirimLewatEmail: ((b: ButirAntrean) => void) | null;
  /** Satu butir tercatat dibuka — pemanggil menyegarkan tabel di belakangnya. */
  onDibuka: () => void;
  /** Email per lamaran, untuk membedakan nama kembar (T026). Opsional. */
  emailButir?: (lamaranId: string) => string | null;
}) {
  /** Butir yang sedang menunggu server — kuncinya terkunci sampai jawabannya datang. */
  const [sibuk, setSibuk] = useState<Record<string, 'siapkan' | 'catat'>>({});
  const kunciButir = (b: ButirAntrean) => b.kirimanId ?? `${b.jenis}|${b.lamaranId}`;
  /** T018: ada butir dari halaman ini DAN dari antrean sebelumnya. */
  const campur = antrean.butir.some((b) => b.baru) && antrean.butir.some((b) => !b.baru);
  const bisaWa = antrean.butir.filter((b) => b.kirimanId && !b.alasan);
  const berikut = bisaWa.find((b) => !b.dibukaPada);
  const berikutKunci = berikut ? kunciButir(berikut) : null;
  /** T026: nama kembar di antrean — email dibaca pemanggil (butir tidak membawanya). */
  const kembarAntrean = namaKembar(antrean.butir.map((b) => ({ nama: b.nama, id: b.lamaranId })));

  /**
   * Updater, bukan salinan `antrean` dari render ini: jawaban yang datang
   * belakangan untuk butir A tidak boleh menimpa perubahan butir B yang terjadi
   * sementara itu (temuan S3).
   */
  function gantiButir(kunci: string, ubahan: Partial<ButirAntrean>) {
    ubah((a) => (a ? { ...a, butir: a.butir.map((x) => (kunciButir(x) === kunci ? { ...x, ...ubahan } : x)) } : a));
  }
  function setSibukButir(kunci: string, nilai: 'siapkan' | 'catat' | null) {
    setSibuk((s) => {
      const t = { ...s };
      if (nilai) t[kunci] = nilai;
      else delete t[kunci];
      return t;
    });
  }

  async function siapkanButir(b: ButirAntrean) {
    const kunci = kunciButir(b);
    if (!b.kirimanId || sibuk[kunci]) return;
    setSibukButir(kunci, 'siapkan');
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TAUTAN_WA', kirimanId: b.kirimanId }),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : {};
    setSibukButir(kunci, null);
    if (!res) {
      // Jaringan — butirnya tetap bisa dicoba lagi.
      gantiButir(kunci, { gagalCatat: { pesan: 'Koneksi terputus saat menyiapkan pesan. Coba lagi.', ulangi: false } });
      return;
    }
    if (!res.ok) {
      gantiButir(kunci, { alasan: String(json.message ?? 'Pesan tidak bisa disiapkan.'), teks: null, gagalCatat: null });
      return;
    }
    gantiButir(kunci, {
      // Prescreening WhatsApp yang baru disiapkan memakai teks hasil suntingan
      // sekali pakainya; yang lain memakai teks dari server (link terbaru).
      teks: b.teksLokal ?? String(json.teks),
      e164: String(json.e164),
      tampil: String(json.tampil),
      gagalCatat: null,
      ...(!b.teksLokal && typeof json.judul === 'string' ? { judul: json.judul } : {}),
    });
  }

  async function catatDibuka(b: ButirAntrean) {
    const kunci = kunciButir(b);
    if (!b.kirimanId) return;
    setSibukButir(kunci, 'catat');
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DIBUKA_WA', kirimanId: b.kirimanId, ...(b.judul ? { judul: b.judul } : {}) }),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : {};
    setSibukButir(kunci, null);
    if (res?.ok) {
      gantiButir(kunci, { dibukaPada: String(json.pada ?? new Date().toISOString()), gagalCatat: null });
      onDibuka();
      return;
    }
    if (res && res.status === 409) {
      // Server MENOLAK: keadaan kandidat berubah sejak pesan disiapkan.
      gantiButir(kunci, {
        gagalCatat: {
          pesan: `WhatsApp sudah terbuka, tapi jangan tekan Kirim: ${String(json.message ?? 'kandidat ini sudah tidak layak dikirimi pesan ini.')}`,
          ulangi: false,
        },
        teks: null,
      });
      return;
    }
    gantiButir(kunci, {
      gagalCatat: {
        pesan:
          'WhatsApp sudah terbuka, tapi belum tercatat. Kalau pesannya sudah Anda kirim, tekan ' +
          '“Catat sebagai dibuka” dan jangan buka lagi.',
        ulangi: true,
      },
    });
  }

  const jam = (iso: string) =>
    new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

  return (
    <Modal
      tutup={tutup}
      label={antrean.judul}
      lebar="kerja"
      tinggiTetap
      judul={antrean.judul}
      // Hanya yang masih bisa dibuka atau sudah dibuka (review HRD #4) — butir yang
      // dilewati tidak dihitung sebagai kandidat antrean.
      keterangan={`${antrean.butir.filter((b) => b.dibukaPada || !b.alasan).length} kandidat · antrean WhatsApp`}
      keteranganKaki="Jendela ini aman ditutup. Antreannya bisa dilanjutkan nanti."
      kaki={
        <button onClick={tutup} className={tombolJendela('sekunder')}>
          Tutup
        </button>
      }
    >
      {/* Gaya mockup (putaran 5, C2): satu bagian bernomor, daftar dalam kartu
          bergaris, tombol & lencana gaya jendela. Isi & urutan kerja tidak berubah. */}
      <div>
        <Bagian
          nomor={1}
          judul="Buka WhatsApp satu per satu"
          kanan={
            <span className="text-isi text-jendela-abu">
              {hitungAntrean(antrean.butir).dibuka} dari {hitungAntrean(antrean.butir).total} dibuka · boleh tidak berurutan
            </span>
          }
        >
        <Info className="m-0 mb-3">
          Beri jeda antarpesan supaya nomor Anda tidak ditandai spam. “Siapkan pesan” memeriksa ulang kandidat dan memakai
          link yang berlaku sekarang.
        </Info>
        <ol className="m-0 list-none divide-y divide-jendela-garis-bagian rounded-xl border border-jendela-garis-kartu p-0">
          {antrean.butir.map((b, i) => {
            const kunci = kunciButir(b);
            const menunggu = sibuk[kunci];
            return (
              <li key={kunci} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-dasar">
                <span className="w-5 text-meta text-jendela-abu">{i + 1}</span>
                <span className="min-w-0 flex-auto">
                  <span className="block font-semibold text-jendela-teks">
                    {b.nama} <EmailPembeda nama={b.nama} email={emailButir?.(b.lamaranId)} kembar={kembarAntrean} />
                  </span>
                  {(() => {
                    const n = nomorSamaButir?.(b.lamaranId);
                    return n ? <span className="mt-0.5 block"><LencanaNomorSama n={n} /></span> : null;
                  })()}
                  <span className="block text-meta text-jendela-abu">
                    {b.posisi ?? '—'}
                    {/* Jenis pesan SELALU disebut (review HRD 9 Desember 2026): prescreening
                        lama, kabar tidak lolos, dan undangan bisa bercampur di satu antrean,
                        dan "Dari pengiriman sebelumnya" tidak mengatakan pesan apa. */}
                    {` · ${LABEL_JENIS_ANTREAN[b.jenis]}`}
                  </span>
                  {campur && !b.baru && <span className="block text-meta text-jendela-abu">Disiapkan sebelumnya</span>}
                </span>
                <span className="text-meta text-jendela-teks">{b.tampil ?? '—'}</span>
                {b.alasan ? (
                  <>
                    <span className={KELAS_PIL_AMBER_JENDELA}>{b.kirimanId ? 'Dilewati' : 'Tidak bisa lewat WA'}</span>
                    <span className="w-full pl-8 text-meta text-jendela-amber-teks">{b.alasan}</span>
                    {kirimLewatEmail && !b.kirimanId && (b.jenis === 'PRESCREENING' || b.jenis === 'PSIKOTES') && (
                      <button onClick={() => kirimLewatEmail(b)} className={tombolJendelaKecil('sekunder')}>
                        Kirim lewat email
                      </button>
                    )}
                  </>
                ) : b.dibukaPada ? (
                  <>
                    <span className={KELAS_PIL_JENDELA}>Dibuka {jam(b.dibukaPada)}</span>
                    {/* Membuka ulang pesan yang SAMA, tanpa dicatat lagi — untuk
                        jendela WhatsApp yang tertutup sebelum Kirim ditekan. */}
                    {b.teks && (
                      <a
                        href={tautanWa(b.e164!, b.teks)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Pesan yang sama. Jangan dikirim dua kali."
                        className={tombolJendelaKecil('sekunder')}
                      >
                        Buka lagi
                      </a>
                    )}
                  </>
                ) : (
                  <>
                    <span className={kunci === berikutKunci ? KELAS_PIL_AMBER_JENDELA : KELAS_PIL_NETRAL_JENDELA}>
                      {menunggu === 'catat' ? 'Mencatat…' : kunci === berikutKunci ? 'Berikutnya' : 'Menunggu'}
                    </span>
                    {b.gagalCatat?.ulangi ? (
                      <button
                        onClick={() => void catatDibuka(b)}
                        disabled={Boolean(menunggu)}
                        className={tombolJendelaKecil('utama')}
                      >
                        {menunggu === 'catat' ? 'Mencatat…' : 'Catat sebagai dibuka'}
                      </button>
                    ) : b.teks ? (
                      menunggu ? (
                        <button disabled className={tombolJendelaKecil('sekunder')}>
                          Buka WhatsApp
                        </button>
                      ) : (
                        <a
                          href={tautanWa(b.e164!, b.teks)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => void catatDibuka(b)}
                          className={tombolJendelaKecil(kunci === berikutKunci ? 'utama' : 'sekunder')}
                        >
                          Buka WhatsApp
                        </a>
                      )
                    ) : (
                      <button
                        onClick={() => void siapkanButir(b)}
                        disabled={Boolean(menunggu) || memuat}
                        className={tombolJendelaKecil('sekunder')}
                      >
                        {memuat ? 'Memuat antrean…' : menunggu === 'siapkan' ? 'Menyiapkan…' : 'Siapkan pesan'}
                      </button>
                    )}
                    {b.gagalCatat && (
                      <span
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-meta ${
                          b.gagalCatat.ulangi
                            ? 'border-rose-200 bg-rose-50 text-rose-900'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        {b.gagalCatat.pesan}
                      </span>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ol>
        </Bagian>
      </div>
    </Modal>
  );
}


/**
 * Kartu paket tes per lowongan (P1 uji Preview, 20 November 2026): sampai empat
 * lowongan tampil langsung; lebih dari itu dilipat jadi satu baris supaya kolom
 * kiri tidak memanjang. Terbuka sendiri kalau ada peringatan yang perlu dibaca.
 */
function LipatBanyak({ jumlah, terbuka, children }: { jumlah: number; terbuka: boolean; children: React.ReactNode }) {
  if (jumlah <= 4) return <>{children}</>;
  return (
    <details open={terbuka} className="group">
      <summary className="cursor-pointer list-none text-isi text-jendela-hijau underline hover:text-jendela-hijau-sentuh [&::-webkit-details-marker]:hidden">
        Paket tes untuk {jumlah} lowongan · <span className="group-open:hidden">Lihat</span>
        <span className="hidden group-open:inline">Tutup</span>
      </summary>
      <div className="mt-2.5">{children}</div>
    </details>
  );
}

/** "Tes PAPI Kostick (Tes A)" → "PAPI Kostick" — sebutan ringkas seperti mockup R-04. */
function pendekTes(n: string): string {
  return n.replace(/\s*\(.*\)$/, '').replace(/^Tes /, '');
}

/** "24 Apr 2026" — tanggal hasil lama (R-04). */
function tglLama(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
}
const tglLamaPanjang = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

/**
 * Langkah PILIHAN sebelum kirim psikotes (mockup R-04, 27 November 2026): kandidat sudah
 * punya hasil psikotes dari lamaran lama. "Pakai hasil" hanya kalau lengkap untuk paket
 * lowongan ini (keputusan pemilik); kalau tidak, hanya "Psikotes ulang" + tes yang kurang.
 */
function PilihHasilLama({
  kandidat,
  pilihan,
  hasil,
  pakai,
  pilih,
  tanpaTesTeknis,
  sibuk,
  error,
  tutup,
  lanjut,
}: {
  kandidat: KandidatKirim;
  pilihan: PilihanHasilLama;
  hasil: NonNullable<PilihanHasilLama['ada']>;
  pakai: boolean;
  pilih: (p: 'PAKAI' | 'ULANG') => void;
  tanpaTesTeknis: boolean;
  sibuk: boolean;
  error: string | null;
  tutup: () => void;
  lanjut: () => void;
}) {
  const tgl = hasil.dikerjakanPada ?? hasil.lamaranPada;
  const kelasKartu = (aktif: boolean) =>
    `flex cursor-pointer items-start gap-3 rounded-xl px-3.5 py-3 ${aktif ? 'border-2 border-brand-600 bg-brand-25' : 'border border-zinc-200 bg-white hover:border-zinc-300'}`;
  return (
    <Modal
      lebar="link"
      skala="nama"
      tahan={sibuk}
      tutup={tutup}
      label={`Kirim psikotes · ${kandidat.nama}`}
      judulKecil="Kirim psikotes"
      judul={kandidat.nama}
      keterangan={
        <span className="mt-1 flex flex-wrap items-center gap-2">
          {[kandidat.posisi, 'Psikotes & Tes teknis'].filter(Boolean).join(' · ')}
          {pilihan.pernahMelamar && (
            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-soil-100 px-2 py-px text-[11.5px] font-semibold text-soil-600">
              {pilihan.pernahMelamar}
            </span>
          )}
        </span>
      }
      kaki={
        <>
          <button type="button" onClick={tutup} disabled={sibuk} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
            Batal
          </button>
          <button type="button" onClick={lanjut} disabled={sibuk} className={`${TOMBOL_STATUS} !rounded-[9px] !py-2`}>
            {sibuk ? 'Menyimpan…' : pakai && tanpaTesTeknis ? 'Pakai hasil & selesai' : 'Lanjut ke kirim link'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 rounded-[10px] border border-soil-200 bg-soil-25 px-3.5 py-3 text-justify text-[13.5px] leading-relaxed text-zinc-700">
          Kandidat ini sudah punya hasil psikotes dari lamaran <b>{hasil.posisi ?? 'lain'}</b> (dikerjakan {tglLamaPanjang(tgl)},{' '}
          {hasil.selesai} dari {hasil.total} tes selesai).{' '}
          {pilihan.ada
            ? 'Pilih apakah hasil itu dipakai lagi atau kandidat mengerjakan psikotes ulang.'
            : `Hasil itu belum lengkap untuk lowongan ini (kurang: ${pilihan.kurang!.tesKurang.map(pendekTes).join(', ')}), jadi kandidat mengerjakan psikotes ulang.`}
        </p>
        <h3 className={`${HURUF.judulBagian} m-0`}>Psikotes</h3>
        {pilihan.ada && (
          <label className={kelasKartu(pakai)}>
            <input type="radio" name="hasil-lama" checked={pakai} onChange={() => pilih('PAKAI')} className="mt-1 accent-brand-600" />
            <span className="min-w-0">
              <span className={`${HURUF.judulBaris} block`}>Pakai hasil psikotes {tglLama(tgl)}</span>
              <span className="mt-0.5 block text-[12.5px] text-zinc-600">
                {hasil.namaTes.map(pendekTes).join(', ')} · kandidat tidak mengerjakan psikotes lagi.{' '}
                {tanpaTesTeknis
                  ? 'Lowongan ini tanpa tes teknis, jadi tidak ada link yang dikirim — hasilnya langsung siap ditinjau.'
                  : 'Lowongan ini punya tes teknis, jadi link hanya berisi tes teknis.'}
              </span>
              <a href={`/hrd/sessions/${hasil.sesiId}/hasil`} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[13px] font-semibold text-brand-600 hover:text-brand-700">
                Lihat hasilnya dulu ↗
              </a>
            </span>
          </label>
        )}
        <label className={kelasKartu(!pakai)}>
          <input type="radio" name="hasil-lama" checked={!pakai} onChange={() => pilih('ULANG')} className="mt-1 accent-brand-600" />
          <span className="min-w-0">
            <span className={`${HURUF.judulBaris} block`}>Psikotes ulang</span>
            <span className="mt-0.5 block text-[12.5px] text-zinc-600">
              Kandidat mengerjakan semua tes dari awal. Hasil lama tetap tersimpan di lamaran lama.
            </span>
          </span>
        </label>
        {error && <p className="m-0 rounded-[10px] bg-rose-50 p-3 text-[13px] text-rose-700">{error}</p>}
      </div>
    </Modal>
  );
}
