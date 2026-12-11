'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from './Modal';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { KotakPeringatan } from './KotakPeringatan';
import { SaklarSegmen } from './SaklarSegmen';
import { EmailPembeda, namaKembar, PesanPerLowongan, versiLowongan, type ButirAntrean, type LowonganKirim } from './JendelaKirim';
import { bolehUbahTemplate } from '@/lib/hak-template';
import { jalankanKiriman, type ButirKirim } from './kiriman-berjalan';
import { PilihAlasanTidakLolos } from './PilihAlasanTidakLolos';
import { Pilihan } from './Pilihan';
import {
  PilihPosisiRingkas,
  posisiAwal,
  type KandidatPemetaan,
  type OpsiLowongan,
} from './PemilihLowonganKandidat';
import { cariAlasan, kurangTidakLolos, labelAlasan, periksaPilihAlasan, pilihanAlasan } from '@/lib/alasan-aturan';
import { useAlasan } from './AlasanKonteks';
import { tabLamaranLabel } from '@/lib/labels';
import type { OfferDeclineReason } from '@prisma/client';
import { bagiVersi, BATAS_EMAIL_SEKALI, pesanBatasEmail, periksaTemplateKiriman } from '@/lib/template-kiriman';
import type { TabLamaran } from '@/lib/tahap';
import { bolehBatalMundur, kabarTidakLolosUntuk, peringatanTidakLolos, type JalurTidakLolos, type KabarTidakLolos } from '@/lib/tidak-lolos';
import { TanyaKaki } from './PenegasanTingkat';
import { tingkatMundur } from '@/lib/penegasan';
import { PESAN_GAGAL_MEMUAT, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { Bagian, Info, KartuPilih, KELAS_ISIAN_JENDELA, KELAS_ISIAN_KURANG, Lipat, SebabMati, YangAkanTerjadi, tombolJendela, DaftarBagian, KELAS_AREA_JENDELA, KELAS_CENTANG_JENDELA } from './PolaJendela';
import { IsianAlasanDaftarHitam, type IsianAlasanDh } from './JendelaDaftarHitam';
import { BERLAKU_BAWAAN, periksaIsianDaftarHitam } from '@/lib/daftar-hitam';
import { JendelaKerja, sebutanPesan } from './JendelaKerja';

/**
 * Tidak lolos — 1 atau banyak kandidat (20 Oktober 2026, keputusan HRD
 * bagian 7). Mengikuti mockup `Inbox-TidakLolos`.
 *
 * - **Alasan = dropdown WAJIB** di semua tab (26 Oktober 2026, keputusan
 *   HRD), disimpan sebagai kode. Kotak alasan bebas dibuang; catatan yang
 *   sudah diketik di jendela tinjauan ikut sebagai catatan tambahan.
 * - **Inbox: posisi WAJIB per kandidat** (26 Oktober 2026), pemilih yang sama
 *   dengan "Pindahkan ke Lolos CV". Server menjaganya juga.
 * - **Kabar**: Email (tercatat terkirim/gagal) · WhatsApp (antrean yang dibuka
 *   HRD sendiri) · Tidak dikabari (hanya dicatat).
 * - **Template penolakan SATU bunyi di tahap mana pun** (21 Oktober 2026),
 *   dan sejak Tahap H3 SATU untuk semua lowongan (template umum per saluran).
 *   Suntingannya satu untuk semua tab lowongan; "perbarui" menyimpan template
 *   umum. Diperiksa `periksaTemplateKiriman()` di layar sebelum dikirim.
 * - Tahap tempat orangnya gugur dicatat server (`tahapKeluar`).
 *
 * Satu permintaan per kandidat lewat route lamaran, berurutan — yang gagal
 * disebut namanya. Aksinya dipilih `pilihTidakLolos()` (`tidak-lolos.ts`)
 * per kandidat oleh pemanggil, dan server memeriksanya ulang dengan aturan
 * yang sama (21 Oktober 2026).
 *
 * Sengaja TIDAK digabung ke `JendelaKirim` (keputusan HRD 20 Oktober 2026):
 * alasan, "Tidak dikabari", dan tahap gugur hanya ada di sini. Yang memang sama
 * — pesan per lowongan, antrean WhatsApp, batas email — dipakai dari sana.
 */
export type KandidatKeluar = {
  id: string;
  nama: string;
  email: string;
  /** Dari `pilihTidakLolos()` — server memeriksanya ulang. */
  aksi: JalurTidakLolos;
};

// Label isian huruf biasa (pola 3): label HURUF KAPITAL kecil dibuang dari jendela.
/** Label isian jendela kecil — gaya mockup: 12px abu di atas isian (putaran 5). */
const labelBagian = 'text-meta text-jendela-abu';

export default function JendelaTidakLolos({
  kandidat: kandidatAwal,
  tahap,
  alasanAwal,
  pemetaan,
  penolakanMenyala,
  tutup,
  selesai,
  onAntrean,
  cekNama = [],
  ubahData,
  dilewati = [],
}: {
  /** Massal: yang tidak memenuhi syarat ("nama: sebab") — tidak ikut ditandai, disebut di jendela (9g). */
  dilewati?: string[];
  /** Penerima bertanda "cek nama" (26 Oktober 2026) — peringatan, tidak menghalangi. */
  cekNama?: { id: string; nama: string }[];
  /** Tautan "Ubah data" di peringatan cek nama. */
  ubahData?: (id: string) => void;
  kandidat: KandidatKeluar[];
  /** Tab tempat kandidatnya sekarang — jadi "gugur di …". */
  tahap: TabLamaran;
  /**
   * Catatan yang sudah diketik di jendela tinjauan (Tinjau jawaban / Tinjau
   * hasil) — disimpan sebagai catatan TAMBAHAN di samping
   * kode alasan.
   */
  alasanAwal?: string;
  /** Inbox: pemetaan lowongan per kandidat (wajib). Tab lain: tidak disebut. */
  pemetaan?: { kandidat: KandidatPemetaan[]; lowongan: OpsiLowongan[] };
  /** Surat penolakan dinyalakan lewat env — kalau mati, "Email" hanya mencatat. */
  penolakanMenyala: boolean;
  tutup: () => void;
  /** `dilewati` = ditolak aturan (409) — pemanggil menampilkannya di kotak AMBER, bukan galat. */
  selesai: (kabar: string, gagal: string[], dilewati?: string[]) => void;
  /** Butir antrean WhatsApp — pemanggil memuat ulang antrean dari server (H7b). */
  onAntrean: (butir: ButirAntrean[]) => void;
}) {
  const daftarAlasan = useAlasan();
  /** Catatan untuk alasan bercatatan wajib (Pengaturan → Alasan). */
  const [catatanAlasan, setCatatanAlasan] = useState('');
  const [kabar, setKabar] = useState<'EMAIL' | 'WHATSAPP' | 'TIDAK'>(penolakanMenyala ? 'EMAIL' : 'TIDAK');
  const [alasanKode, setAlasanKode] = useState<string>('');
  /**
   * Alasan per kandidat (keputusan 9g, 30 Oktober 2026): satu alasan untuk
   * semua, atau ditentukan per kandidat — yang diisi di baris kandidat menang
   * atas alasan untuk semua.
   */
  const [alasanPer, setAlasanPer] = useState<Record<string, string>>({});
  const alasanUntuk = (id: string): string => alasanPer[id] || alasanKode;
  /**
   * T020: kandidat yang dikeluarkan di langkah "Periksa daftar" — tanpa kembali
   * dan mengisi ulang alasan & saluran. Aturan massal tetap mengikuti pilihan
   * awal (`banyak`).
   */
  const [dikeluarkan, setDikeluarkan] = useState<string[]>([]);
  const kandidat = useMemo(() => kandidatAwal.filter((k) => !dikeluarkan.includes(k.id)), [kandidatAwal, dikeluarkan]);
  const banyak = kandidatAwal.length > 1;
  const catatanTambahan = alasanAwal?.trim() ?? '';
  const [posisiPilih, setPosisiPilih] = useState<Record<string, string>>(
    Object.fromEntries((pemetaan?.kandidat ?? []).map((k) => [k.id, posisiAwal(k)])),
  );
  /**
   * Baris "Untuk semua kandidat" (mockup J03, 20 November 2026): posisi yang
   * dipilih di sana berlaku untuk setiap baris yang BELUM punya posisi sendiri —
   * usulan subjek dan pilihan per orang tidak ditimpa. Aturannya tetap satu
   * posisi per kandidat yang dikirim ke server (`posisiUntuk`); yang berubah
   * cuma cara mengisinya, menggantikan tombol "Terapkan ke N kandidat".
   */
  const [posisiSemua, setPosisiSemua] = useState('');
  const posisiUntuk = (id: string) => posisiPilih[id] || posisiSemua;
  /** Baris yang "Sama seperti semua"-nya sedang dibuka jadi isian sendiri. */
  const [terbuka, setTerbuka] = useState<{ posisi: string[]; alasan: string[] }>({ posisi: [], alasan: [] });
  const buka = (jenis: 'posisi' | 'alasan', id: string, ya: boolean) =>
    setTerbuka((t) => ({ ...t, [jenis]: ya ? [...t[jenis].filter((x) => x !== id), id] : t[jenis].filter((x) => x !== id) }));
  const belumDipetakan = pemetaan ? pemetaan.kandidat.filter((k) => !posisiUntuk(k.id) && !dikeluarkan.includes(k.id)) : [];
  const [lowongan, setLowongan] = useState<LowonganKirim[] | null>(null);
  const [namaTes, setNamaTes] = useState<string[]>([]);
  const [posisiPer, setPosisiPer] = useState<Record<string, string | null>>({});
  const [pesan, setPesan] = useState<Record<string, { perihal: string; isi: string; disunting: boolean }>>({});
  const [simpanDefault, setSimpanDefault] = useState(false);
  // Hak ubah template (putaran 3): Tidak lolos = admin saja. Peran dari SIAPKAN.
  const [admin, setAdmin] = useState(false);
  const [maju, setMaju] = useState<{ selesai: number; total: number } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  /**
   * Konfirmasi terakhir (keputusan HRD atas laporan uji Tahap 1, 30 Oktober
   * 2026): sesudah isian, HRD memeriksa daftar nama + alasan + cara mengabari,
   * mencentang "Saya sudah memeriksa daftar ini", baru tombolnya hidup.
   * Menggantikan `KonfirmasiKirim` khusus email — satu konfirmasi, bukan dua.
   */
  const [periksa, setPeriksa] = useState(false);
  const [sudahDiperiksa, setSudahDiperiksa] = useState(false);
  /**
   * "Masukkan juga ke blacklist" (putaran 4, mockup TidakLolosDaftarHitam) — semua HRD
   * sejak K2 (4 Desember 2026), SATU kandidat saja (tidak ada di Tidak lolos massal: cegah salah tandai banyak orang).
   * Identitasnya dibaca server saat dicentang; entri baru disimpan SESUDAH tanda Tidak
   * lolos berhasil.
   */
  const [dhCentang, setDhCentang] = useState(false);
  const [dhIsian, setDhIsian] = useState<IsianAlasanDh>({ alasan: 'KECURANGAN', catatan: '', berlaku: BERLAKU_BAWAAN });
  const [dhData, setDhData] = useState<{ isian: { nama: string; email: string; nomor: string; nik: string }; samar: { nomor: string | null; nik: string | null } } | null>(null);
  const bolehDh = !banyak;
  useEffect(() => {
    if (!dhCentang || dhData || kandidatAwal.length !== 1) return;
    void fetch(`/api/hrd/daftar-hitam?lamaran=${encodeURIComponent(kandidatAwal[0].id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setDhData(j))
      .catch(() => {});
  }, [dhCentang, dhData, kandidatAwal]);
  const dhMasalah =
    bolehDh && dhCentang
      ? dhData
        ? periksaIsianDaftarHitam({ ...dhData.isian, ...dhIsian })
        : ['Membaca data kandidat…']
      : [];
  const [error, setError] = useState<string | null>(null);
  /** Boleh ditutup selama berjalan: kemajuan & tombol Hentikan ada di notifikasi (12 November 2026). */
  function mintaTutup() {
    tutup();
  }

  const saluran = kabar === 'WHATSAPP' ? 'WHATSAPP' : 'EMAIL';

  useEffect(() => {
    let batal = false;
    void fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SIAPKAN', jenis: 'PENOLAKAN', tahap, lamaranIds: kandidatAwal.map((k) => k.id) }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (batal) return;
        setLowongan(json.lowongan ?? []);
        setNamaTes(json.namaTes ?? []);
        setAdmin(json.admin === true);
        setPosisiPer(
          Object.fromEntries(
            ((json.kandidat ?? []) as { id: string; positionId: string | null }[]).map((k) => [k.id, k.positionId]),
          ),
        );
      })
      .catch(() => !batal && setError(PESAN_GAGAL_MEMUAT));
    return () => {
      batal = true;
    };
  }, [kandidatAwal, tahap]);

  const kunci = (pid: string | null) => pid ?? '__tanpa__';
  /** Template umum: satu suntingan per saluran (× versi WhatsApp) untuk semua tab lowongan. */
  const kunciPesan = (versiId: string | null = null) =>
    `__umum__|${saluran}${saluran === 'WHATSAPP' ? `|${versiId ?? '-'}` : ''}`;
  const contohLowongan = lowongan?.[0] ?? null;

  /**
   * Versi WhatsApp (27 Oktober 2026): penolakan satu template umum, jadi
   * versinya dirotasi melintasi seluruh kandidat jendela ini — acak berimbang,
   * boleh diganti per kandidat.
   */
  const daftarVersi = contohLowongan ? versiLowongan(contohLowongan) : [];
  const [versiKandidat, setVersiKandidat] = useState<Record<string, string | null>>({});
  const [versiTampil, setVersiTampil] = useState<string | null>(null);
  useEffect(() => {
    if (!contohLowongan) return;
    const bagian = bagiVersi(
      kandidat.map((k) => k.id),
      versiLowongan(contohLowongan).map((v) => v.id),
    );
    setVersiKandidat(Object.fromEntries(kandidat.map((k) => [k.id, bagian.get(k.id) ?? null])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowongan]);
  const versiDari = (id: string | null | undefined) =>
    daftarVersi.find((v) => v.id === id) ?? daftarVersi[0] ?? { id: null, sebutan: null, isi: '' };

  function pesanUntuk(l: LowonganKirim, versiId?: string | null) {
    if (saluran === 'EMAIL') {
      const s = pesan[kunciPesan()];
      return s ?? { perihal: l.template.EMAIL.perihal ?? '', isi: l.template.EMAIL.isi, disunting: false };
    }
    const v = versiDari(versiId === undefined ? versiTampil : versiId);
    return pesan[kunciPesan(v.id)] ?? { perihal: '', isi: v.isi, disunting: false };
  }

  // Pemeriksa yang SAMA dengan server — sebelumnya jendela ini tidak memeriksa
  // apa pun dan penolakannya baru terbaca per kandidat sesudah dikirim. Lewat
  // WhatsApp: setiap versi yang benar-benar dipakai diperiksa.
  const versiTerpakai =
    saluran === 'WHATSAPP' ? [...new Set(kandidat.map((k) => versiDari(versiKandidat[k.id]).id))] : [null];
  const masalahPesan =
    kabar !== 'TIDAK' && contohLowongan
      ? versiTerpakai.reduce(
          (acc, vid) => {
            const p = pesanUntuk(contohLowongan, vid);
            const h = periksaTemplateKiriman(
              { jenis: 'PENOLAKAN', saluran, perihal: saluran === 'EMAIL' ? p.perihal : null, isi: p.isi },
              { namaTesTambahan: namaTes, untukKirim: true },
            );
            const awalan = saluran === 'WHATSAPP' && daftarVersi.length > 1 ? `${sebutanPesan(versiDari(vid).sebutan, Math.max(0, daftarVersi.findIndex((v) => v.id === versiDari(vid).id)))}: ` : '';
            acc.tolak.push(...h.tolak.map((m) => awalan + m));
            acc.peringatan.push(...h.peringatan.map((m) => awalan + m));
            return acc;
          },
          { tolak: [] as string[], peringatan: [] as string[] },
        )
      : { tolak: [] as string[], peringatan: [] as string[] };

  const tanpaAlasan = kandidat.filter((k) => alasanUntuk(k.id) === '');
  // Alasan bercatatan wajib (Pengaturan → Alasan, 3 Desember 2026): isian catatan muncul,
  // dan tanpa catatan tombolnya mati — server menolak juga (`periksaPilihAlasan`).
  const perluCatatan = kandidat.some((k) => cariAlasan(daftarAlasan, 'TIDAK_LOLOS', alasanUntuk(k.id))?.catatanWajib);
  const catatanGabung = [catatanTambahan, catatanAlasan.trim()].filter(Boolean).join(' — ');
  const kurang = kurangTidakLolos({ belumDipetakan: belumDipetakan.length, tanpaAlasan: tanpaAlasan.length, perluCatatan, catatan: catatanGabung });
  /** Hanya kalau surat benar-benar berangkat — yang dimatikan tidak memakan jatah. */
  const lewatBatasEmail = kabar === 'EMAIL' && penolakanMenyala && kandidat.length > BATAS_EMAIL_SEKALI;

  async function jalankan() {
    setSibuk(true);
    setError(null);
    if (simpanDefault && admin && kabar !== 'TIDAK' && contohLowongan) {
      // Template umum — disimpan sekali, bukan per lowongan; lewat WhatsApp
      // setiap versi yang disunting disimpan ke versinya sendiri.
      for (const vid of saluran === 'WHATSAPP' ? daftarVersi.map((v) => v.id) : [null]) {
        const p = pesanUntuk(contohLowongan, vid);
        if (!p.disunting) continue;
        const res = await fetch('/api/hrd/kiriman', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'TEMPLATE',
            jenis: 'PENOLAKAN',
            saluran,
            positionId: null,
            perihal: saluran === 'EMAIL' ? p.perihal : null,
            isi: p.isi,
            ...(vid ? { templateId: vid } : {}),
          }),
        }).catch(() => null);
        if (!res || !res.ok) {
          const json = res ? await res.json().catch(() => ({})) : {};
          setSibuk(false);
          setError(`Template umum tidak tersimpan: ${json.message ?? 'jaringan terputus'}. Belum ada yang ditandai.`);
          return;
        }
      }
    }

    const antrean: ButirAntrean[] = [];
    // Satu permintaan per kandidat, disimpan di peramban supaya bisa dilanjutkan
    // setelah muat ulang (B1, 12 November 2026). Lihat `kiriman-berjalan.ts`.
    const butirKirim: ButirKirim[] = [];
    const info = new Map<string, { posisi: string | null }>();
    for (const k of kandidat) {
      const l = lowongan?.find((x) => kunci(x.positionId) === kunci(posisiPer[k.id] ?? null)) ?? null;
      // Nama posisi di pesan WhatsApp antrean: pilihan Inbox, kalau ada.
      const sebutanPilihan = pemetaan?.lowongan.find((x) => x.id === posisiUntuk(k.id))?.sebutan ?? null;
      const versiId = kabar === 'WHATSAPP' ? versiDari(versiKandidat[k.id]).id : null;
      const p = l ? pesanUntuk(l, versiId) : null;
      info.set(k.id, { posisi: sebutanPilihan ?? l?.nama ?? null });
      butirKirim.push({
        lamaranId: k.id,
        nama: k.nama,
        url: `/api/hrd/lamaran/${k.id}`,
        body: {
          action: k.aksi,
          dariTab: tahap,
          alasanKode: alasanUntuk(k.id),
          // Server memeriksa aturan massal untuk permintaan bertanda ini (9g).
          ...(banyak ? { massal: true } : {}),
          note: catatanGabung || undefined,
          ...(pemetaan ? { positionId: posisiUntuk(k.id) || null } : {}),
          kabar,
          perihal: kabar === 'EMAIL' ? (p?.perihal ?? null) : null,
          isi: kabar === 'TIDAK' ? null : (p?.isi ?? null),
          ...(versiId ? { templateId: versiId } : {}),
        },
      });
    }
    let selesaiN = 0;
    setMaju({ selesai: 0, total: kandidat.length });
    const hasil = await jalankanKiriman(
      {
        judul: 'Menandai tidak lolos',
        jenisCatatan: 'PENOLAKAN',
        jenisHasil: 'TIDAK_LOLOS',
        sebutan: 'penandaan tidak lolos',
        tahapTeks: tabLamaranLabel[tahap].text,
        tanpaKabar: kabar === 'TIDAK',
        butir: butirKirim,
      },
      (b, { ok, json }) => {
        setMaju({ selesai: ++selesaiN, total: kandidat.length });
        if (!ok || kabar !== 'WHATSAPP') return;
        // Teksnya tidak kembali ke sini (H7b): butirnya dirujuk lewat
        // `kirimanId` dan disiapkan ulang tepat sebelum WhatsApp dibuka.
        const wa = json.wa as { kirimanId?: string | null; tampil?: string; e164?: string } | undefined;
        antrean.push({
          kirimanId: wa?.kirimanId ?? null,
          lamaranId: b.lamaranId,
          jenis: 'PENOLAKAN',
          nama: b.nama,
          posisi: info.get(b.lamaranId)?.posisi ?? null,
          tampil: wa?.tampil ?? null,
          e164: wa?.e164 ?? null,
          teks: null,
          dibukaPada: null,
          alasan: !wa
            ? String(json.waAlasan ?? 'Nomor tidak terbaca.')
            : !wa.kirimanId
              ? 'Ditandai tidak lolos, tapi gagal masuk antrean WhatsApp. Kabari dari ponsel Anda.'
              : null,
        });
      },
    );
    setMaju(null);
    let ringkas = hasil.ringkas;
    // Daftar hitam SESUDAH tidak lolos tersimpan — satu kandidat, tidak gagal, tidak dilewati.
    if (bolehDh && dhCentang && dhData && hasil.gagal.length === 0 && (hasil.dilewati?.length ?? 0) === 0) {
      const r = await fetch('/api/hrd/daftar-hitam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'TAMBAH', ...dhData.isian, ...dhIsian, lamaranId: kandidat[0].id }),
      }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      ringkas = r?.ok
        ? `${ringkas} ${dhData.isian.nama} dimasukkan ke blacklist.`
        : `${ringkas} Blacklist BELUM tersimpan: ${j.message ?? 'jaringan terputus'} — masukkan lewat menu ⋯ kandidat.`;
    }
    setSibuk(false);
    if (antrean.length > 0) {
      onAntrean(antrean);
    }
    selesai(ringkas, hasil.gagal, hasil.dilewati);
  }

  const lowonganDipakai = lowongan ?? [];
  const tahapTeks = tabLamaranLabel[tahap].text;
  /** Yang benar-benar menerima surat: email menyala + punya alamat. */
  const jumlahEmail = kabar === 'EMAIL' && penolakanMenyala ? kandidat.filter((k) => k.email).length : 0;
  const adaWaBerversi = kabar === 'WHATSAPP' && daftarVersi.length > 1;
  /**
   * Sebab tombol mati (pola 6): SATU kalimat jingga di kiri kaki, berbentuk
   * ajakan seperti mockup J03 ("Pilih posisi untuk 1 kandidat dulu."). Barisnya
   * sendiri ditandai garis jingga di tabel; namanya juga di tooltip.
   */
  const sebabMati =
    kurang === 'POSISI' ? (
      <span title={belumDipetakan.map((k) => k.nama).join(', ')}>
        {/* P2: menyebut AKIBAT kosongnya — posisi wajib di Inbox (keputusan HRD 26 Okt,
            dijaga server di route lamaran): tanpa posisi kandidat tidak bisa ditandai. */}
        {banyak ? `Pilih posisi untuk ${belumDipetakan.length} kandidat dulu` : 'Pilih posisi dulu'} — tanpa posisi, kandidat
        tidak bisa ditandai tidak lolos.
      </span>
    ) : kurang === 'ALASAN' ? (
      <span title={tanpaAlasan.map((k) => k.nama).join(', ')}>
        {banyak && !(alasanKode === '' && tanpaAlasan.length === kandidat.length)
          ? `Pilih alasan untuk ${tanpaAlasan.length} kandidat dulu.`
          : 'Pilih alasan dulu.'}
      </span>
    ) : kurang === 'CATATAN' ? (
      // Putaran 5 (keputusan pemilik): alasan bercatatan wajib tanpa catatan → Periksa mati.
      'Isi catatan dulu — alasan yang dipilih wajib disertai catatan.'
    ) : masalahPesan.tolak.length > 0 ? (
      'Pesan belum bisa dikirim: lihat yang merah di bagian Pesan.'
    ) : lewatBatasEmail ? (
      `Lebih dari ${BATAS_EMAIL_SEKALI} email sekaligus.`
    ) : null;

  /**
   * Label tombol akhir = akibatnya (pola 6). Mockup J03 menulis "Tandai 3 tidak
   * lolos" saja; kalau kabarnya berangkat, akibat itu ikut disebut — tombol
   * yang diam soal email yang akan berangkat tidak jujur.
   */
  const awalTandai = banyak ? `Tandai ${kandidat.length} tidak lolos` : 'Tandai tidak lolos';
  const labelTandai =
    bolehDh && dhCentang
      ? 'Tidak lolos + blacklist'
      : kabar === 'WHATSAPP'
      ? `${awalTandai} & buka antrean WhatsApp`
      : jumlahEmail > 0
        ? `${awalTandai} & kirim ${jumlahEmail === 1 && !banyak ? 'email' : `${jumlahEmail} email`}`
        : awalTandai;
  /** Kandidat yang namanya perlu dicek (`perluCekNama()` di pemanggil). */
  const cekNamaIds = new Set(cekNama.map((c) => c.id));
  const kembar = namaKembar(kandidat);
  /**
   * Keterangan di bawah nama (mockup J03): pita "Cek nama" di atas jendela
   * diganti satu baris kecil per orang. Nama yang memang alamat email disebut
   * apa adanya; yang hanya mirip nama akun email disebut "mirip".
   */
  const petaPemetaan = new Map((pemetaan?.kandidat ?? []).map((p) => [p.id, p]));
  /**
   * P2 uji Preview (20 November 2026): kandidat yang posisinya BELUM jelas (tidak
   * tercatat dan subjek tidak cocok dengan lowongan mana pun) dikumpulkan paling
   * atas — itu yang perlu dipilih; yang sudah jelas langsung terisi di bawahnya.
   * Urutan tampilan saja; aturan & yang dikirim ke server tidak berubah.
   */
  const belumJelas = (id: string) => {
    const p = petaPemetaan.get(id);
    return Boolean(p) && !posisiAwal(p!);
  };
  const kandidatTampil = pemetaan ? [...kandidat].sort((a, b) => Number(belumJelas(b.id)) - Number(belumJelas(a.id))) : kandidat;
  const sebabBelumJelas = (id: string) => {
    const p = petaPemetaan.get(id);
    if (!p || posisiAwal(p)) return null;
    return p.ketikanTakCocok
      ? `Subjek email menyebut “${p.ketikanTakCocok}”, tidak cocok dengan lowongan mana pun.`
      : 'Subjek email tidak menyebut posisi, dan lamaran belum dipetakan.';
  };
  const satu = banyak ? null : (kandidat[0] ?? null);
  const satuPemetaan = satu ? (petaPemetaan.get(satu.id) ?? null) : null;
  /**
   * Kolom tabel (mockup J03: Kandidat 1,3 · Posisi 1 · Alasan 1). Kelasnya
   * ditulis utuh per susunan supaya terbaca Tailwind; di HP satu kolom.
   */
  const kolomTabel = pemetaan
    ? adaWaBerversi
      ? 'sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]'
      : 'sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]'
    : adaWaBerversi
      ? 'sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.8fr)]'
      : 'sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]';

  function bawahNama(k: KandidatKeluar) {
    if (cekNamaIds.has(k.id)) {
      return (
        <p className="m-0 mt-0.5 text-meta text-jendela-amber-teks">
          {k.nama.includes('@') ? 'Nama masih alamat email' : 'Nama mirip nama akun email'}
          {ubahData && (
            <>
              {' · '}
              <button
                type="button"
                onClick={() => ubahData(k.id)}
                className="font-medium text-jendela-hijau underline hover:text-jendela-hijau-sentuh"
              >
                Edit data
              </button>
            </>
          )}
        </p>
      );
    }
    if (!k.email || k.email === k.nama) return null;
    return (
      <p className="m-0 mt-0.5 truncate text-meta text-jendela-abu" title={k.email}>
        {k.email}
        {kembar.has(k.nama) ? ' · nama kembar' : ''}
      </p>
    );
  }
  let nomorBagian = 0;
  const nomor = () => ++nomorBagian;

  return (
    <JendelaKerja
      tutup={mintaTutup}
      judul="Tidak lolos"
      sub={`${banyak ? `${kandidat.length} kandidat` : (kandidat[0]?.nama ?? '')} · tahap ${tahapTeks}`}
      kaki={
        periksa ? (
          <>
            {bolehDh && dhCentang && (
              <span className="mr-auto text-meta text-jendela-abu">
                {dhMasalah[0] && dhData ? <span className="text-jendela-merah">{dhMasalah[0]}</span> : 'Kandidat tidak diberi tahu soal blacklist.'}
              </span>
            )}
            <button onClick={() => setPeriksa(false)} disabled={sibuk} className={tombolJendela('sekunder')}>
              Kembali
            </button>
            <button
              onClick={() => void jalankan()}
              disabled={sibuk || !sudahDiperiksa || dhMasalah.length > 0}
              className={tombolJendela('bahaya')}
            >
              {sibuk ? `Mengerjakan${maju ? ` ${maju.selesai}/${maju.total}` : ''}…` : labelTandai}
            </button>
          </>
        ) : (
          <>
            <SebabMati>{sebabMati}</SebabMati>
            <button onClick={mintaTutup} className={tombolJendela('sekunder')}>
              Batal
            </button>
            <button
              onClick={() => {
                setSudahDiperiksa(false);
                setPeriksa(true);
              }}
              disabled={sibuk || sebabMati !== null || lowongan === null}
              // Pola B: tombol utama penolakan MERAH penuh (mockup J03). Langkah
              // periksa + centang tetap ada — aturan konfirmasi 30 Oktober 2026.
              className={tombolJendela('bahaya')}
            >
              Periksa sebelum menandai
            </button>
          </>
        )
      }
    >
      <div className="space-y-6">
      {dilewati.length > 0 && (
        <KotakPeringatan>
          <p className="m-0">
            <strong>{dilewati.length} kandidat dilewati</strong> dan tidak ikut ditandai.
          </p>
          <Lipat ringkas="Lihat siapa dan sebabnya">
            <ul className="m-0 list-disc space-y-0.5 pl-5 text-meta">
              {dilewati.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </Lipat>
        </KotakPeringatan>
      )}
      {periksa ? (
        <KonfirmasiTidakLolos
          kandidat={kandidat}
          alasanUntuk={alasanUntuk}
          kabar={kabar}
          penolakanMenyala={penolakanMenyala}
          tahap={tahap}
          catatanTambahan={catatanTambahan}
          sudahDiperiksa={sudahDiperiksa}
          ubahDiperiksa={setSudahDiperiksa}
          sibuk={sibuk}
          error={error}
          keluarkan={
            kandidat.length > 1
              ? (id) => {
                  setDikeluarkan((d) => [...d, id]);
                  // Daftarnya berubah: centang "sudah memeriksa" harus diulang.
                  setSudahDiperiksa(false);
                }
              : undefined
          }
        />
      ) : null}
      {periksa && bolehDh && (
        <div className="rounded-xl border border-zinc-200 p-4" data-daftar-hitam>
          <label className="flex items-start gap-2.5 text-dasar">
            <input type="checkbox" checked={dhCentang} onChange={(e) => setDhCentang(e.target.checked)} className={`${KELAS_CENTANG_JENDELA} mt-px`} />
            <span>
              <strong className="font-semibold">Masukkan juga ke blacklist</strong>
              <br />
              <span className="text-meta text-jendela-abu">
                Lamaran berikutnya dari email / nomor HP / NIK kandidat ini diberi kapsul merah.
              </span>
            </span>
          </label>
          {dhCentang && (
            <div className="mt-3.5 flex flex-col gap-3.5 pl-7">
              <IsianAlasanDaftarHitam
                x={dhIsian}
                ubah={setDhIsian}
                idAwal="tl-dh"
                labelAlasan="Alasan blacklist"
                placeholderCatatan="mis. jawaban tes teknis sama persis dengan kandidat lain"
                urutAlasan={['KECURANGAN', 'MANTAN_KARYAWAN', 'TIDAK_HADIR', 'LAINNYA']}
              />
              <p className="m-0 text-meta text-jendela-abu">
                {dhData
                  ? `Dicocokkan lewat: ${[
                      dhData.isian.email || null,
                      dhData.samar.nomor,
                      dhData.samar.nik ? `NIK ${dhData.samar.nik}` : 'NIK belum ada (formulir belum diisi)',
                    ]
                      .filter(Boolean)
                      .join(' · ')}`
                  : 'Membaca data kandidat…'}
              </p>
            </div>
          )}
        </div>
      )}
      {periksa ? null : (
      <>
        <PeringatanDuaHrd
          lamaranIds={kandidat.map((k) => k.id)}
          jendela="TIDAK_LOLOS"
          namaKandidat={new Map(kandidat.map((k) => [k.id, k.nama]))}
        />
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}

        {/* Pola B, mockup J03/J13 (20 November 2026): posisi dan alasan SATU
            bagian. Massal = tabel dengan baris abu "Untuk semua kandidat" lalu
            satu baris per orang; satuan = dua isian berdampingan. Kolom posisi
            hanya di Inbox — tab lain tidak menanyakan posisi, jadi tidak
            ditampilkan sama sekali. */}
        <DaftarBagian>
        <Bagian
          nomor={nomor()}
          judul={pemetaan ? 'Posisi dan alasan' : 'Alasan'}
          inti={
            banyak
              ? 'Isi sekali untuk semua, ubah per orang kalau perlu. Alasan hanya untuk HRD.'
              : 'Alasan hanya untuk HRD, tidak ikut ke pesan kandidat.'
          }
        >
          {pemetaan && pemetaan.lowongan.length === 0 && (
            <p className="mb-2 text-meta text-jendela-merah">
              Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.
            </p>
          )}
          {banyak ? (
            <div className="text-isi">
              <div className={`grid items-end gap-3 rounded-[10px] bg-jendela-latar p-3 ${kolomTabel}`}>
                <div className="pb-1 font-medium text-jendela-teks">
                  Untuk semua kandidat
                  {pemetaan && (
                    // P2: posisi di sini = lowongan tempat kandidat DICATAT gugur, bukan ketikan di email.
                    <p className="m-0 mt-0.5 text-meta font-normal text-jendela-abu">
                      Posisi = lowongan tempat kandidat dicatat gugur (bukan tulisan di subjek email). Mengisi baris yang
                      posisinya belum jelas.
                    </p>
                  )}
                </div>
                {pemetaan && (
                  <PilihPosisiRingkas
                    kandidat={KANDIDAT_SEMUA}
                    lowongan={pemetaan.lowongan}
                    nilai={posisiSemua}
                    ubah={setPosisiSemua}
                    kurang={false}
                    label="Posisi untuk semua kandidat"
                  />
                )}
                <PilihAlasanTidakLolos
                  id="alasan-semua"
                  nilai={alasanKode}
                  ubah={setAlasanKode}
                  label="Alasan untuk semua kandidat"
                  tanpaLabel
                  tanpaBantuan
                />
                {adaWaBerversi && <div />}
              </div>
              <div className={`hidden gap-3 px-3 pb-1.5 pt-2.5 text-meta text-jendela-abu sm:grid ${kolomTabel}`}>
                <div>Kandidat</div>
                {pemetaan && (
                  <div title="Lowongan tempat kandidat dicatat gugur — dipakai laporan per lowongan dan kata posisi di surat penolakan.">
                    Posisi (dicatat gugur di)
                  </div>
                )}
                <div>Alasan</div>
                {adaWaBerversi && <div>Pesan WhatsApp</div>}
              </div>
              {kandidatTampil.map((k) => {
                const p = petaPemetaan.get(k.id);
                const posisiSendiri = posisiPilih[k.id] ?? '';
                const sebab = sebabBelumJelas(k.id);
                const alasanSendiri = alasanPer[k.id] ?? '';
                return (
                  <div key={k.id} className={`grid items-center gap-3 border-t border-jendela-garis-bagian px-3 py-2.5 ${kolomTabel}`}>
                    <div className="min-w-0">
                      <p className="m-0 break-words font-medium text-jendela-teks">{k.nama}</p>
                      {bawahNama(k)}
                      {sebab && <p className="m-0 mt-0.5 text-meta text-jendela-amber-teks">{sebab}</p>}
                    </div>
                    {pemetaan &&
                      p &&
                      (posisiSendiri || !posisiSemua || terbuka.posisi.includes(k.id) ? (
                        <PilihPosisiRingkas
                          kandidat={p}
                          lowongan={pemetaan.lowongan}
                          nilai={posisiSendiri}
                          ubah={(id) => {
                            setPosisiPilih((x) => ({ ...x, [k.id]: id }));
                            buka('posisi', k.id, Boolean(id));
                          }}
                          kurang={!posisiUntuk(k.id)}
                          teksKosong={posisiSemua ? 'Sama seperti semua' : '— Pilih posisi —'}
                          autoFocus={terbuka.posisi.includes(k.id) && !posisiSendiri}
                        />
                      ) : (
                        <SamaSepertiSemua label={`Ubah posisi untuk ${k.nama}`} onKlik={() => buka('posisi', k.id, true)} />
                      ))}
                    {alasanSendiri || terbuka.alasan.includes(k.id) ? (
                      <Pilihan
                        value={alasanSendiri}
                        autoFocus={!alasanSendiri}
                        onChange={(e) => {
                          const v = e.target.value as string;
                          setAlasanPer((s) => ({ ...s, [k.id]: v }));
                          // Pilihan kosong = kembali ke "Sama seperti semua".
                          buka('alasan', k.id, Boolean(v));
                        }}
                        disabled={sibuk}
                        aria-label={`Alasan untuk ${k.nama}`}
                        className={`${KELAS_ISIAN_JENDELA} w-full ${alasanUntuk(k.id) === '' ? KELAS_ISIAN_KURANG : ''}`}
                      >
                        <option value="">Sama seperti semua</option>
                        {pilihanAlasan(daftarAlasan, 'TIDAK_LOLOS', alasanSendiri).map((a) => (
                          <option key={a.kode} value={a.kode}>
                            {a.label}
                          </option>
                        ))}
                      </Pilihan>
                    ) : (
                      <SamaSepertiSemua label={`Ubah alasan untuk ${k.nama}`} onKlik={() => buka('alasan', k.id, true)} />
                    )}
                    {adaWaBerversi && (
                      // Pesan WhatsApp kandidat ini — dibagi bergiliran, boleh diganti.
                      <Pilihan
                        value={versiDari(versiKandidat[k.id]).id ?? ''}
                        onChange={(e) => setVersiKandidat((s) => ({ ...s, [k.id]: e.target.value || null }))}
                        disabled={sibuk}
                        aria-label={`Pesan untuk ${k.nama}`}
                        className={`${KELAS_ISIAN_JENDELA} w-full`}
                      >
                        {daftarVersi.map((v, i) => (
                          <option key={v.id ?? '-'} value={v.id ?? ''}>
                            {sebutanPesan(v.sebutan, i)}
                          </option>
                        ))}
                      </Pilihan>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {satu && cekNamaIds.has(satu.id) && <div className="mb-2.5">{bawahNama(satu)}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                {pemetaan && satu && satuPemetaan && (
                  <div>
                    <label htmlFor="posisi-tidak-lolos" className="block text-isi font-medium text-jendela-teks">
                      Posisi <span className="text-jendela-merah">*</span>
                    </label>
                    <div className="mt-1">
                      <PilihPosisiRingkas
                        id="posisi-tidak-lolos"
                        kandidat={satuPemetaan}
                        lowongan={pemetaan.lowongan}
                        nilai={posisiPilih[satu.id] ?? ''}
                        ubah={(id) => setPosisiPilih((x) => ({ ...x, [satu.id]: id }))}
                        kurang={!posisiUntuk(satu.id)}
                      />
                    </div>
                  </div>
                )}
                <PilihAlasanTidakLolos nilai={alasanKode} ubah={setAlasanKode} label="Alasan tidak lolos" tanpaBantuan />
              </div>
            </>
          )}
          {perluCatatan && (
            <label className="mt-3 block">
              <span className="text-isi font-medium text-jendela-teks">
                Catatan {catatanTambahan ? '(tambahan)' : ''} <span className="text-jendela-merah">*</span>
              </span>
              <textarea
                value={catatanAlasan}
                onChange={(e) => setCatatanAlasan(e.target.value)}
                rows={2}
                disabled={sibuk}
                className={`${KELAS_AREA_JENDELA} mt-1 w-full ${catatanGabung ? '' : KELAS_ISIAN_KURANG}`}
              />
              <Info className="m-0 mt-1">Alasan yang dipilih wajib disertai catatan. Tidak dikirim ke kandidat.</Info>
            </label>
          )}
          {catatanTambahan && (
            <div className="mt-3 rounded-xl bg-jendela-latar px-3 py-2.5 text-isi text-jendela-isi">
              <p className="m-0 font-medium text-jendela-teks">Catatan dari jendela tinjauan</p>
              <p className="m-0 mt-1 whitespace-pre-wrap">{catatanTambahan}</p>
              <Info className="m-0 mt-1">Disimpan bersama alasan. Tidak dikirim ke kandidat.</Info>
            </div>
          )}
        </Bagian>

        <Bagian nomor={nomor()} judul="Kabari kandidat">
          <div role="radiogroup" aria-label="Kabari kandidat" className="grid gap-2 sm:grid-cols-3">
            <KartuPilih
              aktif={kabar === 'EMAIL'}
              mati={!penolakanMenyala}
              onPilih={() => setKabar('EMAIL')}
              judul="Email"
              ket={penolakanMenyala ? 'Dikirim aplikasi. Tercatat terkirim atau gagal.' : 'Surat penolakan sedang dimatikan.'}
            />
            <KartuPilih
              aktif={kabar === 'WHATSAPP'}
              onPilih={() => setKabar('WHATSAPP')}
              judul="WhatsApp"
              ket="Antrean yang Anda buka dan kirim sendiri. Tanpa catatan terkirim."
            />
            <KartuPilih
              aktif={kabar === 'TIDAK'}
              onPilih={() => setKabar('TIDAK')}
              judul="Tidak dikabari"
              ket="Hanya dicatat di aplikasi."
            />
          </div>
          {lewatBatasEmail && (
            <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">
              {pesanBatasEmail(kandidat.length)}
            </p>
          )}
        </Bagian>

        {kabar !== 'TIDAK' && lowonganDipakai.length > 0 && (
          <Bagian nomor={nomor()} judul="Pesan">
          <PesanPerLowongan
            jenis="PENOLAKAN"
            saluran={saluran}
            lowongan={lowonganDipakai}
            jumlahPer={(pid) => kandidat.filter((k) => kunci(posisiPer[k.id] ?? null) === kunci(pid)).length}
            ambil={(l) => pesanUntuk(l)}
            ubah={(_l, p) =>
              setPesan((s) => ({
                ...s,
                [kunciPesan(saluran === 'WHATSAPP' ? versiDari(versiTampil).id : null)]: { ...p, disunting: true },
              }))
            }
            simpanDefault={simpanDefault}
            setSimpanDefault={setSimpanDefault}
            bolehPerbarui={bolehUbahTemplate(admin ? 'ADMIN' : 'HRD', 'PENOLAKAN')}
            adaSuntingan={Object.values(pesan).some((p) => p.disunting)}
            pemilihVersi={
              saluran === 'WHATSAPP' && daftarVersi.length > 1
                ? () => (
                    <SaklarSegmen
                      label="Pesan yang ditinjau"
                      nilai={versiDari(versiTampil).id ?? ''}
                      onPilih={(id) => setVersiTampil(id || null)}
                      pilihan={daftarVersi.map((v, i) => ({
                        kunci: v.id ?? '',
                        teks: `${sebutanPesan(v.sebutan, i)}${pesan[kunciPesan(v.id)] ? ' •' : ''}`,
                      }))}
                    />
                  )
                : undefined
            }
          />
          {adaWaBerversi && banyak && (
            <Info>Pesan WhatsApp dibagi bergiliran ke kandidat. Ganti per orang di kolom Pesan WhatsApp pada tabel di atas.</Info>
          )}
          {masalahPesan.tolak.length > 0 && (
            <ul className="mt-3 list-disc space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 pl-7 text-isi text-jendela-merah">
              {masalahPesan.tolak.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          {/* Satu kotak berdaftar, sama dengan jendela kirim (audit copy batch 2). */}
          {masalahPesan.peringatan.length > 0 && (
            <div className="mt-3">
            <KotakPeringatan>
              <div>
                <p>
                  <strong>Pesan tetap bisa dikirim, tapi perhatikan:</strong>
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {masalahPesan.peringatan.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            </KotakPeringatan>
            </div>
          )}
          </Bagian>
        )}
        </DaftarBagian>

        {/* Pola 5. Surat penolakan TIDAK memberi salinan ke HRD (`kirimPenolakan`
            di mailer.ts tanpa tembusan) — dikatakan supaya tidak dicari. */}
        <YangAkanTerjadi>
          <li>
            {banyak ? `${kandidat.length} kandidat` : 'Kandidat'} pindah ke tab Tidak lolos, tercatat “gugur di{' '}
            {tahapTeks}”.
          </li>
          {kabar === 'EMAIL' && penolakanMenyala && (
            <>
              <li>
                {jumlahEmail} kandidat menerima email penolakan. Tidak ada salinan ke HRD; yang gagal muncul di Surat
                belum terkirim.
              </li>
              {jumlahEmail < kandidat.length && (
                <li>{kandidat.length - jumlahEmail} kandidat tanpa alamat email tidak menerima surat.</li>
              )}
            </>
          )}
          {kabar === 'WHATSAPP' && <li>Antrean WhatsApp terbuka. Anda membuka dan mengirim pesannya satu per satu.</li>}
          {kabar === 'TIDAK' && <li>Kandidat tidak dikabari apa pun.</li>}
          <li>Alasan hanya untuk HRD, tidak pernah ikut ke pesan kandidat.</li>
        </YangAkanTerjadi>
      </>
      )}
      </div>
    </JendelaKerja>
  );
}

/**
 * Langkah konfirmasi terakhir "Tidak lolos" (keputusan HRD atas laporan uji
 * Tahap 1, 30 Oktober 2026) — satu kandidat maupun massal, di semua tab, dan
 * di halaman sesi.
 *
 * Menyebut SETIAP nama beserta alasannya masing-masing dan cara mengabarinya.
 * Kalimat peringatannya dihitung dari KABAR, bukan status
 * (`peringatanTidakLolos()`, 9h): kabar email/WhatsApp tidak bisa ditarik;
 * yang tidak dikabari tidak bisa dibatalkan, di tahap mana pun ("Buka lagi" lamaran
 * sudah dibuang, 9i; aksi `BUKA_LAGI` tinggal menjawab 409). Pilihan massal yang mencampur keduanya mendapat satu kalimat per
 * kelompok. Tombolnya baru hidup setelah HRD mencentang "Saya sudah memeriksa
 * daftar ini".
 */
export function KonfirmasiTidakLolos({
  kandidat,
  alasanUntuk,
  kabar,
  penolakanMenyala,
  tahap,
  catatanTambahan,
  sudahDiperiksa,
  ubahDiperiksa,
  sibuk,
  error,
  tanyaHentikan = null,
  keluarkan,
}: {
  /** T020: keluarkan satu kandidat dari daftar (hanya kalau lebih dari satu). */
  keluarkan?: (id: string) => void;
  kandidat: { id: string; nama: string; email: string | null }[];
  alasanUntuk: (id: string) => string;
  kabar: KabarTidakLolos;
  penolakanMenyala: boolean;
  /** Tab kandidatnya; kosong = tidak diketahui (sesi tanpa lamaran). */
  tahap: TabLamaran | null;
  catatanTambahan: string;
  sudahDiperiksa: boolean;
  ubahDiperiksa: (v: boolean) => void;
  sibuk: boolean;
  error: string | null;
  tanyaHentikan?: React.ReactNode;
}) {
  const daftarAlasan = useAlasan();
  const n = kandidat.length;
  const saluranUntuk = (k: { email: string | null }) => kabarTidakLolosUntuk(kabar, penolakanMenyala, Boolean(k.email));
  const kelompok = peringatanTidakLolos({
    tahap,
    kandidat: kandidat.map((k) => ({ nama: k.nama, kabar: saluranUntuk(k) })),
  });
  const campur = kelompok.length > 1;
  // Cara kabarnya berangkat — keterangan, bukan peringatan.
  const caraKabar =
    kabar === 'WHATSAPP'
      ? 'Pesan WhatsApp masuk antrean. Anda membuka dan mengirimnya satu per satu.'
      : kabar === 'EMAIL' && !penolakanMenyala
        ? 'Surat penolakan sedang dimatikan. Penolakannya hanya dicatat, tanpa email.'
        : kabar === 'EMAIL' && kandidat.some((k) => !k.email)
          ? 'Kandidat tanpa alamat email tidak menerima surat. Penolakannya hanya dicatat.'
          : null;
  const sebutanKabar = (k: { email: string | null }) => {
    const s = saluranUntuk(k);
    return s === 'WHATSAPP' ? 'WhatsApp' : s === 'EMAIL' ? 'Email' : 'Tidak dikabari';
  };
  const emailBerangkat = kabar === 'EMAIL' && penolakanMenyala;
  return (
    <div className="space-y-4">
      {tanyaHentikan}
      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
      <KotakPeringatan>
        {kelompok.map((g) => (
          <p key={g.jenis} className="m-0">
            <strong>{g.kalimat}</strong>
            {campur && (
              <>
                {' '}
                ({g.nama.length} kandidat: {g.nama.join(', ')})
              </>
            )}
          </p>
        ))}
        {caraKabar && <p className="m-0">{caraKabar}</p>}
      </KotakPeringatan>
      <p className={labelBagian}>
        Periksa daftar ini · {n} kandidat{tahap ? ` · gugur di ${tabLamaranLabel[tahap].text}` : ''}
      </p>
      <div className="max-h-72 overflow-y-auto rounded-xl border border-jendela-garis-kartu">
        <table className="w-full table-fixed border-collapse text-isi">
          <thead className="sticky top-0 bg-jendela-latar text-left text-meta text-jendela-abu">
            <tr>
              <th className="w-[34%] px-3 py-2 font-semibold">Nama</th>
              <th className="px-3 py-2 font-semibold">Alasan</th>
              <th className="w-[22%] px-3 py-2 font-semibold">Dikabari lewat</th>
            </tr>
          </thead>
          <tbody>
            {kandidat.map((k) => {
              const kode = alasanUntuk(k.id);
              return (
                <tr key={k.id} className="border-t border-jendela-garis-bagian align-top">
                  <td className="px-3 py-2">
                    <span className="flex items-start justify-between gap-2">
                      <span className="block font-semibold text-jendela-teks">
                        {k.nama} <EmailPembeda nama={k.nama} email={k.email} kembar={namaKembar(kandidat)} />
                      </span>
                      {keluarkan && !sibuk && (
                        <button
                          type="button"
                          onClick={() => keluarkan(k.id)}
                          aria-label={`Keluarkan ${k.nama} dari daftar`}
                          className="shrink-0 text-meta text-jendela-abu underline-offset-2 hover:text-jendela-merah hover:underline"
                        >
                          Keluarkan
                        </button>
                      )}
                    </span>
                    {emailBerangkat && (
                      <span className="block truncate text-meta text-jendela-abu" title={k.email || undefined}>
                        {k.email || '(tanpa email)'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-jendela-teks">{kode ? labelAlasan(daftarAlasan, 'TIDAK_LOLOS', kode) : '—'}</td>
                  <td className="px-3 py-2 text-jendela-teks">{sebutanKabar(k)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {catatanTambahan && (
        <p className="text-meta text-jendela-abu">
          Catatan tambahan (untuk semua, tidak dikirim ke kandidat): {catatanTambahan}
        </p>
      )}
      <p className="text-meta text-jendela-abu">Alasan yang dipilih tidak pernah ikut dikirim ke kandidat.</p>
      <label className="flex items-center gap-2 text-isi font-semibold text-jendela-teks">
        <input
          type="checkbox"
          checked={sudahDiperiksa}
          onChange={(e) => ubahDiperiksa(e.target.checked)}
          disabled={sibuk}
          className="h-4 w-4 accent-rose-600"
        />
        Saya sudah memeriksa daftar ini
      </label>
    </div>
  );
}

/**
 * Konfirmasi akhir yang SAMA, berdiri sendiri — untuk "tidak lolos" yang
 * diputuskan di luar jendela Tidak lolos: halaman sesi (DecisionPanel) dan
 * jalur lama Tinjau hasil (`DECIDE`). Kabarnya mengikuti jalur itu: email kalau
 * surat penolakan menyala, selain itu tidak dikabari. Menggantikan
 * `KonfirmasiKirim` di sana — satu konfirmasi, bukan dua.
 */
export function JendelaKonfirmasiTidakLolos({
  kandidat,
  alasanKode,
  tahap,
  penolakanMenyala,
  catatanTambahan,
  sibuk,
  error,
  onBatal,
  onLanjut,
}: {
  kandidat: { id: string; nama: string; email: string | null };
  alasanKode: string;
  tahap: TabLamaran | null;
  penolakanMenyala: boolean;
  catatanTambahan: string;
  sibuk: boolean;
  error: string | null;
  onBatal: () => void;
  onLanjut: () => void;
}) {
  const [sudahDiperiksa, setSudahDiperiksa] = useState(false);
  return (
    <Modal
      tutup={() => {
        if (!sibuk) onBatal();
      }}
      tahan={sibuk}
      label="Tidak lolos"
      judul="Tidak lolos"
      keterangan={kandidat.nama}
      kaki={
        <>
          <button onClick={onBatal} disabled={sibuk} className={tombolJendela('sekunder')}>
            Kembali
          </button>
          <button onClick={onLanjut} disabled={sibuk || !sudahDiperiksa} className={tombolJendela('bahaya')}>
            {sibuk ? 'Mengerjakan…' : penolakanMenyala && kandidat.email ? 'Tandai tidak lolos & kirim email' : 'Tandai tidak lolos'}
          </button>
        </>
      }
    >
      <KonfirmasiTidakLolos
        kandidat={[kandidat]}
        alasanUntuk={() => alasanKode}
        kabar={penolakanMenyala ? 'EMAIL' : 'TIDAK'}
        penolakanMenyala={penolakanMenyala}
        tahap={tahap}
        catatanTambahan={catatanTambahan}
        sudahDiperiksa={sudahDiperiksa}
        ubahDiperiksa={setSudahDiperiksa}
        sibuk={sibuk}
        error={error}
      />
    </Modal>
  );
}

/**
 * Mengundurkan diri — di tahap mana pun (20 Oktober 2026). Hanya dicatat:
 * tautan yang masih hidup tidak disentuh (keputusan HRD), jadi bisa dibatalkan
 * persis ke tempat semula.
 */
export function JendelaMundur({
  kandidat,
  tahap,
  tutup,
  selesai,
}: {
  kandidat: { id: string; nama: string };
  tahap: string;
  tutup: () => void;
  selesai: (kabar: string, gagal: string[]) => void;
}) {
  const [alasanKode, setAlasanKode] = useState('');
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = tabLamaranLabel[tahap as keyof typeof tabLamaranLabel]?.text ?? tahap;
  // Alasan dropdown wajib (keputusan 9h, 30 Oktober 2026) — pemeriksa yang SAMA
  // dengan server; "Lainnya" wajib catatan.
  const daftarAlasan = useAlasan();
  const salah = periksaPilihAlasan(daftarAlasan, 'MUNDUR', alasanKode, alasan);
  const catatanWajib = cariAlasan(daftarAlasan, 'MUNDUR', alasanKode)?.catatanWajib ?? false;
  /** Putaran 6: dari Psikotes / Tes teknis TIDAK bisa dibatalkan → tingkat 1 di kaki (`tingkatMundur`). */
  const tingkat = tingkatMundur(tahap);
  const [tanya, setTanya] = useState(false);

  async function jalankan() {
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/lamaran/${kandidat.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MUNDUR', dariTab: tahap, alasanKode, alasan: alasan.trim() || undefined }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSibuk(false);
    if (!res || !res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    selesai(`${kandidat.nama} tercatat mengundurkan diri di tahap ${label}.`, []);
  }

  return (
    <Modal
      lebar="kecil"
      tutup={tutup}
      label="Mengundurkan diri"
      judul="Mengundurkan diri"
      keterangan={`${kandidat.nama} · tahap ${label}`}
      keteranganKaki={
        salah && alasanKode ? (
          <span className="font-semibold text-jendela-amber-teks">{salah}</span>
        ) : (
          // Uji akhir 21 Nov 2026 (T08): kalimatnya mengikuti aturan yang sama dengan tombol
          // "Batalkan mengundurkan diri" (`bolehBatalMundur`) — mundur di Psikotes / Tes teknis final.
          (() => {
            const batal = bolehBatalMundur(tahap);
            return batal.boleh
              ? 'Link yang masih berlaku tidak dimatikan. Bisa dibatalkan dari tab Mengundurkan diri.'
              : `Link yang masih berlaku tidak dimatikan. ${batal.sebab}`;
          })()
        )
      }
      kaki={
        tanya ? (
          <TanyaKaki
            pertanyaan={`Catat ${kandidat.nama} mengundurkan diri?`}
            keterangan={`Dari tahap ${label} keputusan ini tidak bisa dibatalkan.`}
            labelYa="Ya, catat"
            sedang={sibuk}
            onBatal={() => setTanya(false)}
            onYa={() => void jalankan()}
          />
        ) : (
        <>
          <button onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button onClick={() => (tingkat === 1 ? setTanya(true) : void jalankan())} disabled={sibuk || salah !== null} className={tombolJendela('utama')}>
            {sibuk ? 'Mencatat…' : 'Catat mengundurkan diri'}
          </button>
        </>
        )
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
        <p className="text-isi text-jendela-teks">
          Kandidat ini menyatakan tidak melanjutkan prosesnya. Tidak ada kabar yang dikirim dari sini.
        </p>
        <label className="block">
          <span className={labelBagian}>
            Alasan <span className="text-jendela-merah">*</span>
          </span>
          <select
            value={alasanKode}
            onChange={(e) => setAlasanKode(e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} mt-1.5 w-full ${alasanKode ? '' : KELAS_ISIAN_KURANG}`}
          >
            <option value="">— Pilih alasan —</option>
            {pilihanAlasan(daftarAlasan, 'MUNDUR', alasanKode).map((a) => (
              <option key={a.kode} value={a.kode}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelBagian}>Catatan</span>{' '}
          <span className="text-meta text-jendela-abu">
            {catatanWajib ? (
              <>
                (<span className="text-jendela-merah">wajib</span> untuk alasan ini)
              </>
            ) : (
              '(opsional)'
            )}
          </span>
          <textarea
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={2}
            maxLength={2000}
            className={`${KELAS_AREA_JENDELA} mt-1.5 w-full`}
            placeholder="mis. sudah menandatangani kontrak di tempat lain"
          />
        </label>
      </div>
    </Modal>
  );
}

/**
 * "Kandidat menolak tawaran" — tab Offering, penawaran SUDAH DIKIRIM (T065,
 * keputusan pemilik 16 November 2026). Menggantikan "Mengundurkan diri" di
 * keadaan itu, supaya alasan penolakan penawaran tercatat di satu tempat.
 * Server: aksi `TOLAK_TAWARAN` di route sesi — posisi & gaji dipertahankan.
 */
export function JendelaTolakTawaran({
  kandidat,
  tutup,
  selesai,
}: {
  kandidat: { sessionId: string; nama: string };
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const daftarAlasan = useAlasan();
  const [alasanTolak, setAlasanTolak] = useState<OfferDeclineReason | ''>('');
  const [catatan, setCatatan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function jalankan() {
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${kandidat.sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOLAK_TAWARAN', alasanTolak, catatan: catatan.trim() || undefined }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSibuk(false);
    if (!res || !res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    selesai(`${kandidat.nama} tercatat menolak tawaran.`);
  }

  return (
    <Modal
      lebar="kecil"
      tutup={tutup}
      label="Kandidat menolak tawaran"
      judul="Kandidat menolak tawaran"
      keterangan={`${kandidat.nama} · tahap Offering`}
      keteranganKaki="Tidak ada kabar yang dikirim dari sini."
      kaki={
        <>
          <button onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button
            onClick={() => void jalankan()}
            disabled={sibuk || alasanTolak === ''}
            className={tombolJendela('utama')}
          >
            {sibuk ? 'Mencatat…' : 'Catat penolakan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
        <label className="block">
          <span className={labelBagian}>
            Alasan kandidat menolak <span className="text-jendela-merah">*</span>
          </span>
          <select
            value={alasanTolak}
            onChange={(e) => setAlasanTolak(e.target.value as OfferDeclineReason | '')}
            className={`${KELAS_ISIAN_JENDELA} mt-1.5 w-full ${alasanTolak ? '' : KELAS_ISIAN_KURANG}`}
          >
            <option value="">— Pilih alasan —</option>
            {ALASAN_TOLAK_TAWARAN.map((a) => (
              <option key={a} value={a}>
                {labelAlasan(daftarAlasan, 'TOLAK_TAWARAN', a)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelBagian}>Catatan</span> <span className="text-meta text-jendela-abu">(opsional)</span>
          <textarea
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={2}
            maxLength={2000}
            className={`${KELAS_AREA_JENDELA} mt-1.5 w-full`}
          />
        </label>
      </div>
    </Modal>
  );
}

/**
 * Batalkan penolakan penawaran (A4, 20 November 2026) — tab Mengundurkan diri.
 * Kandidat kembali ke Offering dengan penawaran berstatus "terkirim". Alasan
 * WAJIB, minimal 10 huruf — batas yang sama dengan `periksaAlasan()` yang
 * dipakai server (tidak diimpor: `norma.ts` menarik modul CFIT ke bundel
 * browser). Tidak mengirim kabar apa pun.
 */
export function JendelaBatalTolakTawaran({
  kandidat,
  tutup,
  selesai,
}: {
  kandidat: { id: string; nama: string };
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kurang = alasan.trim().length < 10;

  async function jalankan() {
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/lamaran/${kandidat.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'BATAL_TOLAK_TAWARAN', alasan: alasan.trim() }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSibuk(false);
    if (!res || !res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    selesai(`Penolakan penawaran ${kandidat.nama} dibatalkan. Kandidat kembali ke tab Offering.`);
  }

  return (
    <Modal
      lebar="kecil"
      tutup={tutup}
      label="Batalkan penolakan penawaran"
      judul="Batalkan penolakan penawaran"
      keterangan={`${kandidat.nama} · tab Mengundurkan diri`}
      keteranganKaki="Kandidat kembali ke Offering dengan penawaran terkirim. Tidak ada kabar yang dikirim dari sini."
      kaki={
        <>
          <button onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button
            onClick={() => void jalankan()}
            disabled={sibuk || kurang}
            className={tombolJendela('utama')}
          >
            {sibuk ? 'Menyimpan…' : 'Batalkan penolakan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
        <label className="block">
          <span className={labelBagian}>
            Alasan pembatalan <span className="text-jendela-merah">*</span>
          </span>{' '}
          <span className="text-meta text-jendela-abu">(minimal 10 huruf)</span>
          <textarea
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={3}
            maxLength={1000}
            className={`${KELAS_AREA_JENDELA} mt-1.5 w-full`}
          />
        </label>
      </div>
    </Modal>
  );
}

const ALASAN_TOLAK_TAWARAN: OfferDeclineReason[] =['SALARY', 'LOCATION', 'OTHER_OFFER', 'FAMILY', 'ROLE_MISMATCH', 'OTHER'];

/**
 * Cadangan — di tahap mana pun (21 Oktober 2026, keputusan HRD). Pola yang
 * sama dengan Mengundurkan diri: hanya dicatat, tidak mengirim apa pun, dan
 * tautan yang masih hidup tidak disentuh — "Batalkan cadangan" mengembalikan
 * orangnya persis ke tempat semula.
 */
export function JendelaCadangan({
  kandidat,
  tahap,
  tutup,
  selesai,
  banyak,
}: {
  kandidat: { id: string; nama: string };
  tahap: string;
  tutup: () => void;
  selesai: (kabar: string) => void;
  /**
   * Putaran 6 (perombakan penegasan, "Cadangkan: SAMAKAN — selalu jendela isian"):
   * massal & Tinjau hasil memakai jendela YANG SAMA, tanpa pop-up "Cadangkan kandidat?".
   * `daftar` = yang dicadangkan, `dilewati` = "nama: sebab"; `jalankan(alasan)` dikerjakan
   * pemanggil (route berbeda: lamaran CADANGAN atau sesi DECIDE RESERVE).
   */
  banyak?: { daftar: { id: string; nama: string }[]; dilewati?: string[]; jalankan: (alasan: string | null) => void };
}) {
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = tabLamaranLabel[tahap as keyof typeof tabLamaranLabel]?.text ?? tahap;

  async function jalankan() {
    if (banyak) {
      banyak.jalankan(alasan.trim() || null);
      return;
    }
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/lamaran/${kandidat.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CADANGAN', dariTab: tahap, alasan: alasan.trim() || undefined }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSibuk(false);
    if (!res || !res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    selesai(`${kandidat.nama} dicadangkan di tahap ${label}. Tidak ada surat yang dikirim.`);
  }

  return (
    <Modal
      lebar="kecil"
      tutup={tutup}
      label="Cadangkan"
      judul="Cadangkan"
      keterangan={banyak ? `${banyak.daftar.length} kandidat · tahap ${label}` : `${kandidat.nama} · tahap ${label}`}
      keteranganKaki="Link yang masih berlaku tidak dimatikan. Bisa dibatalkan dari tab Cadangan."
      kaki={
        <>
          <button onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button onClick={() => void jalankan()} disabled={sibuk || (banyak !== undefined && banyak.daftar.length === 0)} className={tombolJendela('cadangan')}>
            {sibuk ? 'Mencatat…' : banyak && banyak.daftar.length > 1 ? `Cadangkan ${banyak.daftar.length}` : 'Cadangkan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <PeringatanDuaHrd lamaranIds={[kandidat.id]} jendela="CADANGAN" />
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
        {banyak && (
          <ul className="m-0 max-h-48 list-none overflow-y-auto rounded-[10px] border border-zinc-200 px-3 py-2.5">
            {banyak.daftar.map((x) => (
              <li key={x.id} className="py-0.5 font-semibold">
                {x.nama}
              </li>
            ))}
            {(banyak.dilewati ?? []).map((x) => (
              <li key={x} className="py-0.5 text-meta text-tinta-redup">
                Dilewati — {x}
              </li>
            ))}
          </ul>
        )}
        <p className="text-isi text-jendela-teks">
          Kandidat pindah ke tab <strong>Cadangan</strong> dan tidak dikabari apa pun.
        </p>
        <label className="block">
          <span className={labelBagian}>Alasan</span>{' '}
          <span className="text-meta text-jendela-abu">(opsional)</span>
          <textarea
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={2}
            maxLength={2000}
            className={`${KELAS_AREA_JENDELA} mt-1.5 w-full`}
            placeholder="mis. menunggu pembanding, atau menunggu konfirmasi user"
          />
        </label>
      </div>
    </Modal>
  );
}

/** Baris "Untuk semua kandidat" memakai pemilih posisi yang sama; ia bukan kandidat sungguhan. */
const KANDIDAT_SEMUA: KandidatPemetaan = {
  id: '__semua__',
  nama: 'semua kandidat',
  subjek: null,
  positionIdTercatat: null,
  usulanPositionId: null,
  ketikanTakCocok: null,
};

/**
 * Isian yang mengikuti baris "Untuk semua kandidat" (mockup J03): ditulis
 * "Sama seperti semua", diklik → jadi pilihan sendiri. Berupa tombol supaya
 * terjangkau papan ketik dan namanya menyebut orangnya.
 */
function SamaSepertiSemua({ label, onKlik }: { label: string; onKlik: () => void }) {
  return (
    <button
      type="button"
      onClick={onKlik}
      aria-label={label}
      title="Klik untuk memilih sendiri"
      className="flex h-10 w-full items-center rounded-lg px-3 text-left text-isi text-jendela-abu hover:bg-jendela-latar hover:text-jendela-teks"
    >
      Sama seperti semua
    </button>
  );
}
