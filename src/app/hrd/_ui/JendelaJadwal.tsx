'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { bacaNomor } from '@/lib/whatsapp';
import {
  MASA_FORMULIR_HARI,
  PILIHAN_MENIT,
  periksaTempat,
  ringkasJatah,
  susunJamBerurutan,
  type JenisInterview,
} from '@/lib/jadwal-massal';
import type { JadwalSesi } from './jadwal-sesi';
import { SEBAB_JATAH, tulisGagalKirim } from '@/lib/template-kiriman';
import Modal from './Modal';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { SaklarSegmen } from './SaklarSegmen';
import { Bagian, Info, KartuPilih, Kaki, Kepala, Lipat, SebabMati, YangAkanTerjadi } from './PolaJendela';
import { useTahanKeluar } from './useTahanKeluar';

/**
 * JENDELA JADWAL INTERVIEW satuan & massal (9j butir 4, Tahap 5; mockup papan 2,
 * 900px). Satu komponen untuk 1 dan N kandidat: bagian atas berlaku untuk
 * semua (Online/Offline + link/lokasi, lama, catatan), jam diatur per kandidat
 * (dengan "isi otomatis" berurutan), penilai yang diundang, lalu saluran ke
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
 * POLA TAMPILAN 20 November 2026 (contoh `618403f`, disetujui pemilik): bagian
 * bernomor Kapan · Tempat · Penilai · Kabari kandidat, lalu "Yang akan
 * terjadi". Empat ubahan di atas contoh:
 *  - judul tanpa angka; jumlah/nama + lowongan di baris kecil;
 *  - SATU nilai menit untuk "lama tiap interview" DAN jeda isi otomatis — dua
 *    angka terpisah dulu bisa berselisih (60 menit interview, jeda 30), dan
 *    jadwalnya tumpang tindih tanpa satu pun peringatan;
 *  - "Yang akan terjadi" menyebut salinan untuk kotak surat HRD;
 *  - sebab tombol mati disebut jingga di kaki.
 * "Belum dikabari" (`kabar: 'SIMPAN'`, sudah diterima server) jadi kartu keempat,
 * menggantikan tombol kedua "Simpan jadwalnya saja" — dua tombol simpan
 * berdampingan membuat orang menebak mana yang mengirim.
 */

export type SasaranJadwal = { id: string; dari: 'sesi' | 'lamaran'; nama: string };

type Saluran = 'EMAIL' | 'WHATSAPP' | 'LUAR' | 'SIMPAN';

const LABEL = 'block text-isi font-medium text-tinta';
const ISIAN =
  'h-10 rounded-lg border border-zinc-300 bg-white px-3 text-dasar text-tinta outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 disabled:bg-zinc-50';

/** `tempat` = link/lokasi khusus kandidat ini; kosong = ikut isian "Berlaku untuk semua". */
type Baris = { tanggal: string; jam: string; tempat?: string };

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
  const [userIds, setUserIds] = useState<string[] | null>(null);
  const [saluran, setSaluran] = useState<Saluran>('EMAIL');
  const [keteranganLuar, setKeteranganLuar] = useState('');
  const [formLewat, setFormLewat] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  const [tanya, setTanya] = useState<{ sisa: number } | null>(null);
  const [kemajuan, setKemajuan] = useState<{ selesai: number; total: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const jalanRef = useRef(false);
  useTahanKeluar(kemajuan !== null, 'Jadwal sedang disimpan. Jangan tinggalkan halaman ini sampai selesai.');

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
  const sudahLewat = jalan.filter((b) => {
    const w = waktuDari(jadwal[b.sasaran.id]);
    return w !== '' && new Date(`${w}:00+07:00`).getTime() <= sekarang;
  });
  const kandidatEmail = saluran === 'EMAIL' || (saluran === 'LUAR' && formLewat === 'EMAIL');
  const lewatWa = saluran === 'WHATSAPP' || (saluran === 'LUAR' && formLewat === 'WHATSAPP');
  const templateEmailSiap = jalan.every((b) => b.templateEmailSiap);
  const tanpaEmail = kandidatEmail ? jalan.filter((b) => !b.tujuan) : [];
  const nomorSalah = lewatWa ? jalan.filter((b) => !b.telepon || !bacaNomor(b.telepon).ok) : [];

  const dasarSah =
    jalan.length > 0 && tempatSalah.length === 0 && belumLengkap.length === 0 && sudahLewat.length === 0 && !kemajuan;
  // Keterangan "di luar aplikasi" boleh kosong (B2, 20 November 2026).
  // "Belum dikabari" tidak mengirim apa pun, jadi syarat email tidak berlaku.
  const bisaKirim =
    dasarSah && (saluran === 'SIMPAN' || !(kandidatEmail && (!templateEmailSiap || tanpaEmail.length > 0)));

  // Tombol utama menyebut yang BENAR-BENAR terjadi (B2): "kirim undangan ke
  // kandidat" hanya kalau aplikasi memang mengirim email undangan ke kandidat.
  const n = jalan.length;
  const ekorPenilai = penilai.length > 0 ? ' & kirim ke penilai' : '';
  const labelUtama =
    saluran === 'SIMPAN'
      ? `Simpan jadwal (${n})`
      : saluran === 'EMAIL'
        ? `Simpan & kirim undangan ke ${n} kandidat`
        : saluran === 'WHATSAPP'
          ? `Simpan${ekorPenilai} & buka antrean WhatsApp (${n})`
          : formLewat === 'EMAIL'
            ? `Simpan jadwal${ekorPenilai} & email link formulir (${n})`
            : `Simpan jadwal${ekorPenilai} & buka antrean WhatsApp formulir (${n})`;

  // Surat yang berangkat: email kandidat (kalau lewat email) + satu undangan per penilai per kandidat.
  // (Salinan ke kotak surat HRD tidak dihitung di sini — hitungan ini dipakai
  // memeriksa jatah dan tidak diubah oleh penyelarasan tampilan.)
  const jumlahSurat = saluran === 'SIMPAN' ? 0 : jalan.length * ((kandidatEmail ? 1 : 0) + penilai.length);

  function terapkanOtomatis() {
    const r = susunJamBerurutan({ tanggal: oto.tanggal, jam: oto.jam, tiapMenit: menit, jumlah: jalan.length });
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
        ...(saluran === 'LUAR' && !simpanSaja ? { keteranganLuar: keteranganLuar.trim(), formLewat } : {}),
        sertakanForm: true,
        formValidForDays: MASA_FORMULIR_HARI,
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
        if (json.email && json.email.terkirim === false) belum.push(tulisGagalKirim(b.nama, 'undangan tidak terkirim', json.email));
        else if (json.emailInternal?.sebab === SEBAB_JATAH) belum.push(tulisGagalKirim(b.nama, '', json.emailInternal));
      }
      n += 1;
      setKemajuan({ selesai: n, total: jalan.length });
    }
    jalanRef.current = false;
    setKemajuan(null);
    const teks =
      `${berhasil.length} jadwal tersimpan` +
      (simpanSaja ? '. Belum ada yang dikirim.' : lewatWa ? '. Pesannya masuk antrean WhatsApp.' : ' dan undangannya dikirim.') +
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
  const satu = jalan.length === 1 ? jalan[0] : null;
  const sudahIsiForm = (b: (typeof jalan)[number]) => b.formSebelumnya !== null && b.formSebelumnya.status !== 'MENUNGGU';
  const belumIsiForm = jalan.filter((b) => b.bisaKirimForm && !sudahIsiForm(b));

  // Sebab tombol utama mati (pola 6) — urutannya sama dengan syarat `bisaKirim`.
  const sebabMati =
    !bahan || jalan.length === 0 || kemajuan || tanya || bisaKirim
      ? null
      : belumLengkap.length > 0
        ? satu
          ? 'Isi tanggal dan jam dulu.'
          : `Isi tanggal dan jam untuk ${belumLengkap.length} kandidat lagi.`
        : sudahLewat.length > 0
          ? `Jam ${sudahLewat.map((b) => b.nama).join(', ')} sudah lewat.`
          : tempatSalah.length > 0
            ? `Isi ${kataTempat.toLowerCase()} dulu.`
            : kandidatEmail && !templateEmailSiap
              ? 'Template email interview belum dibuat.'
              : tanpaEmail.length > 0
                ? `Tanpa alamat email: ${tanpaEmail.map((b) => b.nama).join(', ')}.`
                : null;

  // ── Ringkasan penerima surat (bagian "Yang akan terjadi") ──
  const penerima: { siapa: string; alamat: string; isi: string }[] = [];
  if (saluran !== 'SIMPAN') {
    if (kandidatEmail) {
      for (const b of jalan) {
        const kirimForm = b.bisaKirimForm && !sudahIsiForm(b);
        penerima.push({
          siapa: `${b.nama} (kandidat)`,
          alamat: b.tujuan ?? 'tanpa email',
          isi:
            saluran === 'LUAR'
              ? kirimForm
                ? `link formulir data diri (${MASA_FORMULIR_HARI} hari)`
                : 'formulir sudah diisi, tidak dikirim lagi'
              : `undangan interview${kirimForm ? ` + link formulir data diri (${MASA_FORMULIR_HARI} hari)` : ''}`,
        });
      }
    }
    for (const u of penilai) {
      penerima.push({
        siapa: `${u.nama} (penilai)`,
        alamat: u.email,
        isi: `${jalan.length > 1 ? `${jalan.length} undangan` : 'undangan'} + kalender + Lembar Kandidat`,
      });
    }
  }

  return (
    <Modal tutup={tutup} lebar="kerja" label={judul} tinggiTetap tahan={kemajuan !== null}>
      <Kepala judul={judul} sub={sub} tutup={tutup} />
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-7 py-6">
        {galatMuat && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{galatMuat}</p>}
        {!bahan && !galatMuat && <p className="text-isi text-tinta-redup">Membaca data kandidat…</p>}
        {bahan && lewat.length > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-meta text-amber-900">
            <strong>Dilewati {lewat.length}:</strong> {lewat.map((l) => `${l.nama} (${l.sebab})`).join(' · ')}
          </p>
        )}

        {bahan && jalan.length > 0 && (
          <>
            {/* ── 1. KAPAN ── */}
            <Bagian nomor={1} judul="Kapan" inti={satu ? 'Tanggal dan jam mulai interview (WIB).' : 'Jam mulai tiap kandidat (WIB).'}>
              {satu ? (
                <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
                  <label className="block">
                    <span className={LABEL}>Tanggal</span>
                    <IsianTanggal
                      aria-label={`Tanggal interview ${satu.nama}`}
                      value={jadwal[satu.sasaran.id]?.tanggal ?? ''}
                      onChange={(v) =>
                        setJadwal((j) => ({ ...j, [satu.sasaran.id]: { ...(j[satu.sasaran.id] ?? { tanggal: '', jam: '' }), tanggal: v } }))
                      }
                      className={`${ISIAN} mt-1.5 w-full`}
                    />
                  </label>
                  <div>
                    <span className={LABEL}>Jam mulai</span>
                    <div className="mt-1.5">
                      <PilihJam
                        nilai={jadwal[satu.sasaran.id]?.jam ?? ''}
                        onUbah={(jam) =>
                          setJadwal((j) => ({ ...j, [satu.sasaran.id]: { ...(j[satu.sasaran.id] ?? { tanggal: '', jam: '' }), jam } }))
                        }
                      />
                    </div>
                  </div>
                  <label className="block">
                    <span className={LABEL}>Lama</span>
                    <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${ISIAN} mt-1.5 w-full`}>
                      {PILIHAN_MENIT.map((m) => (
                        <option key={m} value={m}>
                          {m} menit
                        </option>
                      ))}
                    </select>
                  </label>
                  {sudahLewat.length > 0 && <p className="text-meta text-rose-600 sm:col-span-3">Jam itu sudah lewat.</p>}
                </div>
              ) : (
                <>
                  {/* SATU nilai menit: lama tiap interview sekaligus jeda isi otomatis. */}
                  <label className="flex flex-wrap items-center gap-2 text-isi text-tinta">
                    <span className="font-medium">Lama tiap interview</span>
                    <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${ISIAN} w-[120px]`}>
                      {PILIHAN_MENIT.map((m) => (
                        <option key={m} value={m}>
                          {m} menit
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2.5 text-isi text-tinta">
                    <span className="font-medium">Isi otomatis:</span>
                    <IsianTanggal
                      aria-label="Tanggal mulai"
                      value={oto.tanggal}
                      onChange={(v) => setOto({ ...oto, tanggal: v })}
                      className={`${ISIAN} w-[140px]`}
                    />
                    <span>mulai</span>
                    <PilihJam nilai={oto.jam} onUbah={(j) => setOto({ ...oto, jam: j })} />
                    <span>berurutan tiap {menit} menit</span>
                    <button type="button" onClick={terapkanOtomatis} className={kelasTombol('sekunder', 'kecil')}>
                      Terapkan
                    </button>
                    {otoGalat && <span className="basis-full text-meta text-rose-600">{otoGalat}</span>}
                  </div>
                  <table className="mt-3 w-full border-collapse text-dasar">
                    <tbody>
                      {jalan.map((b) => {
                        const r = jadwal[b.sasaran.id] ?? { tanggal: '', jam: '' };
                        const ubah = (x: Partial<Baris>) => setJadwal((j) => ({ ...j, [b.sasaran.id]: { ...r, ...x } }));
                        const w = waktuDari(r);
                        const lewatJam = w !== '' && new Date(`${w}:00+07:00`).getTime() <= sekarang;
                        return (
                          <tr key={b.sasaran.id} className="border-b border-zinc-100 last:border-b-0">
                            <td className="py-2 pr-3 font-medium text-tinta">{b.nama}</td>
                            <td className="py-2 pr-3">
                              <IsianTanggal
                                aria-label={`Tanggal interview ${b.nama}`}
                                value={r.tanggal}
                                onChange={(v) => ubah({ tanggal: v })}
                                className={`${ISIAN} w-full`}
                              />
                            </td>
                            <td className="py-2">
                              <PilihJam nilai={r.jam} onUbah={(j) => ubah({ jam: j })} />
                              {lewatJam && <span className="mt-1 block text-meta text-rose-600">Sudah lewat</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </Bagian>

            {/* ── 2. TEMPAT ── */}
            <Bagian nomor={2} judul="Tempat" inti="Datang ke kantor (offline) atau lewat video call (online).">
              <div className="flex flex-wrap items-start gap-3">
                <SaklarSegmen
                  label="Jenis interview"
                  nilai={jenis}
                  onPilih={(j: JenisInterview) => {
                    // Link dan alamat beda arti — isian per kandidat dikosongkan.
                    setJenis(j);
                    setJadwal((lama) => Object.fromEntries(Object.entries(lama).map(([k, v]) => [k, { ...v, tempat: '' }])));
                  }}
                  pilihan={[
                    { kunci: 'OFFLINE', teks: 'Offline' },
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
                  className={`${ISIAN} min-w-0 flex-1`}
                />
              </div>
              {tempat.trim() !== '' && !cekTempat.ok && <p className="mt-1.5 text-meta text-rose-600">{cekTempat.sebab}</p>}
              {jenis === 'ONLINE' && <Info>Buat link meeting-nya sendiri, lalu tempel di sini.</Info>}
              {jalan.length > 1 && (
                <Lipat
                  ringkas={`${kataTempat} berbeda untuk kandidat tertentu`}
                  terbuka={jalan.some((b) => (jadwal[b.sasaran.id]?.tempat ?? '').trim() !== '')}
                >
                  {jalan.map((b) => {
                    const r = jadwal[b.sasaran.id] ?? { tanggal: '', jam: '' };
                    const ctK = cekTempatKandidat(b.sasaran.id);
                    const sendiri = (r.tempat ?? '').trim() !== '';
                    return (
                      <Fragment key={b.sasaran.id}>
                        <label className="mt-2 grid items-center gap-2 sm:grid-cols-[200px_1fr]">
                          <span className="text-isi text-tinta">{b.nama}</span>
                          <input
                            value={r.tempat ?? ''}
                            onChange={(e) => setJadwal((j) => ({ ...j, [b.sasaran.id]: { ...r, tempat: e.target.value } }))}
                            maxLength={500}
                            aria-label={`${kataTempat} ${b.nama}`}
                            placeholder={tempat.trim() ? `Sama: ${tempat.trim()}` : kataTempat}
                            className={`${ISIAN} w-full`}
                          />
                        </label>
                        {!ctK.ok && (sendiri || tempat.trim() !== '') && <p className="text-meta text-rose-600">{ctK.sebab}</p>}
                      </Fragment>
                    );
                  })}
                </Lipat>
              )}
              <Lipat ringkas="Tambah catatan untuk kandidat (opsional)" terbuka={catatan !== ''}>
                <input
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={2000}
                  aria-label="Catatan untuk kandidat"
                  placeholder="mis. Mohon hadir 10 menit lebih awal dan membawa KTP."
                  className={`${ISIAN} mt-2 w-full`}
                />
              </Lipat>
            </Bagian>

            {/* ── 3. PENILAI ── */}
            <Bagian nomor={3} judul="Penilai" inti="Yang dicentang ikut menilai dan menerima undangan.">
              {users.length === 0 ? (
                <p className="text-isi text-tinta-redup">Lowongan ini belum punya user. Tambahkan di Pengaturan lowongan → Rincian.</p>
              ) : (
                <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                  {users.map((u) => {
                    const dipilih = pilihUser.includes(u.id);
                    return (
                      <li key={u.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-dasar hover:bg-zinc-50">
                          <input
                            type="checkbox"
                            checked={dipilih}
                            onChange={(e) =>
                              setUserIds(e.target.checked ? [...pilihUser, u.id] : pilihUser.filter((x) => x !== u.id))
                            }
                            className="h-4 w-4 accent-brand-600"
                          />
                          <span className="min-w-0 flex-auto">
                            <span className="font-medium text-tinta">{u.nama}</span>
                            {u.peran && <span className="text-tinta-redup"> · {u.peran}</span>}
                          </span>
                          <span className="hidden min-w-0 break-all text-meta text-tinta-redup sm:inline">{u.email}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              {/* Keputusan 5 November 2026: isian pewawancara & email tamu lain dihapus —
                  orang lain yang ikut didaftarkan sebagai user peminta lowongan. */}
              <Info>
                Tercentang lebih dulu: user yang ditandai “ikut interview”. Penilai menerima email + undangan kalender
                per kandidat, berisi Lembar Kandidat. Penilai lain ditambahkan sebagai user di Pengaturan lowongan.
              </Info>
            </Bagian>

            {/* ── 4. KABARI KANDIDAT ── */}
            <Bagian nomor={4} judul="Kabari kandidat" inti="Pilih cara kandidat tahu jadwalnya.">
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Kabari kandidat">
                <KartuPilih
                  aktif={saluran === 'EMAIL'}
                  mati={!templateEmailSiap}
                  onPilih={() => setSaluran('EMAIL')}
                  judul="Email"
                  ket={templateEmailSiap ? 'Undangan dikirim aplikasi dan tercatat.' : 'Template email interview belum dibuat.'}
                />
                <KartuPilih
                  aktif={saluran === 'WHATSAPP'}
                  onPilih={() => setSaluran('WHATSAPP')}
                  judul="WhatsApp"
                  ket="Anda mengirim pesannya sendiri dari antrean."
                />
                <KartuPilih
                  aktif={saluran === 'LUAR'}
                  onPilih={() => setSaluran('LUAR')}
                  judul="Sudah dikabari di luar aplikasi"
                  ket="Misalnya lewat telepon. Link formulir tetap dikirim."
                />
                <KartuPilih
                  aktif={saluran === 'SIMPAN'}
                  onPilih={() => setSaluran('SIMPAN')}
                  judul="Belum dikabari"
                  ket="Jadwal disimpan saja, tanpa surat apa pun."
                />
              </div>
              {!templateEmailSiap && (
                <Info>
                  Untuk memakai Email,{' '}
                  <Link href="/hrd/template-pesan?tab=interview" className="font-medium text-brand-700 underline">
                    buat template email interview
                  </Link>{' '}
                  lebih dulu.
                </Info>
              )}
              {saluran === 'LUAR' && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={LABEL}>
                      Bagaimana kandidat dikabari? <span className="font-normal text-tinta-redup">(boleh kosong)</span>
                    </span>
                    <input
                      value={keteranganLuar}
                      onChange={(e) => setKeteranganLuar(e.target.value)}
                      maxLength={200}
                      placeholder="mis. ditelepon 5/11 pukul 10.15"
                      className={`${ISIAN} mt-1.5 w-full`}
                    />
                  </label>
                  <div>
                    <span className={LABEL}>Link formulir data diri dikirim lewat</span>
                    <div className="mt-1.5">
                      <SaklarSegmen
                        label="Kirim link formulir lewat"
                        nilai={formLewat}
                        onPilih={setFormLewat}
                        pilihan={[
                          { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                          { kunci: 'EMAIL', teks: 'Email', mati: !templateEmailSiap },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              )}
              {tanpaEmail.length > 0 && (
                <p className="mt-2 text-meta text-rose-600">Tanpa alamat email: {tanpaEmail.map((b) => b.nama).join(', ')}.</p>
              )}
              {nomorSalah.length > 0 && (
                <p className="mt-2 text-meta text-amber-800">
                  Nomor WhatsApp belum terbaca: {nomorSalah.map((b) => b.nama).join(', ')}. Jadwalnya tetap tersimpan.
                  Betulkan nomornya lewat Detail kandidat untuk membuka pesannya.
                </p>
              )}
            </Bagian>

            {/* ── YANG AKAN TERJADI ── */}
            <YangAkanTerjadi>
              <li>✓ Jadwal {jalan.length > 1 ? `${jalan.length} kandidat ` : ''}disimpan.</li>
              {saluran === 'SIMPAN' ? (
                <li className="text-tinta-redup">Tidak ada surat atau pesan yang dikirim — termasuk ke penilai dan HRD.</li>
              ) : (
                <>
                  {penerima.length > 0 && (
                    <li>
                      ✉ {jumlahSurat} surat dikirim ke:
                      <ul className="mt-1 space-y-0.5 pl-5">
                        {penerima.map((p) => (
                          <li key={p.siapa + p.alamat} className="break-words">
                            <span className="font-medium">{p.siapa}</span>{' '}
                            <span className="break-all text-tinta-redup">{p.alamat}</span>
                            <span className="text-tinta-redup"> · {p.isi}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                  {/* `penerimaInternalInterview()` selalu menyertakan alamat pengirim
                      aplikasi — kotak surat HRD — sebagai penerima surat internal
                      beserta undangan kalendernya. Disebut supaya tidak ada yang
                      mengira jadwalnya hanya tercatat di aplikasi. */}
                  <li>
                    ✉ Salinan untuk HRD: kotak surat pengirim aplikasi menerima pemberitahuan + undangan kalender
                    {jalan.length > 1 ? ' untuk tiap kandidat' : ''}.
                  </li>
                  {lewatWa && (
                    <li>
                      💬 Antrean WhatsApp terbuka — pesan {saluran === 'LUAR' ? 'berisi link formulir' : 'undangan'} Anda kirim
                      sendiri, satu per satu
                      {saluran === 'WHATSAPP' && belumIsiForm.length > 0 ? '; link formulir data diri ikut di pesan' : ''}.
                    </li>
                  )}
                  {belumIsiForm.length < jalan.filter((b) => b.bisaKirimForm).length && (
                    <li className="text-tinta-redup">
                      Formulir data diri sudah diisi oleh{' '}
                      {jalan
                        .filter((b) => b.bisaKirimForm && sudahIsiForm(b))
                        .map((b) => b.nama)
                        .join(', ')}{' '}
                      — tidak dikirim lagi.
                    </li>
                  )}
                </>
              )}
            </YangAkanTerjadi>
          </>
        )}
      </div>

      <Kaki>
        {galat && <p className="mr-auto max-w-[60%] text-meta text-rose-700">{galat}</p>}
        {kemajuan && (
          <span className="mr-auto text-isi text-tinta-redup" role="status">
            Menyimpan… {kemajuan.selesai}/{kemajuan.total}
          </span>
        )}
        {!galat && <SebabMati>{sebabMati}</SebabMati>}
        {tanya ? (
          (() => {
            const r = ringkasJatah(jumlahSurat, tanya.sisa);
            return (
              <>
                <span className={`mr-auto text-isi ${r.boleh ? 'text-tinta' : 'text-rose-700'}`} role="status">
                  {r.teks}
                </span>
                <button type="button" onClick={() => setTanya(null)} className={kelasTombol('sekunder', 'jendela')}>
                  Kembali
                </button>
                <button type="button" disabled={!r.boleh} onClick={() => void simpan(false)} className={kelasTombol('utama', 'jendela')}>
                  Ya, lanjutkan
                </button>
              </>
            );
          })()
        ) : (
          <>
            <button type="button" onClick={tutup} disabled={kemajuan !== null} className={kelasTombol('sekunder', 'jendela')}>
              Batal
            </button>
            <button type="button" onClick={() => void mintaKirim()} disabled={!bisaKirim} className={kelasTombol('utama', 'jendela')}>
              {labelUtama}
            </button>
          </>
        )}
      </Kaki>
    </Modal>
  );
}
