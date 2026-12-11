'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { bacaNomor } from '@/lib/whatsapp';
import {
  PILIHAN_MENIT,
  periksaTempat,
  kalimatKirimSekarang,
  susunJamBerurutan,
  type JenisInterview,
} from '@/lib/jadwal-massal';
import { tanggalCepat } from '@/lib/tanggal-cepat';
import { kalenderDariDaftar } from '@/lib/kalender-kerja';
import { peringatanJadwalLibur } from '@/lib/hari-libur';
import { KELAS_ISIAN_LIBUR, KotakLibur } from './KotakLibur';
import { useDaftarLibur } from './useDaftarLibur';
import { useBatasWaktu } from './BatasWaktuKonteks';
import { KALIMAT_JAM_LAMPAU, periksaJamInterview } from '@/lib/jadwal-lampau';
import type { JadwalSesi } from './jadwal-sesi';
import { SEBAB_JATAH, tulisGagalKirim } from '@/lib/template-kiriman';
import Modal from './Modal';
import {
  Bagian,
  BulatanPilih,
  ChipCepat,
  Info,
  KartuPilih,
  Kaki,
  Kepala,
  KELAS_CENTANG_JENDELA,
  KELAS_ISIAN_JENDELA,
  KELAS_ISIAN_KURANG,
  KELAS_KISI_KARTU,
  KELAS_TAUTAN_JENDELA,
  KotakKosong,
  SegmenJendela,
  tombolJendelaKecil,
  Lipat,
  SebabMati,
  YangAkanTerjadi, tombolJendela } from './PolaJendela';
import { useTahanKeluar } from './useTahanKeluar';

/**
 * JENDELA JADWAL INTERVIEW satuan & massal (9j butir 4, Tahap 5). Satu komponen
 * untuk 1 dan N kandidat: waktu & tempat (jam per kandidat, dengan "isi
 * otomatis" berurutan untuk massal), penilai yang diundang, lalu saluran ke
 * kandidat: Email · WhatsApp (antrean) · Sudah dikabari di luar aplikasi.
 *
 * Disimpan lewat jalan tulis yang SUDAH ADA — `SCHEDULE_INTERVIEW` (sesi) atau
 * `INTERVIEW_LANGSUNG` (lamaran tanpa psikotes) — SATU permintaan per kandidat,
 * berurutan, kemajuan "3/12", yang gagal disebut namanya (pola 9g). Kirim massal
 * TIDAK lagi memaksa email (B3); salurannya tercatat di server (B4).
 *
 * Hanya untuk kandidat yang BELUM dijadwalkan; yang sudah dijadwalkan dilewati
 * beserta sebabnya — jadwal yang ada diubah lewat "Jadwalkan ulang".
 *
 * MOCKUP PEMILIK M-J08 (pola B, putaran 3, 20 November 2026):
 *  - "Kapan" + "Tempat" jadi satu bagian "Waktu dan tempat" — keduanya dibaca
 *    sekaligus saat menelepon kandidat, dan dua bagian membuat tempat terlewat;
 *  - chip cepat (Besok 09.00 · Besok 13.00 · hari kerja berikut 09.00) karena
 *    hampir semua interview jatuh di jam-jam itu; untuk massal chip mengisi
 *    "isi otomatis", bukan jam tiap baris — satu jam untuk dua belas orang
 *    berarti dua belas undangan bertabrakan;
 *  - garis jingga pada tanggal/jam kosong baru SESUDAH isiannya ditinggalkan —
 *    jendela yang dibuka sudah bergaris jingga terbaca seperti galat yang belum
 *    dibuat siapa pun;
 *  - "Belum dikabari" jadi baris pilihan kecil, bukan kartu keempat: ia bukan
 *    cara mengabari, dan sebagai kartu setara ia terbaca sama wajarnya dengan
 *    Email.
 * Yang TETAP dari putaran 2–3: SATU nilai menit untuk lama tiap interview DAN
 * jeda isi otomatis (dua angka terpisah bisa berselisih lalu jadwalnya tumpang
 * tindih), salinan HRD disebut di "Yang akan terjadi", sebab tombol mati
 * jingga di kaki, keterangan "di luar aplikasi" boleh kosong.
 */

export type SasaranJadwal = { id: string; dari: 'sesi' | 'lamaran'; nama: string };

type Saluran = 'EMAIL' | 'WHATSAPP' | 'LUAR' | 'SIMPAN';

/** Label isian pola B: 12px abu di atas kotak. */
const LABEL = 'mb-1.5 block text-meta text-jendela-abu';

/** `tempat` = link/lokasi khusus kandidat ini; kosong = ikut isian "Berlaku untuk semua". */
type Baris = { tanggal: string; jam: string; tempat?: string };

const JAM = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MENIT = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

/**
 * Kotak jam pola B: dua dropdown 24 jam di DALAM satu bingkai, "WIB" sebagai
 * akhiran di dalamnya (mockup J08/J09). Bukan `PilihJam`: yang itu menggambar
 * dua kotak bergaris sendiri plus "WIB" di luar, dan dipakai layar lain yang
 * tidak ikut berubah. Aturannya sama — 24 jam, kelipatan lima menit, jam separuh
 * tidak pernah disusun — supaya "01.00" tidak terbaca siang (alasan PilihJam).
 */
export function KotakJam({
  nilai,
  onUbah,
  kurang,
  onTinggal,
  label,
}: {
  nilai: string;
  onUbah: (nilai: string) => void;
  /** Garis jingga: wajib tapi masih kosong, dan sudah disentuh. */
  kurang?: boolean;
  /** Dipanggil saat fokus meninggalkan kotak (dasar garis jingga). */
  onTinggal?: () => void;
  label: string;
}) {
  const [jam = '', menit = ''] = nilai.split(':');
  // Menit lama yang bukan kelipatan lima tetap ditawarkan, supaya membuka
  // jadwal lama tidak diam-diam menggesernya.
  const daftarMenit = menit && !MENIT.includes(menit) ? [...MENIT, menit].sort() : MENIT;
  const ubah = (j: string, m: string) => onUbah(j && m ? `${j}:${m}` : '');
  const kotak = 'h-full cursor-pointer appearance-none bg-transparent px-0.5 text-dasar tabular-nums text-jendela-teks outline-none';
  return (
    <div
      role="group"
      aria-label={label}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onTinggal?.();
      }}
      className={`flex h-10 w-full items-center rounded-lg border border-jendela-garis-isian bg-white px-3 transition focus-within:border-jendela-hijau focus-within:ring-2 focus-within:ring-jendela-hijau-muda ${
        kurang ? KELAS_ISIAN_KURANG : ''
      }`}
    >
      <select aria-label={`${label} — jam`} value={jam} onChange={(e) => ubah(e.target.value, menit || '00')} className={kotak}>
        <option value="">--</option>
        {JAM.map((j) => (
          <option key={j} value={j}>
            {j}
          </option>
        ))}
      </select>
      <span className="text-dasar text-jendela-teks">.</span>
      <select aria-label={`${label} — menit`} value={menit} onChange={(e) => ubah(jam || '09', e.target.value)} className={kotak}>
        <option value="">--</option>
        {daftarMenit.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <span className="ml-auto pl-2 text-meta text-jendela-samar">WIB</span>
    </div>
  );
}

export default function JendelaJadwal({
  sasaran,
  posisi,
  tutup,
  selesai,
}: {
  sasaran: SasaranJadwal[];
  /** Sebutan lowongan (semua sasaran satu lowongan). */
  posisi: string | null;
  tutup: () => void;
  /**
   * `bukaAntrean` = ada kandidat yang masuk antrean WhatsApp interview (disimpan
   * di server, keputusan 5 November 2026) — pemanggil membuka antrean bersama.
   */
  selesai: (kabar: string, bukaAntrean?: boolean) => void;
}) {
  // Masa berlaku formulir data diri = Pengaturan → Batas waktu (3 Desember 2026).
  const masaFormulir = useBatasWaktu().formulir;
  const [bahan, setBahan] = useState<(JadwalSesi & { sasaran: SasaranJadwal })[] | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    void Promise.all(
      sasaran.map(async (s) => {
        const res = await fetch(s.dari === 'sesi' ? `/api/hrd/sessions/${s.id}/jadwal` : `/api/hrd/lamaran/${s.id}/interview`).catch(
          () => null,
        );
        const json = res ? await res.json().catch(() => ({})) : {};
        if (!res?.ok) throw new Error(`${s.nama}: ${json.message ?? 'gagal membaca bahan jadwal'}`);
        return { ...(json.jadwal as JadwalSesi), sasaran: s };
      }),
    )
      .then((b) => !batal && setBahan(b))
      .catch((e: Error) => !batal && setGalatMuat(e.message));
    return () => {
      batal = true;
    };
  }, [sasaran]);

  // Yang sudah dijadwalkan / belum boleh dijadwalkan DILEWATI beserta sebabnya.
  const jalan = useMemo(() => (bahan ?? []).filter((b) => b.bolehDijadwalkan && !b.tersimpan), [bahan]);
  const lewat = useMemo(
    () =>
      (bahan ?? [])
        .filter((b) => !b.bolehDijadwalkan || b.tersimpan)
        .map((b) => ({
          nama: b.nama,
          sebab: b.tersimpan
            ? `sudah dijadwalkan ${b.tersimpan.mulaiTeks}, ubah lewat "Jadwalkan ulang"`
            : (b.alasanTidakBoleh ?? 'belum diputuskan lanjut interview'),
        })),
    [bahan],
  );

  const [jenis, setJenis] = useState<JenisInterview>('OFFLINE');
  const [menit, setMenit] = useState(60);
  const [tempat, setTempat] = useState('');
  const [catatan, setCatatan] = useState('');
  const [jadwal, setJadwal] = useState<Record<string, Baris>>({});
  // Jeda isi otomatis = `menit` (lama tiap interview) — satu angka, lihat kepala berkas.
  const [oto, setOto] = useState({ tanggal: '', jam: '09:00' });
  const [otoGalat, setOtoGalat] = useState<string | null>(null);
  // Isian yang sudah ditinggalkan (`<id>:tanggal`, `<id>:jam`) — dasar garis jingga.
  const [disentuh, setDisentuh] = useState<ReadonlySet<string>>(new Set());
  const [userIds, setUserIds] = useState<string[] | null>(null);
  const [saluran, setSaluran] = useState<Saluran>('EMAIL');
  const [keteranganLuar, setKeteranganLuar] = useState('');
  const [formLewat, setFormLewat] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  const [tanya, setTanya] = useState<{ sisa: number } | null>(null);
  const [kemajuan, setKemajuan] = useState<{ selesai: number; total: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const jalanRef = useRef(false);
  useTahanKeluar(kemajuan !== null, 'Jadwal sedang disimpan. Jangan tinggalkan halaman ini sampai selesai.');

  // Chip cepat dihitung sekali saat jendela dibuka: "Besok" yang berganti arti
  // di tengah pengisian (lewat tengah malam) lebih membingungkan daripada basi.
  const dibuka = useMemo(() => new Date(), []);
  // Hari libur dari SERVER (database menang) — fitur #8. Chip baru muncul setelah
  // daftarnya termuat, supaya "hari kerja berikut" tidak jatuh di hari libur.
  // Jam kerja Pengaturan ikut (hari kerja menentukan "hari kerja berikut").
  const kalJendela = useDaftarLibur();
  const daftarLibur = kalJendela?.daftar ?? null;
  const chip = useMemo(() => {
    if (kalJendela === null) return [];
    const [besok, hk] = tanggalCepat(dibuka, 1, kalenderDariDaftar(kalJendela.daftar, kalJendela.jamKerja));
    return [
      { tanggal: besok.tanggal, jam: '09:00', teks: `${besok.sebutan}, 09.00` },
      { tanggal: besok.tanggal, jam: '13:00', teks: `${besok.sebutan}, 13.00` },
      ...(hk ? [{ tanggal: hk.tanggal, jam: '09:00', teks: `${hk.sebutan}, 09.00` }] : []),
    ];
  }, [dibuka, kalJendela]);

  const sentuh = (kunci: string) => setDisentuh((s) => (s.has(kunci) ? s : new Set([...s, kunci])));

  // Penilai: user lowongan (sama untuk semua — satu lowongan); bawaan = "ikut interview".
  const users = jalan[0]?.users ?? bahan?.[0]?.users ?? [];
  const pilihUser = userIds ?? users.filter((u) => u.dicentang).map((u) => u.id);
  const penilai = users.filter((u) => pilihUser.includes(u.id));

  const cekTempat = periksaTempat(jenis, tempat);
  // Tiap kandidat boleh punya link/lokasi sendiri; yang kosong memakai isian umum.
  // Diperiksa per kandidat dengan pemeriksa yang sama dengan server.
  const tempatDari = (b: Baris | undefined) => b?.tempat?.trim() || tempat;
  const cekTempatKandidat = (id: string) => periksaTempat(jenis, tempatDari(jadwal[id]));
  const tempatSalah = jalan.filter((b) => !cekTempatKandidat(b.sasaran.id).ok);
  const sekarang = Date.now();
  const waktuDari = (b: Baris | undefined) => (b && b.tanggal && b.jam ? `${b.tanggal}T${b.jam}` : '');
  const belumLengkap = jalan.filter((b) => waktuDari(jadwal[b.sasaran.id]) === '');
  // Jam lampau (review HRD 1 Desember 2026, #2): boleh HANYA dengan "Sudah dikabari
  // di luar aplikasi", tidak sebelum tanggal lamaran masuk — aturan yang sama
  // dengan server (`periksaJamInterview`). Tanpa email ke kandidat: link formulir
  // hanya lewat antrean WhatsApp.
  const jamSalah = jalan
    .map((b) => {
      const w = waktuDari(jadwal[b.sasaran.id]);
      if (w === '') return null;
      const cek = periksaJamInterview({
        mulai: new Date(`${w}:00+07:00`),
        sekarang: new Date(sekarang),
        kabar: saluran,
        diterima: b.diterima ? new Date(b.diterima) : null,
      });
      return cek.ok ? null : { id: b.sasaran.id, nama: b.nama, sebab: cek.sebab };
    })
    .filter((x): x is { id: string; nama: string; sebab: string } => x !== null);
  const sudahLewat = jamSalah;
  const adaLampau = jalan.some((b) => {
    const w = waktuDari(jadwal[b.sasaran.id]);
    return w !== '' && new Date(`${w}:00+07:00`).getTime() <= sekarang;
  });
  const formLewatBerlaku: 'WHATSAPP' | 'EMAIL' = adaLampau ? 'WHATSAPP' : formLewat;
  const kandidatEmail = saluran === 'EMAIL' || (saluran === 'LUAR' && formLewatBerlaku === 'EMAIL');
  const lewatWa = saluran === 'WHATSAPP' || (saluran === 'LUAR' && formLewatBerlaku === 'WHATSAPP');
  const templateEmailSiap = jalan.every((b) => b.templateEmailSiap);
  const tanpaEmail = kandidatEmail ? jalan.filter((b) => !b.tujuan) : [];
  const nomorSalah = lewatWa ? jalan.filter((b) => !b.telepon || !bacaNomor(b.telepon).ok) : [];

  const dasarSah =
    jalan.length > 0 && tempatSalah.length === 0 && belumLengkap.length === 0 && sudahLewat.length === 0 && !kemajuan;
  // Keterangan "di luar aplikasi" boleh kosong (B2, 20 November 2026).
  // "Belum dikabari" tidak mengirim apa pun, jadi syarat email tidak berlaku.
  const bisaKirim =
    dasarSah && (saluran === 'SIMPAN' || !(kandidatEmail && (!templateEmailSiap || tanpaEmail.length > 0)));

  // Tombol utama menyebut yang BENAR-BENAR terjadi (B2): "kirim email" hanya
  // kalau aplikasi memang mengirim email undangan ke kandidat; "kirim ke
  // penilai" hanya kalau ada penilai yang dicentang.
  const n = jalan.length;
  const ekorJumlah = n > 1 ? ` (${n})` : '';
  const kePenilai = penilai.length > 0 ? ', kirim ke penilai,' : '';
  const labelUtama =
    saluran === 'SIMPAN'
      ? `Simpan jadwal saja${ekorJumlah}`
      : saluran === 'EMAIL'
        ? `Simpan dan kirim email${ekorJumlah}`
        : saluran === 'WHATSAPP'
          ? `Simpan${kePenilai} dan buka antrean WhatsApp${ekorJumlah}`
          : formLewatBerlaku === 'EMAIL'
            ? `Simpan${kePenilai} dan email link formulir${ekorJumlah}`
            : `Simpan${kePenilai} dan buka antrean WhatsApp formulir${ekorJumlah}`;

  // Surat yang berangkat: email kandidat (kalau lewat email) + satu undangan per penilai per kandidat.
  // (Salinan ke kotak surat HRD tidak dihitung di sini — hitungan ini dipakai
  // memeriksa jatah dan tidak diubah oleh penyelarasan tampilan.)
  const jumlahSurat = saluran === 'SIMPAN' ? 0 : jalan.length * ((kandidatEmail ? 1 : 0) + penilai.length);

  function terapkanOtomatis(dari = oto) {
    const r = susunJamBerurutan({ tanggal: dari.tanggal, jam: dari.jam, tiapMenit: menit, jumlah: jalan.length });
    if (!r.ok) {
      setOtoGalat(r.sebab);
      return;
    }
    setOtoGalat(null);
    setJadwal((lama) =>
      Object.fromEntries(
        jalan.map((b, i) => [
          b.sasaran.id,
          { ...lama[b.sasaran.id], tanggal: r.waktu[i].slice(0, 10), jam: r.waktu[i].slice(11, 16) },
        ]),
      ),
    );
  }

  async function mintaKirim() {
    setGalat(null);
    if (jumlahSurat === 0) {
      void simpan(saluran === 'SIMPAN');
      return;
    }
    const res = await fetch('/api/hrd/jatah-email').catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setGalat(json.message ?? 'Gagal membaca sisa jatah email.');
      return;
    }
    setTanya({ sisa: json.sisa as number });
  }

  async function simpan(simpanSaja: boolean) {
    if (jalanRef.current || tempatSalah.length > 0) return;
    jalanRef.current = true;
    setTanya(null);
    setGalat(null);
    setKemajuan({ selesai: 0, total: jalan.length });
    const emailPenilai = penilai.map((u) => u.email.toLowerCase());
    const gagal: string[] = [];
    const belum: string[] = [];
    const berhasil: { sesiId: string; nama: string }[] = [];
    const tanpaNomor: string[] = [];
    const sudahDiisi: string[] = [];
    let n = 0;
    for (const b of jalan) {
      const ct = cekTempatKandidat(b.sasaran.id);
      const lokasi = ct.ok ? ct.lokasi : '';
      const umum = {
        mulai: waktuDari(jadwal[b.sasaran.id]),
        menit,
        jenis,
        lokasi,
        catatan: catatan.trim() || undefined,
        kabar: simpanSaja ? 'SIMPAN' : saluran,
        ...(saluran === 'LUAR' && !simpanSaja ? { keteranganLuar: keteranganLuar.trim(), formLewat: formLewatBerlaku } : {}),
        sertakanForm: true,
        formValidForDays: masaFormulir,
      };
      const res =
        b.sasaran.dari === 'sesi'
          ? await fetch(`/api/hrd/sessions/${b.sasaran.id}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'SCHEDULE_INTERVIEW', ...umum, tamu: emailPenilai, kirim: true }),
            }).catch(() => null)
          : await fetch(`/api/hrd/lamaran/${b.sasaran.id}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'INTERVIEW_LANGSUNG', ...umum, userIds: pilihUser, tamu: [] }),
            }).catch(() => null);
      const json = res ? await res.json().catch(() => ({})) : {};
      if (!res?.ok) gagal.push(`${b.nama}: ${json.message ?? (res ? 'gagal' : 'jaringan terputus')}`);
      else {
        berhasil.push({ sesiId: b.sasaran.dari === 'sesi' ? b.sasaran.id : json.sessionId, nama: b.nama });
        if (json.antrean && json.antrean.nomorTerbaca === false) tanpaNomor.push(b.nama);
        // "Di luar aplikasi" + formulir sudah diisi: tidak ada yang masuk antrean (review HRD 9 Desember 2026).
        if (json.formulirDiisi) sudahDiisi.push(b.nama);
        if (json.email && json.email.terkirim === false) belum.push(tulisGagalKirim(b.nama, 'undangan tidak terkirim', json.email));
        else if (json.emailInternal?.sebab === SEBAB_JATAH) belum.push(tulisGagalKirim(b.nama, '', json.emailInternal));
      }
      n += 1;
      setKemajuan({ selesai: n, total: jalan.length });
    }
    jalanRef.current = false;
    setKemajuan(null);
    const semuaSudahDiisi = sudahDiisi.length > 0 && sudahDiisi.length === berhasil.length;
    const teks =
      `${berhasil.length} jadwal tersimpan` +
      (simpanSaja
        ? '. Belum ada yang dikirim.'
        : semuaSudahDiisi
          ? '. Formulir data diri sudah diisi kandidat, jadi tidak ada yang dikirim ke kandidat.'
          : lewatWa
            ? '. Pesannya masuk antrean WhatsApp.'
            : ' dan undangannya dikirim.') +
      (sudahDiisi.length > 0 && !semuaSudahDiisi ? ` Tidak dikirim (formulir sudah diisi): ${sudahDiisi.join(' · ')}.` : '') +
      (tanpaNomor.length ? ` Nomor WhatsApp belum terbaca (tidak masuk antrean): ${tanpaNomor.join(' · ')}.` : '') +
      (belum.length ? ` Belum terkirim: ${belum.join(' · ')}` : '') +
      (gagal.length ? ` Gagal: ${gagal.join(' · ')}` : '') +
      (lewat.length ? ` Dilewati: ${lewat.map((l) => `${l.nama} (${l.sebab})`).join(' · ')}` : '');
    if (gagal.length && berhasil.length === 0) {
      setGalat(teks);
      return;
    }
    selesai(teks, lewatWa && !simpanSaja && berhasil.length > tanpaNomor.length);
  }

  // Pola 2: judul pendek tanpa angka; jumlah/nama + lowongan di baris kecil.
  const judul = 'Jadwalkan interview';
  const sub =
    sasaran.length === 1 ? `${sasaran[0].nama} · ${posisi ?? '—'}` : `${sasaran.length} kandidat · ${posisi ?? '—'}`;
  const kataTempat = jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi';
  const satu = sasaran.length === 1 && jalan.length === 1 ? jalan[0] : null;
  const sudahIsiForm = (b: (typeof jalan)[number]) => b.formSebelumnya !== null && b.formSebelumnya.status !== 'MENUNGGU';
  // Link formulir ikut untuk SEMUA yang bisa dikirimi formulir — yang sudah
  // mengisi pun menerima link yang sama (keputusan pemilik 27 November 2026).
  const belumIsiForm = jalan.filter((b) => b.bisaKirimForm);
  const sudahIsi = jalan.filter((b) => b.bisaKirimForm && sudahIsiForm(b));

  // Sebab tombol utama mati (pola 6) — urutannya sama dengan syarat `bisaKirim`.
  const sebabMati =
    !bahan || jalan.length === 0 || kemajuan || tanya || bisaKirim
      ? null
      : belumLengkap.length > 0
        ? satu
          ? 'Isi tanggal dan jam mulai dulu.'
          : `Isi tanggal dan jam untuk ${belumLengkap.length} kandidat lagi.`
        : sudahLewat.length > 0
          ? satu
            ? sudahLewat[0].sebab
            : `${sudahLewat.map((b) => b.nama).join(', ')}: ${sudahLewat[0].sebab.charAt(0).toLowerCase()}${sudahLewat[0].sebab.slice(1)}`
          : tempatSalah.length > 0
            ? `Isi ${kataTempat.toLowerCase()} dulu.`
            : kandidatEmail && !templateEmailSiap
              ? 'Template email interview belum dibuat.'
              : tanpaEmail.length > 0
                ? `Tanpa alamat email: ${tanpaEmail.map((b) => b.nama).join(', ')}.`
                : null;

  const ubahBaris = (id: string, x: Partial<Baris>) =>
    setJadwal((j) => ({ ...j, [id]: { ...(j[id] ?? { tanggal: '', jam: '' }), ...x } }));

  // Daftar nama "A, B, dan C" untuk kalimat "Yang akan terjadi".
  const sebutNama = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} dan ${xs[xs.length - 1]}`);

  return (
    <Modal tutup={tutup} lebar="kerja" label={judul} tinggiTetap tahan={kemajuan !== null}>
      <Kepala judul={judul} sub={sub} tutup={tutup} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {galatMuat && (
          <p className="mx-7 mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{galatMuat}</p>
        )}
        {!bahan && !galatMuat && <p className="px-7 py-5 text-isi text-jendela-abu">Membaca data kandidat…</p>}
        {/* Semua sasaran dilewati: tidak ada yang bisa diisi, jadi sebabnya
            ditulis sebagai isi jendela — bukan pita peringatan di atas isian. */}
        {bahan && jalan.length === 0 && lewat.length > 0 && (
          <div className="space-y-1 px-7 py-5 text-isi text-jendela-teks">
            {lewat.map((l) => (
              <p key={l.nama}>
                <span className="font-medium">{l.nama}</span> <span className="text-jendela-abu">— {l.sebab}.</span>
              </p>
            ))}
          </div>
        )}

        {bahan && jalan.length > 0 && (
          <>
            {/* ── 1. WAKTU DAN TEMPAT ── */}
            <div className="border-b border-jendela-garis-bagian px-7 py-5">
              <Bagian nomor={1} judul="Waktu dan tempat">
                {satu ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                      <div onBlur={() => sentuh(`${satu.sasaran.id}:tanggal`)}>
                        <span className={LABEL}>Tanggal</span>
                        <IsianTanggal
                          aria-label={`Tanggal interview ${satu.nama}`}
                          value={jadwal[satu.sasaran.id]?.tanggal ?? ''}
                          onChange={(v) => ubahBaris(satu.sasaran.id, { tanggal: v })}
                          className={`${KELAS_ISIAN_JENDELA} w-full ${
                            disentuh.has(`${satu.sasaran.id}:tanggal`) && !jadwal[satu.sasaran.id]?.tanggal ? KELAS_ISIAN_KURANG : ''
                          } ${peringatanJadwalLibur(jadwal[satu.sasaran.id]?.tanggal ?? '', daftarLibur ?? []) ? KELAS_ISIAN_LIBUR : ''}`}
                        />
                      </div>
                      <div>
                        <span className={LABEL}>Jam mulai</span>
                        <KotakJam
                          label={`Jam mulai ${satu.nama}`}
                          nilai={jadwal[satu.sasaran.id]?.jam ?? ''}
                          onUbah={(jam) => ubahBaris(satu.sasaran.id, { jam })}
                          onTinggal={() => sentuh(`${satu.sasaran.id}:jam`)}
                          kurang={disentuh.has(`${satu.sasaran.id}:jam`) && !jadwal[satu.sasaran.id]?.jam}
                        />
                      </div>
                      <label className="block">
                        <span className={LABEL}>Lama</span>
                        <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${KELAS_ISIAN_JENDELA} w-full`}>
                          {PILIHAN_MENIT.map((m) => (
                            <option key={m} value={m}>
                              {m} menit
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="mb-4">
                      <ChipCepat
                        label="Cepat:"
                        pilihan={chip.map((c) => ({
                          kunci: `${c.tanggal}T${c.jam}`,
                          teks: c.teks,
                          aktif: waktuDari(jadwal[satu.sasaran.id]) === `${c.tanggal}T${c.jam}`,
                        }))}
                        onPilih={(k) => ubahBaris(satu.sasaran.id, { tanggal: k.slice(0, 10), jam: k.slice(11, 16) })}
                      />
                    </div>
                    {/* Kotak kuning hari libur (mockup PeringatanJadwal): hanya memberi tahu, tidak menahan tombol. */}
                    {(() => {
                      const k = peringatanJadwalLibur(jadwal[satu.sasaran.id]?.tanggal ?? '', daftarLibur ?? []);
                      return k ? (
                        <div className="mb-4">
                          <KotakLibur kalimat={k} />
                        </div>
                      ) : null;
                    })()}
                    {sudahLewat.length > 0 && <p className="mt-2 text-meta text-jendela-merah">{sudahLewat[0].sebab}</p>}
                    <p className="mt-2 text-meta text-jendela-abu">{KALIMAT_JAM_LAMPAU}</p>
                  </>
                ) : (
                  <>
                    {/* SATU nilai menit: lama tiap interview sekaligus jeda isi otomatis. */}
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="block w-[140px]">
                        <span className={LABEL}>Lama tiap interview</span>
                        <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${KELAS_ISIAN_JENDELA} w-full`}>
                          {PILIHAN_MENIT.map((m) => (
                            <option key={m} value={m}>
                              {m} menit
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="w-[160px]">
                        <span className={LABEL}>Isi otomatis mulai</span>
                        <IsianTanggal
                          aria-label="Tanggal mulai isi otomatis"
                          value={oto.tanggal}
                          onChange={(v) => setOto({ ...oto, tanggal: v })}
                          className={`${KELAS_ISIAN_JENDELA} w-full`}
                        />
                      </div>
                      <div className="w-[150px]">
                        <span className={LABEL}>Jam pertama</span>
                        <KotakJam label="Jam pertama isi otomatis" nilai={oto.jam} onUbah={(j) => setOto({ ...oto, jam: j })} />
                      </div>
                      <button type="button" onClick={() => terapkanOtomatis()} className={tombolJendelaKecil('sekunder')}>
                        Isi berurutan tiap {menit} menit
                      </button>
                    </div>
                    <div className="mb-4">
                      {/* Chip massal mengisi "isi otomatis" lalu langsung menerapkannya:
                          satu jam untuk semua baris berarti undangan yang bertabrakan. */}
                      <ChipCepat
                        label="Cepat:"
                        pilihan={chip.map((c) => ({
                          kunci: `${c.tanggal}T${c.jam}`,
                          teks: c.teks,
                          aktif: oto.tanggal === c.tanggal && oto.jam === c.jam,
                        }))}
                        onPilih={(k) => {
                          const baru = { tanggal: k.slice(0, 10), jam: k.slice(11, 16) };
                          setOto(baru);
                          terapkanOtomatis(baru);
                        }}
                      />
                    </div>
                    {otoGalat && <p className="mt-1.5 text-meta text-jendela-merah">{otoGalat}</p>}
                    <p className="mt-1.5 text-meta text-jendela-abu">{KALIMAT_JAM_LAMPAU}</p>
                    <table className="mt-3 w-full border-collapse text-isi">
                      <tbody>
                        {jalan.map((b) => {
                          const r = jadwal[b.sasaran.id] ?? { tanggal: '', jam: '' };
                          const w = waktuDari(r);
                          const salahJam = jamSalah.find((x) => x.id === b.sasaran.id);
                          // Peringatan data di BARIS kandidatnya, bukan pita di atas jendela.
                          const catatanBaris = [
                            salahJam ? { teks: salahJam.sebab, nada: 'text-jendela-merah' } : null,
                            kandidatEmail && !b.tujuan ? { teks: 'Tanpa alamat email', nada: 'text-jendela-merah' } : null,
                            lewatWa && (!b.telepon || !bacaNomor(b.telepon).ok)
                              ? { teks: 'Nomor WhatsApp belum terbaca — betulkan lewat Detail kandidat', nada: 'text-jendela-amber-teks' }
                              : null,
                          ].filter((x): x is { teks: string; nada: string } => x !== null);
                          return (
                            <tr key={b.sasaran.id} className="border-b border-jendela-garis-bagian align-top last:border-b-0">
                              <td className="py-2 pr-3 pt-[18px] font-medium text-jendela-teks">{b.nama}</td>
                              <td className="w-[180px] py-2 pr-3" onBlur={() => sentuh(`${b.sasaran.id}:tanggal`)}>
                                <IsianTanggal
                                  aria-label={`Tanggal interview ${b.nama}`}
                                  value={r.tanggal}
                                  onChange={(v) => ubahBaris(b.sasaran.id, { tanggal: v })}
                                  className={`${KELAS_ISIAN_JENDELA} w-full ${
                                    disentuh.has(`${b.sasaran.id}:tanggal`) && !r.tanggal ? KELAS_ISIAN_KURANG : ''
                                  } ${peringatanJadwalLibur(r.tanggal, daftarLibur ?? []) ? KELAS_ISIAN_LIBUR : ''}`}
                                />
                              </td>
                              <td className="w-[150px] py-2">
                                <KotakJam
                                  label={`Jam mulai ${b.nama}`}
                                  nilai={r.jam}
                                  onUbah={(j) => ubahBaris(b.sasaran.id, { jam: j })}
                                  onTinggal={() => sentuh(`${b.sasaran.id}:jam`)}
                                  kurang={disentuh.has(`${b.sasaran.id}:jam`) && !r.jam}
                                />
                              </td>
                              <td className="py-2 pl-3 pt-[18px] text-meta">
                                {catatanBaris.map((c) => (
                                  <span key={c.teks} className={`block ${c.nada}`}>
                                    {c.teks}
                                  </span>
                                ))}
                              </td>
                            </tr>
                          );
                        })}
                        {/* Yang dilewati tetap di daftarnya sendiri, abu, beserta sebabnya. */}
                        {lewat.map((l) => (
                          <tr key={`lewat-${l.nama}`} className="border-b border-jendela-garis-bagian last:border-b-0">
                            <td className="py-2 pr-3 text-jendela-abu">{l.nama}</td>
                            <td colSpan={3} className="py-2 text-meta text-jendela-abu">
                              Dilewati — {l.sebab}.
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {/* Banyak kandidat: satu kotak kuning per tanggal libur yang dipakai, di bawah tabel (keputusan pemilik 3 Des 2026). */}
                    {[...new Set(jalan.map((b) => jadwal[b.sasaran.id]?.tanggal ?? '').filter(Boolean))]
                      .sort()
                      .map((t) => peringatanJadwalLibur(t, daftarLibur ?? []))
                      .filter((k): k is string => k !== null)
                      .map((k) => (
                        <div key={k} className="mt-3">
                          <KotakLibur kalimat={k} />
                        </div>
                      ))}
                  </>
                )}

                <div className="flex flex-wrap items-start gap-3">
                  <SegmenJendela
                    label="Jenis interview"
                    nilai={jenis}
                    onPilih={(j: JenisInterview) => {
                      // Link dan alamat beda arti — isian per kandidat dikosongkan.
                      setJenis(j);
                      setJadwal((lama) => Object.fromEntries(Object.entries(lama).map(([k, v]) => [k, { ...v, tempat: '' }])));
                    }}
                    pilihan={[
                      { kunci: 'OFFLINE', teks: 'Tatap muka' },
                      { kunci: 'ONLINE', teks: 'Online' },
                    ]}
                  />
                  <input
                    value={tempat}
                    onChange={(e) => setTempat(e.target.value)}
                    maxLength={500}
                    aria-label={kataTempat}
                    placeholder={
                      jenis === 'ONLINE'
                        ? 'Tempel link meeting, mis. https://meet.google.com/…'
                        : 'Alamat atau ruangan, mis. Kantor Infarm Bogor, Ruang Rapat 2'
                    }
                    className={`${KELAS_ISIAN_JENDELA} min-w-0 flex-1`}
                  />
                </div>
                {tempat.trim() !== '' && !cekTempat.ok && <p className="mt-1.5 text-meta text-jendela-merah">{cekTempat.sebab}</p>}
                {jenis === 'ONLINE' && <Info>Buat link meeting-nya sendiri, lalu tempel di sini.</Info>}
                {jalan.length > 1 && (
                  <Lipat
                    ringkas={`+ ${kataTempat} berbeda untuk kandidat tertentu`}
                    terbuka={jalan.some((b) => (jadwal[b.sasaran.id]?.tempat ?? '').trim() !== '')}
                  >
                    {jalan.map((b) => {
                      const r = jadwal[b.sasaran.id] ?? { tanggal: '', jam: '' };
                      const ctK = cekTempatKandidat(b.sasaran.id);
                      const sendiri = (r.tempat ?? '').trim() !== '';
                      return (
                        <Fragment key={b.sasaran.id}>
                          <label className="mt-2 grid items-center gap-2 sm:grid-cols-[200px_1fr]">
                            <span className="text-isi text-jendela-teks">{b.nama}</span>
                            <input
                              value={r.tempat ?? ''}
                              onChange={(e) => ubahBaris(b.sasaran.id, { tempat: e.target.value })}
                              maxLength={500}
                              aria-label={`${kataTempat} ${b.nama}`}
                              placeholder={tempat.trim() ? `Sama: ${tempat.trim()}` : kataTempat}
                              className={`${KELAS_ISIAN_JENDELA} w-full`}
                            />
                          </label>
                          {!ctK.ok && (sendiri || tempat.trim() !== '') && <p className="text-meta text-jendela-merah">{ctK.sebab}</p>}
                        </Fragment>
                      );
                    })}
                  </Lipat>
                )}
                <Lipat ringkas="+ Catatan untuk kandidat" terbuka={catatan !== ''}>
                  <input
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    maxLength={2000}
                    aria-label="Catatan untuk kandidat"
                    placeholder="mis. Mohon hadir 10 menit lebih awal dan membawa KTP."
                    className={`${KELAS_ISIAN_JENDELA} w-full`}
                  />
                </Lipat>
              </Bagian>
            </div>

            {/* ── 2. PENILAI ── */}
            <div className="border-b border-jendela-garis-bagian px-7 py-5">
              <Bagian nomor={2} judul="Penilai" inti={users.length > 0 ? 'Yang dicentang ikut menilai dan menerima undangan.' : undefined}>
                {users.length === 0 ? (
                  // Tab baru ke Rincian lowongan (id dari route jadwal sejak putaran 4).
                  <KotakKosong
                    judul="Lowongan ini belum punya penilai"
                    ket="Interview tetap bisa dijadwalkan. Penilai menerima Lembar Kandidat lewat email dan kalender."
                    tautan={`/hrd/pengaturan-lowongan${(jalan[0] ?? bahan?.[0])?.positionId ? `/${(jalan[0] ?? bahan?.[0])!.positionId}` : ''}`}
                    teksTautan="Tambah penilai"
                  />
                ) : (
                  <>
                    <ul className="divide-y divide-jendela-garis-bagian rounded-[10px] border border-jendela-garis-kartu">
                      {users.map((u) => {
                        const dipilih = pilihUser.includes(u.id);
                        return (
                          <li key={u.id}>
                            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-isi hover:bg-jendela-latar">
                              <input
                                type="checkbox"
                                checked={dipilih}
                                onChange={(e) =>
                                  setUserIds(e.target.checked ? [...pilihUser, u.id] : pilihUser.filter((x) => x !== u.id))
                                }
                                className={KELAS_CENTANG_JENDELA}
                              />
                              <span className="min-w-0 flex-auto">
                                <span className="font-medium text-jendela-teks">{u.nama}</span>
                                {u.peran && <span className="text-jendela-abu"> · {u.peran}</span>}
                              </span>
                              <span className="hidden min-w-0 break-all text-meta text-jendela-abu sm:inline">{u.email}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    {/* Keputusan 5 November 2026: isian pewawancara & email tamu lain dihapus —
                        orang lain yang ikut didaftarkan sebagai user peminta lowongan. */}
                    <Info>Penilai lain ditambahkan sebagai user di Pengaturan lowongan.</Info>
                  </>
                )}
              </Bagian>
            </div>

            {/* ── 3. KABARI KANDIDAT ── */}
            <div className="px-7 py-5">
              <Bagian nomor={3} judul="Kabari kandidat">
                <div className={KELAS_KISI_KARTU} role="radiogroup" aria-label="Kabari kandidat">
                  <KartuPilih
                    aktif={saluran === 'EMAIL'}
                    mati={!templateEmailSiap}
                    onPilih={() => setSaluran('EMAIL')}
                    judul="Email"
                    ket={templateEmailSiap ? 'Dikirim aplikasi, tercatat' : 'Template email belum dibuat'}
                  />
                  <KartuPilih
                    aktif={saluran === 'WHATSAPP'}
                    onPilih={() => setSaluran('WHATSAPP')}
                    judul="WhatsApp"
                    ket="Anda kirim dari antrean"
                  />
                  <KartuPilih
                    aktif={saluran === 'LUAR'}
                    onPilih={() => setSaluran('LUAR')}
                    judul="Sudah dikabari di luar aplikasi"
                    ket="Lewat telepon atau langsung"
                  />
                </div>
                {/* "Belum dikabari" bukan cara mengabari — pilihan kecil di bawah
                    kartu, bukan kartu keempat yang setara (mockup M-J08). */}
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-isi text-jendela-abu">
                  <input
                    type="radio"
                    name="kabari-kandidat-simpan"
                    checked={saluran === 'SIMPAN'}
                    onChange={() => setSaluran('SIMPAN')}
                    className="peer sr-only"
                  />
                  {/* Bulatan mockup 14px — input aslinya tetap ada untuk papan ketik & pembaca layar. */}
                  <BulatanPilih aktif={saluran === 'SIMPAN'} className="!h-3.5 !w-3.5 peer-focus-visible:ring-2 peer-focus-visible:ring-jendela-hijau-muda" />
                  Belum dikabari — simpan jadwal saja
                </label>
                {!templateEmailSiap && (
                  <Info>
                    Untuk memakai Email,{' '}
                    <Link href="/hrd/template-pesan?tab=interview" className={KELAS_TAUTAN_JENDELA}>
                      buat template email interview
                    </Link>{' '}
                    lebih dulu.
                  </Info>
                )}
                {saluran === 'LUAR' && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className={LABEL}>Catatan (boleh kosong)</span>
                      <input
                        value={keteranganLuar}
                        onChange={(e) => setKeteranganLuar(e.target.value)}
                        maxLength={200}
                        placeholder="mis. ditelepon 20/11 pukul 10.15"
                        className={`${KELAS_ISIAN_JENDELA} w-full`}
                      />
                    </label>
                    <div>
                      <span className={LABEL}>Link formulir data diri dikirim lewat</span>
                      {/* Review lanjutan 2 Desember 2026 (#3): jam lampau = hanya WhatsApp,
                          jadi pilihan Email yang mati tidak digambar sama sekali. */}
                      {adaLampau ? (
                        <p className="mt-1.5 text-meta text-jendela-abu">
                          Antrean WhatsApp. Interview sudah terjadi: aplikasi tidak mengirim email ke kandidat.
                        </p>
                      ) : (
                        <SegmenJendela
                          label="Kirim link formulir lewat"
                          nilai={formLewatBerlaku}
                          onPilih={setFormLewat}
                          pilihan={[
                            { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                            { kunci: 'EMAIL', teks: 'Email', mati: !templateEmailSiap },
                          ]}
                        />
                      )}
                    </div>
                  </div>
                )}
                {/* Satu kandidat: barisnya adalah jendela ini, jadi peringatan datanya di sini. */}
                {satu && tanpaEmail.length > 0 && <p className="mt-2 text-meta text-jendela-merah">Kandidat ini tidak punya alamat email.</p>}
                {satu && nomorSalah.length > 0 && (
                  <p className="mt-2 text-meta text-jendela-amber-teks">
                    Nomor WhatsApp kandidat belum terbaca. Jadwalnya tetap tersimpan; betulkan nomornya lewat Detail kandidat
                    untuk membuka pesannya.
                  </p>
                )}
              </Bagian>
            </div>

            {/* ── YANG AKAN TERJADI ── */}
            <div className="px-7 pb-5">
              <YangAkanTerjadi>
                {saluran === 'SIMPAN' ? (
                  <>
                    <li>Jadwal {n > 1 ? `${n} kandidat ` : ''}disimpan.</li>
                    <li>Tidak ada surat atau pesan yang dikirim — termasuk ke penilai dan HRD.</li>
                  </>
                ) : (
                  <>
                    {kandidatEmail &&
                      (satu ? (
                        <li className="break-words">
                          {satu.nama} menerima email{' '}
                          {saluran === 'LUAR'
                            ? belumIsiForm.length > 0
                              ? `berisi link formulir data diri (berlaku ${masaFormulir} hari)`
                              : '— tanpa link formulir data diri'
                            : `undangan interview${
                                belumIsiForm.length > 0 ? ` + link formulir data diri (berlaku ${masaFormulir} hari)` : ''
                              }`}{' '}
                          di <span className="break-all text-jendela-abu">{satu.tujuan ?? 'tanpa email'}</span>.
                        </li>
                      ) : (
                        <li>
                          {n} kandidat menerima email {saluran === 'LUAR' ? 'berisi link formulir data diri' : 'undangan interview'}
                          {saluran !== 'LUAR' && belumIsiForm.length > 0 ? ' + link formulir data diri' : ''} (formulir berlaku{' '}
                          {masaFormulir} hari) di alamatnya masing-masing.
                        </li>
                      ))}
                    {lewatWa && (
                      <li>
                        Pesan {saluran === 'LUAR' ? 'berisi link formulir' : 'undangan'} masuk antrean WhatsApp — Anda kirim sendiri,
                        satu per satu
                        {saluran === 'WHATSAPP' && belumIsiForm.length > 0 ? '; link formulir data diri ikut di pesan' : ''}.
                      </li>
                    )}
                    {saluran === 'LUAR' && !kandidatEmail && !lewatWa && <li>Kandidat tidak dikirimi apa pun oleh aplikasi.</li>}
                    {penilai.length > 0 ? (
                      <li className="break-words">
                        {sebutNama(penilai.map((u) => u.nama))} menerima email + undangan kalender
                        {n > 1 ? ` untuk tiap kandidat (${n} undangan per orang)` : ''}
                        {/* #3: server tidak membedakan jam lampau — surat & kalender tetap berangkat. */}
                        {adaLampau ? ' untuk jam yang sudah lewat, berisi Lembar Kandidat untuk mengisi penilaian.' : ', berisi Lembar Kandidat.'}
                      </li>
                    ) : (
                      <li>Belum ada penilai, jadi tidak ada undangan kalender untuk penilai.</li>
                    )}
                    {/* `penerimaInternalInterview()` selalu menyertakan alamat pengirim
                        aplikasi — kotak surat HRD — sebagai penerima surat internal
                        beserta undangan kalendernya. Disebut supaya tidak ada yang
                        mengira jadwalnya hanya tercatat di aplikasi. */}
                    <li>
                      Salinan untuk HRD dikirim ke alamat pengirim aplikasi (pemberitahuan + undangan kalender
                      {n > 1 ? ' untuk tiap kandidat' : ''}).
                    </li>
                    {sudahIsi.length > 0 && (
                      <li>
                        Formulir data diri sudah diisi oleh {sebutNama(sudahIsi.map((b) => b.nama))} — link yang sama tetap
                        ikut; kalau dibuka, kandidat melihat &ldquo;Jawaban sudah terkirim&rdquo;.
                      </li>
                    )}
                  </>
                )}
              </YangAkanTerjadi>
            </div>
          </>
        )}
      </div>

      <Kaki>
        {galat && <p className="mr-auto max-w-[60%] text-meta text-jendela-merah">{galat}</p>}
        {kemajuan && (
          <span className="mr-auto text-isi text-jendela-abu" role="status">
            Menyimpan… {kemajuan.selesai}/{kemajuan.total}
          </span>
        )}
        {!galat && <SebabMati>{sebabMati}</SebabMati>}
        {tanya ? (
          (() => {
            // Ringkasan penerima (mockup RingkasanPenerima, 3 Desember 2026). Jatah kurang: kalimat lama.
            const r = kalimatKirimSekarang({
              kandidat: jalan.map((b) => b.nama),
              saluran: saluran === 'SIMPAN' ? 'LUAR' : saluran,
              formLewat: formLewatBerlaku,
              penilai: penilai.map((u) => u.nama),
              jumlahSurat,
              sisa: tanya.sisa,
            });
            return (
              <>
                {r.boleh ? (
                  <span className="mr-auto text-isi text-jendela-teks" role="status">
                    <strong className="font-semibold">{r.tebal}</strong> {r.baris1}
                    <br />
                    <span className="text-jendela-abu">{r.baris2}</span>
                  </span>
                ) : (
                  <span className="mr-auto text-isi text-jendela-merah" role="status">
                    {r.teks}
                  </span>
                )}
                <button type="button" onClick={() => setTanya(null)} className={tombolJendela('sekunder')}>
                  Kembali
                </button>
                <button type="button" disabled={!r.boleh} onClick={() => void simpan(false)} className={tombolJendela('utama')}>
                  Ya, kirim
                </button>
              </>
            );
          })()
        ) : (
          <>
            <button type="button" onClick={tutup} disabled={kemajuan !== null} className={tombolJendela('sekunder')}>
              Batal
            </button>
            <button type="button" onClick={() => void mintaKirim()} disabled={!bisaKirim} className={tombolJendela('utama')}>
              {labelUtama}
            </button>
          </>
        )}
      </Kaki>
    </Modal>
  );
}
