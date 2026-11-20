'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from './Modal';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { PeringatanCekNama } from './PeringatanCekNama';
import { KotakPeringatan } from './KotakPeringatan';
import { SaklarSegmen } from './SaklarSegmen';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { EmailPembeda, namaKembar, PesanPerLowongan, versiLowongan, type ButirAntrean, type LowonganKirim } from './JendelaKirim';
import { jalankanKiriman, type ButirKirim } from './kiriman-berjalan';
import { PilihAlasanTidakLolos } from './PilihAlasanTidakLolos';
import {
  PilihPosisiKandidat,
  TerapkanPosisiSemua,
  posisiAwal,
  type KandidatPemetaan,
  type OpsiLowongan,
} from './PemilihLowonganKandidat';
import { KODE_ALASAN_TIDAK_LOLOS, LABEL_ALASAN_TIDAK_LOLOS, type KodeAlasanTidakLolos } from '@/lib/alasan-tidak-lolos';
import { alasanMundur, DAFTAR_ALASAN_MUNDUR, periksaAlasanMundur } from '@/lib/alasan-mundur';
import { offerDeclineReasonLabel, tabLamaranLabel } from '@/lib/labels';
import type { OfferDeclineReason } from '@prisma/client';
import { bagiVersi, BATAS_EMAIL_SEKALI, pesanBatasEmail, periksaTemplateKiriman } from '@/lib/template-kiriman';
import type { TabLamaran } from '@/lib/tahap';
import { kabarTidakLolosUntuk, peringatanTidakLolos, type JalurTidakLolos, type KabarTidakLolos } from '@/lib/tidak-lolos';
import { PESAN_GAGAL_MEMUAT, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { Bagian, Info, KartuPilih, Lipat, SebabMati, YangAkanTerjadi } from './PolaJendela';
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
const labelBagian = 'text-isi font-semibold text-tinta';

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
  const [kabar, setKabar] = useState<'EMAIL' | 'WHATSAPP' | 'TIDAK'>(penolakanMenyala ? 'EMAIL' : 'TIDAK');
  const [alasanKode, setAlasanKode] = useState<KodeAlasanTidakLolos | ''>('');
  /**
   * Alasan per kandidat (keputusan 9g, 30 Oktober 2026): satu alasan untuk
   * semua, atau ditentukan per kandidat — yang diisi di baris kandidat menang
   * atas alasan untuk semua.
   */
  const [alasanPer, setAlasanPer] = useState<Record<string, KodeAlasanTidakLolos | ''>>({});
  const alasanUntuk = (id: string): KodeAlasanTidakLolos | '' => alasanPer[id] || alasanKode;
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
  const [posisiSemua, setPosisiSemua] = useState('');
  const belumDipetakan = pemetaan ? pemetaan.kandidat.filter((k) => !posisiPilih[k.id] && !dikeluarkan.includes(k.id)) : [];
  const [lowongan, setLowongan] = useState<LowonganKirim[] | null>(null);
  const [namaTes, setNamaTes] = useState<string[]>([]);
  const [posisiPer, setPosisiPer] = useState<Record<string, string | null>>({});
  const [pesan, setPesan] = useState<Record<string, { perihal: string; isi: string; disunting: boolean }>>({});
  const [simpanDefault, setSimpanDefault] = useState(false);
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
  const alasanKosong = tanpaAlasan.length > 0 || belumDipetakan.length > 0;
  /** Hanya kalau surat benar-benar berangkat — yang dimatikan tidak memakan jatah. */
  const lewatBatasEmail = kabar === 'EMAIL' && penolakanMenyala && kandidat.length > BATAS_EMAIL_SEKALI;

  async function jalankan() {
    setSibuk(true);
    setError(null);
    if (simpanDefault && kabar !== 'TIDAK' && contohLowongan) {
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
      const sebutanPilihan = pemetaan?.lowongan.find((x) => x.id === posisiPilih[k.id])?.sebutan ?? null;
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
          note: catatanTambahan || undefined,
          ...(pemetaan ? { positionId: posisiPilih[k.id] || null } : {}),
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
    setSibuk(false);
    if (antrean.length > 0) {
      onAntrean(antrean);
    }
    selesai(hasil.ringkas, hasil.gagal, hasil.dilewati);
  }

  const lowonganDipakai = lowongan ?? [];
  const tahapTeks = tabLamaranLabel[tahap].text;
  /** Yang benar-benar menerima surat: email menyala + punya alamat. */
  const jumlahEmail = kabar === 'EMAIL' && penolakanMenyala ? kandidat.filter((k) => k.email).length : 0;
  const adaWaBerversi = kabar === 'WHATSAPP' && daftarVersi.length > 1;
  /** Alasan yang diisi per baris — Lipat "Atur per kandidat" terbuka sendiri kalau ada. */
  const adaAlasanPer = Object.values(alasanPer).some(Boolean);

  /**
   * Sebab tombol mati (pola 6): SATU kalimat jingga di kiri kaki, bukan daftar
   * nama sepanjang baris — namanya di tooltip, dan di tabel "Atur per kandidat".
   */
  const sebabMati =
    belumDipetakan.length > 0 ? (
      <span title={belumDipetakan.map((k) => k.nama).join(', ')}>
        {banyak ? `${belumDipetakan.length} kandidat belum punya posisi` : 'Posisi belum dipilih'}
      </span>
    ) : tanpaAlasan.length > 0 ? (
      <span title={tanpaAlasan.map((k) => k.nama).join(', ')}>
        {banyak && alasanKode === '' && tanpaAlasan.length === kandidat.length
          ? 'Alasan belum dipilih'
          : banyak
            ? `${tanpaAlasan.length} kandidat belum punya alasan`
            : 'Alasan belum dipilih'}
      </span>
    ) : masalahPesan.tolak.length > 0 ? (
      'Pesan belum bisa dikirim: lihat yang merah di bagian Pesan.'
    ) : lewatBatasEmail ? (
      `Lebih dari ${BATAS_EMAIL_SEKALI} email sekaligus.`
    ) : null;

  /** Label tombol akhir = akibatnya (pola 6). */
  const labelTandai =
    kabar === 'WHATSAPP'
      ? 'Tandai tidak lolos & buka antrean WhatsApp'
      : jumlahEmail > 0
        ? `Tandai tidak lolos & kirim ${jumlahEmail === 1 ? 'email' : `${jumlahEmail} email`}`
        : banyak
          ? `Tandai ${kandidat.length} kandidat tidak lolos`
          : 'Tandai tidak lolos';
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
            <button onClick={() => setPeriksa(false)} disabled={sibuk} className={kelasTombol('sekunder', 'sedang')}>
              Kembali
            </button>
            <button
              onClick={() => void jalankan()}
              disabled={sibuk || !sudahDiperiksa}
              className={kelasTombol('bahaya', 'sedang')}
            >
              {sibuk ? `Mengerjakan${maju ? ` ${maju.selesai}/${maju.total}` : ''}…` : labelTandai}
            </button>
          </>
        ) : (
          <>
            <SebabMati>{sebabMati}</SebabMati>
            <button onClick={mintaTutup} className={kelasTombol('sekunder', 'sedang')}>
              Batal
            </button>
            <button
              onClick={() => {
                setSudahDiperiksa(false);
                setPeriksa(true);
              }}
              disabled={sibuk || sebabMati !== null || lowongan === null}
              className={kelasTombol('bahayaGaris', 'sedang')}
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
      ) : (
      <>
        <PeringatanCekNama daftar={cekNama} ubahData={ubahData} />
        <PeringatanDuaHrd
          lamaranIds={kandidat.map((k) => k.id)}
          jendela="TIDAK_LOLOS"
          namaKandidat={new Map(kandidat.map((k) => [k.id, k.nama]))}
        />
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}

        {pemetaan && (
          <Bagian nomor={nomor()} judul="Posisi" inti="Supaya tercatat gugur di lowongan mana.">
            {pemetaan.lowongan.length === 0 && (
              <p className="mb-2 text-meta text-rose-700">
                Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.
              </p>
            )}
            {pemetaan.kandidat.length > 1 && (
              <TerapkanPosisiSemua
                jumlah={pemetaan.kandidat.length}
                lowongan={pemetaan.lowongan}
                nilai={posisiSemua}
                ubah={setPosisiSemua}
                terapkan={() =>
                  setPosisiPilih(Object.fromEntries(pemetaan.kandidat.map((k) => [k.id, posisiSemua])))
                }
              />
            )}
            <table className="mt-2 w-full table-fixed border-collapse text-isi">
              <tbody>
                {pemetaan.kandidat
                  .filter((k) => !dikeluarkan.includes(k.id))
                  .map((k) => (
                    <tr key={k.id} className="align-top">
                      <td className="w-[38%] border-b border-zinc-100 py-2.5 pr-3">
                        <p className="font-semibold text-tinta">{k.nama}</p>
                        {k.subjek && <p className="mt-0.5 break-words text-meta text-tinta-redup">{k.subjek}</p>}
                      </td>
                      <td className="border-b border-zinc-100 py-2.5">
                        <PilihPosisiKandidat
                          kandidat={k}
                          lowongan={pemetaan.lowongan}
                          nilai={posisiPilih[k.id] ?? ''}
                          ubah={(id) => setPosisiPilih((x) => ({ ...x, [k.id]: id }))}
                        />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Bagian>
        )}

        {/* Alasan (9g): satu pilihan untuk semua di atas — itu yang menonjol;
            pengecualian per kandidat dilipat di tabel. */}
        <Bagian
          nomor={nomor()}
          judul="Alasan"
          inti={banyak ? 'Satu alasan untuk semua kandidat. Bisa diganti per kandidat di bawahnya.' : undefined}
        >
          <PilihAlasanTidakLolos
            nilai={alasanKode}
            ubah={setAlasanKode}
            label={banyak ? 'Alasan untuk semua kandidat' : 'Alasan tidak lolos'}
          />
          {banyak && (
            <Lipat
              terbuka={adaAlasanPer || adaWaBerversi}
              ringkas={`Atur per kandidat (${kandidat.length})${
                adaAlasanPer ? ` · ${Object.values(alasanPer).filter(Boolean).length} alasan diganti` : ''
              }`}
            >
              <div className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200">
                <table className="w-full table-fixed border-collapse text-isi">
                  <thead className="sticky top-0 bg-zinc-50 text-left text-meta text-tinta-redup">
                    <tr>
                      <th className="w-[38%] px-3 py-2 font-semibold">Kandidat</th>
                      <th className="px-3 py-2 font-semibold">Alasan</th>
                      {adaWaBerversi && <th className="w-[24%] px-3 py-2 font-semibold">Pesan WhatsApp</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {kandidat.map((k) => (
                      <tr key={k.id} className="border-t border-zinc-100 align-middle">
                        <td className="px-3 py-1.5">
                          <span className="font-medium text-tinta">{k.nama}</span>{' '}
                          {/* T026: nama kembar dibedakan dengan emailnya. */}
                          <EmailPembeda nama={k.nama} email={k.email} kembar={namaKembar(kandidat)} />
                        </td>
                        <td className="px-3 py-1.5">
                          {/* Kosong = ikut alasan untuk semua (9g). */}
                          <select
                            value={alasanPer[k.id] ?? ''}
                            onChange={(e) =>
                              setAlasanPer((s) => ({ ...s, [k.id]: e.target.value as KodeAlasanTidakLolos | '' }))
                            }
                            disabled={sibuk}
                            aria-label={`Alasan untuk ${k.nama}`}
                            className={`${KELAS_ISIAN} w-full py-1 text-meta ${
                              alasanUntuk(k.id) === '' ? 'border-amber-400' : ''
                            }`}
                          >
                            <option value="">
                              {alasanKode ? `Sama (${LABEL_ALASAN_TIDAK_LOLOS[alasanKode]})` : '— Pilih alasan —'}
                            </option>
                            {KODE_ALASAN_TIDAK_LOLOS.map((kode) => (
                              <option key={kode} value={kode}>
                                {LABEL_ALASAN_TIDAK_LOLOS[kode]}
                              </option>
                            ))}
                          </select>
                        </td>
                        {adaWaBerversi && (
                          <td className="px-3 py-1.5">
                            {/* Pesan WhatsApp kandidat ini — dibagi bergiliran, boleh diganti. */}
                            <select
                              value={versiDari(versiKandidat[k.id]).id ?? ''}
                              onChange={(e) => setVersiKandidat((s) => ({ ...s, [k.id]: e.target.value || null }))}
                              disabled={sibuk}
                              aria-label={`Pesan untuk ${k.nama}`}
                              className={`${KELAS_ISIAN} w-full py-1 text-meta`}
                            >
                              {daftarVersi.map((v, i) => (
                                <option key={v.id ?? '-'} value={v.id ?? ''}>
                                  {sebutanPesan(v.sebutan, i)}
                                </option>
                              ))}
                            </select>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Lipat>
          )}
          {catatanTambahan && (
            <div className="mt-3 rounded-xl bg-zinc-50 px-3 py-2.5 text-isi text-zinc-700">
              <p className="m-0 font-medium text-tinta">Catatan dari jendela tinjauan</p>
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
            <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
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
          {adaWaBerversi && (
            <Info>Pesan WhatsApp dibagi bergiliran ke kandidat. Ganti per kandidat lewat “Atur per kandidat”.</Info>
          )}
          {masalahPesan.tolak.length > 0 && (
            <ul className="mt-3 list-disc space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 pl-7 text-isi text-rose-700">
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
 * yang tidak dikabari tidak bisa dibatalkan, di tahap mana pun ("Buka lagi" dihapus,
 * 9i). Pilihan massal yang mencampur keduanya mendapat satu kalimat per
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
  alasanUntuk: (id: string) => KodeAlasanTidakLolos | '';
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
      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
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
      <div className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200">
        <table className="w-full table-fixed border-collapse text-isi">
          <thead className="sticky top-0 bg-zinc-50 text-left text-meta text-tinta-redup">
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
                <tr key={k.id} className="border-t border-zinc-100 align-top">
                  <td className="px-3 py-2">
                    <span className="flex items-start justify-between gap-2">
                      <span className="block font-semibold text-tinta">
                        {k.nama} <EmailPembeda nama={k.nama} email={k.email} kembar={namaKembar(kandidat)} />
                      </span>
                      {keluarkan && !sibuk && (
                        <button
                          type="button"
                          onClick={() => keluarkan(k.id)}
                          aria-label={`Keluarkan ${k.nama} dari daftar`}
                          className="shrink-0 text-meta text-tinta-redup underline-offset-2 hover:text-rose-700 hover:underline"
                        >
                          Keluarkan
                        </button>
                      )}
                    </span>
                    {emailBerangkat && (
                      <span className="block truncate text-meta text-tinta-redup" title={k.email || undefined}>
                        {k.email || '(tanpa email)'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-tinta">{kode ? LABEL_ALASAN_TIDAK_LOLOS[kode] : '—'}</td>
                  <td className="px-3 py-2 text-tinta">{sebutanKabar(k)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {catatanTambahan && (
        <p className="text-meta text-tinta-redup">
          Catatan tambahan (untuk semua, tidak dikirim ke kandidat): {catatanTambahan}
        </p>
      )}
      <p className="text-meta text-tinta-redup">Alasan yang dipilih tidak pernah ikut dikirim ke kandidat.</p>
      <label className="flex items-center gap-2 text-isi font-semibold text-tinta">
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
  alasanKode: KodeAlasanTidakLolos | '';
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
          <button onClick={onBatal} disabled={sibuk} className={kelasTombol('sekunder', 'sedang')}>
            Kembali
          </button>
          <button onClick={onLanjut} disabled={sibuk || !sudahDiperiksa} className={kelasTombol('bahaya', 'sedang')}>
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
  const salah = periksaAlasanMundur(alasanKode, alasan);
  const catatanWajib = alasanMundur(alasanKode)?.catatanWajib ?? false;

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
      tutup={tutup}
      label="Mengundurkan diri"
      judul="Mengundurkan diri"
      keterangan={`${kandidat.nama} · tahap ${label}`}
      keteranganKaki={
        salah && alasanKode ? (
          <span className="font-semibold text-amber-800">{salah}</span>
        ) : (
          'Link yang masih berlaku tidak dimatikan. Bisa dibatalkan dari tab Mengundurkan diri.'
        )
      }
      kaki={
        <>
          <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button onClick={() => void jalankan()} disabled={sibuk || salah !== null} className={kelasTombol('utama', 'sedang')}>
            {sibuk ? 'Mencatat…' : 'Catat mengundurkan diri'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
        <p className="text-isi text-tinta">
          Kandidat ini menyatakan tidak melanjutkan prosesnya. Tidak ada kabar yang dikirim dari sini.
        </p>
        <label className="block">
          <span className={labelBagian}>
            Alasan <span className="text-rose-600">*</span>
          </span>
          <select
            value={alasanKode}
            onChange={(e) => setAlasanKode(e.target.value)}
            className={`${KELAS_ISIAN} mt-1.5 w-full ${alasanKode ? '' : 'border-amber-400'}`}
          >
            <option value="">— Pilih alasan —</option>
            {DAFTAR_ALASAN_MUNDUR.map((a) => (
              <option key={a.kode} value={a.kode}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelBagian}>Catatan</span>{' '}
          <span className="text-meta text-tinta-redup">
            {catatanWajib ? (
              <>
                (<span className="text-rose-600">wajib</span> untuk alasan ini)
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
            className={`${KELAS_ISIAN} mt-1.5 w-full`}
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
      tutup={tutup}
      label="Kandidat menolak tawaran"
      judul="Kandidat menolak tawaran"
      keterangan={`${kandidat.nama} · tahap Offering`}
      keteranganKaki="Tidak ada kabar yang dikirim dari sini."
      kaki={
        <>
          <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button
            onClick={() => void jalankan()}
            disabled={sibuk || alasanTolak === ''}
            className={kelasTombol('utama', 'sedang')}
          >
            {sibuk ? 'Mencatat…' : 'Catat penolakan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
        <label className="block">
          <span className={labelBagian}>
            Alasan kandidat menolak <span className="text-rose-600">*</span>
          </span>
          <select
            value={alasanTolak}
            onChange={(e) => setAlasanTolak(e.target.value as OfferDeclineReason | '')}
            className={`${KELAS_ISIAN} mt-1.5 w-full ${alasanTolak ? '' : 'border-amber-400'}`}
          >
            <option value="">— Pilih alasan —</option>
            {ALASAN_TOLAK_TAWARAN.map((a) => (
              <option key={a} value={a}>
                {offerDeclineReasonLabel[a]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelBagian}>Catatan</span> <span className="text-meta text-tinta-redup">(opsional)</span>
          <textarea
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={2}
            maxLength={2000}
            className={`${KELAS_ISIAN} mt-1.5 w-full`}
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
      tutup={tutup}
      label="Batalkan penolakan penawaran"
      judul="Batalkan penolakan penawaran"
      keterangan={`${kandidat.nama} · tab Mengundurkan diri`}
      keteranganKaki="Kandidat kembali ke Offering dengan penawaran terkirim. Tidak ada kabar yang dikirim dari sini."
      kaki={
        <>
          <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button
            onClick={() => void jalankan()}
            disabled={sibuk || kurang}
            className={kelasTombol('utama', 'sedang')}
          >
            {sibuk ? 'Menyimpan…' : 'Batalkan penolakan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
        <label className="block">
          <span className={labelBagian}>
            Alasan pembatalan <span className="text-rose-600">*</span>
          </span>{' '}
          <span className="text-meta text-tinta-redup">(minimal 10 huruf)</span>
          <textarea
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={3}
            maxLength={1000}
            className={`${KELAS_ISIAN} mt-1.5 w-full`}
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
}: {
  kandidat: { id: string; nama: string };
  tahap: string;
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = tabLamaranLabel[tahap as keyof typeof tabLamaranLabel]?.text ?? tahap;

  async function jalankan() {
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
      tutup={tutup}
      label="Cadangkan"
      judul="Cadangkan"
      keterangan={`${kandidat.nama} · tahap ${label}`}
      keteranganKaki="Link yang masih berlaku tidak dimatikan. Bisa dibatalkan dari tab Cadangan."
      kaki={
        <>
          <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button onClick={() => void jalankan()} disabled={sibuk} className={kelasTombol('cadangan', 'sedang')}>
            {sibuk ? 'Mencatat…' : 'Cadangkan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
        <p className="text-isi text-tinta">
          Kandidat pindah ke tab <strong>Cadangan</strong> dan tidak dikabari apa pun.
        </p>
        <label className="block">
          <span className={labelBagian}>Alasan</span>{' '}
          <span className="text-meta text-tinta-redup">(opsional)</span>
          <textarea
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={2}
            maxLength={2000}
            className={`${KELAS_ISIAN} mt-1.5 w-full`}
            placeholder="mis. menunggu pembanding, atau menunggu konfirmasi user"
          />
        </label>
      </div>
    </Modal>
  );
}
