'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { bacaNomor } from '@/lib/whatsapp';
import {
  PILIHAN_MENIT,
  periksaTempat,
  ringkasJatah,
  susunJamBerurutan,
  type JenisInterview,
} from '@/lib/jadwal-massal';
import type { JadwalSesi } from './JadwalInterview';
import Modal from './Modal';
import PanelWaInterview from './PanelWaInterview';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { Lencana } from './Lencana';
import { SaklarSegmen } from './SaklarSegmen';
import { IconTutup } from './Icons';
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
 */

export type SasaranJadwal = { id: string; dari: 'sesi' | 'lamaran'; nama: string };

type Saluran = 'EMAIL' | 'WHATSAPP' | 'LUAR';

const LABEL = 'block text-label font-semibold uppercase tracking-label text-soil-700';
const KARTU = 'rounded-xl border border-zinc-200 bg-white p-[18px]';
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
  selesai: (kabar: string) => void;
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
            ? `sudah dijadwalkan ${b.tersimpan.mulaiTeks} — ubah lewat "Jadwalkan ulang"`
            : (b.alasanTidakBoleh ?? 'belum diputuskan lanjut interview'),
        })),
    [bahan],
  );

  const [jenis, setJenis] = useState<JenisInterview>('OFFLINE');
  const [menit, setMenit] = useState(60);
  const [tempat, setTempat] = useState('');
  const [catatan, setCatatan] = useState('');
  const [jadwal, setJadwal] = useState<Record<string, Baris>>({});
  const [oto, setOto] = useState({ tanggal: '', jam: '09:00', tiap: 60 });
  const [otoGalat, setOtoGalat] = useState<string | null>(null);
  const [userIds, setUserIds] = useState<string[] | null>(null);
  const [saluran, setSaluran] = useState<Saluran>('EMAIL');
  const [keteranganLuar, setKeteranganLuar] = useState('');
  const [formLewat, setFormLewat] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  const [tanya, setTanya] = useState<{ sisa: number } | null>(null);
  const [kemajuan, setKemajuan] = useState<{ selesai: number; total: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [antrean, setAntrean] = useState<{ sesiId: string; nama: string }[] | null>(null);
  const [waBuka, setWaBuka] = useState<string | null>(null);
  const [ringkas, setRingkas] = useState('');
  const jalanRef = useRef(false);
  useTahanKeluar(kemajuan !== null, 'Jadwal sedang disimpan satu per satu — jangan tinggalkan halaman ini sampai selesai.');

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
  const bisaKirim =
    dasarSah &&
    !(kandidatEmail && (!templateEmailSiap || tanpaEmail.length > 0)) &&
    !(saluran === 'LUAR' && keteranganLuar.trim().length < 3);

  // Surat yang berangkat: email kandidat (kalau lewat email) + satu undangan per penilai per kandidat.
  const jumlahSurat = jalan.length * ((kandidatEmail ? 1 : 0) + penilai.length);

  function terapkanOtomatis() {
    const r = susunJamBerurutan({ tanggal: oto.tanggal, jam: oto.jam, tiapMenit: oto.tiap, jumlah: jalan.length });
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
      void simpan(false);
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
    const berhasil: { sesiId: string; nama: string }[] = [];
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
        formValidForDays: 14,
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
      else berhasil.push({ sesiId: b.sasaran.dari === 'sesi' ? b.sasaran.id : json.sessionId, nama: b.nama });
      n += 1;
      setKemajuan({ selesai: n, total: jalan.length });
    }
    jalanRef.current = false;
    setKemajuan(null);
    const teks =
      `${berhasil.length} jadwal tersimpan` +
      (simpanSaja ? ' — belum ada yang dikirim.' : lewatWa ? ' — kirim pesan WhatsApp dari antrean.' : ' dan undangannya dikirim.') +
      (gagal.length ? ` Gagal: ${gagal.join(' · ')}` : '') +
      (lewat.length ? ` Dilewati: ${lewat.map((l) => `${l.nama} (${l.sebab})`).join(' · ')}` : '');
    if (gagal.length && berhasil.length === 0) {
      setGalat(teks);
      return;
    }
    if (lewatWa && !simpanSaja && berhasil.length > 0) {
      setRingkas(teks);
      setAntrean(berhasil);
      return;
    }
    selesai(teks);
  }

  const judul = `Atur jadwal & kirim undangan — ${sasaran.length} kandidat`;

  // ── ANTREAN WHATSAPP (pola psikotes): satu "Buka WhatsApp" per kandidat; yang
  // menekan kirim manusia. Pesan dari template Undangan interview (rotasi versi
  // di panelnya). Membuka WhatsApp mencatat "Undangan dibuka · WhatsApp".
  if (antrean) {
    return (
      <Modal tutup={() => selesai(ringkas)} lebar="jadwal" label="Antrean WhatsApp undangan interview" tinggiTetap>
        <Kepala judul="Antrean WhatsApp — undangan interview" sub={`${antrean.length} kandidat · buka satu per satu`} tutup={() => selesai(ringkas)} />
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-7 py-5">
          <p className="rounded-xl bg-brand-50 p-3 text-isi text-brand-800">{ringkas}</p>
          {antrean.map((a) => (
            <div key={a.sesiId} className={KARTU}>
              <div className="flex items-center gap-3">
                <span className="flex-auto font-semibold text-tinta">{a.nama}</span>
                <button
                  type="button"
                  onClick={() => setWaBuka(waBuka === a.sesiId ? null : a.sesiId)}
                  className={kelasTombol(waBuka === a.sesiId ? 'sekunder' : 'utama', 'kecil')}
                >
                  {waBuka === a.sesiId ? 'Tutup' : 'Siapkan pesan'}
                </button>
              </div>
              {waBuka === a.sesiId && (
                <div className="mt-3">
                  <PanelWaInterview sessionId={a.sesiId} />
                </div>
              )}
            </div>
          ))}
        </div>
        <Kaki>
          <button type="button" onClick={() => selesai(ringkas)} className={kelasTombol('sekunder', 'jendela')}>
            Selesai
          </button>
        </Kaki>
      </Modal>
    );
  }

  return (
    <Modal tutup={tutup} lebar="jadwal" label={judul} tinggiTetap tahan={kemajuan !== null}>
      <Kepala
        judul={judul}
        sub={`${posisi ?? '—'} · isian bagian atas berlaku untuk semua, jam diatur per kandidat`}
        tutup={tutup}
      />
      <div className="min-h-0 flex-1 space-y-[18px] overflow-y-auto px-7 py-5">
        {galatMuat && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{galatMuat}</p>}
        {!bahan && !galatMuat && <p className="text-isi text-tinta-redup">Membaca data kandidat…</p>}
        {bahan && lewat.length > 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            <strong>Dilewati {lewat.length}:</strong> {lewat.map((l) => `${l.nama} — ${l.sebab}`).join(' · ')}
          </p>
        )}

        {bahan && jalan.length > 0 && (
          <>
            {/* ── BERLAKU UNTUK SEMUA KANDIDAT ── */}
            <section className={KARTU}>
              <p className={LABEL}>Berlaku untuk semua kandidat</p>
              <div className="mt-3.5 grid gap-[18px] sm:grid-cols-2">
                <div>
                  <span className={LABEL}>Jenis interview</span>
                  <div className="mt-2">
                    <SaklarSegmen
                      label="Jenis interview"
                      nilai={jenis}
                      onPilih={(j: JenisInterview) => {
                        // Link dan alamat beda arti — isian per kandidat dikosongkan.
                        setJenis(j);
                        setJadwal((lama) =>
                          Object.fromEntries(Object.entries(lama).map(([k, v]) => [k, { ...v, tempat: '' }])),
                        );
                      }}
                      pilihan={[
                        { kunci: 'OFFLINE', teks: 'Offline' },
                        { kunci: 'ONLINE', teks: 'Online' },
                      ]}
                    />
                  </div>
                </div>
                <label className="block">
                  <span className={LABEL}>Lama per kandidat</span>
                  <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${ISIAN} mt-2 w-full`}>
                    {PILIHAN_MENIT.map((m) => (
                      <option key={m} value={m}>
                        {m} menit
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="mt-[18px] block">
                <span className={LABEL}>{jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi'}</span>
                <input
                  value={tempat}
                  onChange={(e) => setTempat(e.target.value)}
                  maxLength={500}
                  placeholder={jenis === 'ONLINE' ? 'https://meet.google.com/…' : 'mis. Kantor Infarm Bogor, Ruang Rapat 2'}
                  className={`${ISIAN} mt-2 w-full`}
                />
                <span className="mt-1.5 block text-meta text-tinta-redup">
                  {jenis === 'ONLINE' ? (
                    <>
                      Buat link-nya sendiri lalu tempel di sini.
                      {jalan.length > 1 && ' Dipakai semua kandidat, kecuali yang diberi link sendiri di tabel bawah.'} Pilih{' '}
                      <strong>Offline</strong> untuk mengisi alamat/ruangan sebagai gantinya.
                    </>
                  ) : (
                    <>
                      Alamat atau ruangan.
                      {jalan.length > 1 && ' Dipakai semua kandidat, kecuali yang diberi lokasi sendiri di tabel bawah.'} Pilih{' '}
                      <strong>Online</strong> untuk menempel link meeting.
                    </>
                  )}
                </span>
                {tempat.trim() !== '' && !cekTempat.ok && (
                  <span className="mt-1 block text-meta text-rose-600">{cekTempat.sebab}</span>
                )}
              </label>
              <label className="mt-[18px] block">
                <span className={LABEL}>Catatan untuk kandidat (boleh kosong)</span>
                <input
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={2000}
                  placeholder="mis. Mohon hadir 10 menit lebih awal dan membawa KTP."
                  className={`${ISIAN} mt-2 w-full`}
                />
              </label>
            </section>

            {/* ── JADWAL PER KANDIDAT ── */}
            <section className={KARTU}>
              <p className={LABEL}>Jadwal per kandidat</p>
              {jalan.length > 1 && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2.5 rounded-[10px] border border-brand-200 bg-brand-25 px-3 py-2.5 text-dasar">
                  <span>Isi otomatis: mulai</span>
                  <input
                    type="date"
                    aria-label="Tanggal mulai"
                    value={oto.tanggal}
                    onChange={(e) => setOto({ ...oto, tanggal: e.target.value })}
                    className={`${ISIAN} w-[150px]`}
                  />
                  <span>pukul</span>
                  <PilihJam nilai={oto.jam} onUbah={(j) => setOto({ ...oto, jam: j })} />
                  <span>berurutan tiap</span>
                  <input
                    type="number"
                    min={5}
                    max={480}
                    aria-label="Jarak antar-kandidat (menit)"
                    value={oto.tiap}
                    onChange={(e) => setOto({ ...oto, tiap: Number(e.target.value) })}
                    className={`${ISIAN} w-[70px]`}
                  />
                  <span>menit</span>
                  <button
                    type="button"
                    onClick={terapkanOtomatis}
                    className="inline-flex h-9 items-center rounded-lg border border-brand-600 bg-white px-3.5 text-dasar font-semibold text-brand-600 transition hover:bg-brand-50"
                  >
                    Terapkan
                  </button>
                  {otoGalat && <span className="basis-full text-meta text-rose-600">{otoGalat}</span>}
                </div>
              )}
              <table className="mt-3 w-full border-collapse text-dasar">
                <thead>
                  <tr>
                    {['Kandidat', 'Tanggal', 'Jam (WIB)', 'Formulir data diri'].map((h) => (
                      <th key={h} className="border-b border-zinc-200 px-2.5 py-2.5 text-left text-label font-semibold uppercase tracking-label text-soil-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {jalan.map((b) => {
                    const r = jadwal[b.sasaran.id] ?? { tanggal: '', jam: '' };
                    const ubah = (x: Partial<Baris>) => setJadwal((j) => ({ ...j, [b.sasaran.id]: { ...r, ...x } }));
                    const sudahIsi = b.formSebelumnya !== null && b.formSebelumnya.status !== 'MENUNGGU';
                    const w = waktuDari(r);
                    const lewatJam = w !== '' && new Date(`${w}:00+07:00`).getTime() <= sekarang;
                    const ctK = cekTempatKandidat(b.sasaran.id);
                    const sendiri = (r.tempat ?? '').trim() !== '';
                    return (
                      <Fragment key={b.sasaran.id}>
                      <tr>
                        <td className="px-2.5 pb-1.5 pt-2.5 font-semibold text-tinta">{b.nama}</td>
                        <td className="px-2.5 pb-1.5 pt-2.5">
                          <input
                            type="date"
                            aria-label={`Tanggal interview ${b.nama}`}
                            value={r.tanggal}
                            onChange={(e) => ubah({ tanggal: e.target.value })}
                            className={`${ISIAN} w-full`}
                          />
                        </td>
                        <td className="px-2.5 pb-1.5 pt-2.5">
                          <PilihJam nilai={r.jam} onUbah={(j) => ubah({ jam: j })} />
                          {lewatJam && <span className="mt-1 block text-meta text-rose-600">Sudah lewat</span>}
                        </td>
                        <td className="px-2.5 pb-1.5 pt-2.5">
                          {!b.bisaKirimForm ? (
                            <span className="text-meta text-tinta-redup">—</span>
                          ) : sudahIsi ? (
                            <Lencana nada="hijauGaris">Sudah diisi · tidak dikirim lagi</Lencana>
                          ) : (
                            <Lencana nada="amber">Belum diisi · ikut terkirim</Lencana>
                          )}
                        </td>
                      </tr>
                      {jalan.length > 1 && (
                      <tr>
                        <td className="border-b border-zinc-100 px-2.5 pb-2.5 text-meta text-tinta-redup">
                          {jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi'}
                        </td>
                        <td colSpan={3} className="border-b border-zinc-100 px-2.5 pb-2.5">
                          <input
                            value={r.tempat ?? ''}
                            onChange={(e) => ubah({ tempat: e.target.value })}
                            maxLength={500}
                            aria-label={`${jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi'} ${b.nama}`}
                            placeholder={tempat.trim() ? `Sama dengan di atas: ${tempat.trim()}` : jenis === 'ONLINE' ? 'https://meet.google.com/…' : 'mis. Kantor Infarm Bogor, Ruang Rapat 2'}
                            className={`${ISIAN} w-full`}
                          />
                          {!ctK.ok && (sendiri || tempat.trim() !== '') && (
                            <span className="mt-1 block text-meta text-rose-600">{ctK.sebab}</span>
                          )}
                          {!ctK.ok && !sendiri && tempat.trim() === '' && (
                            <span className="mt-1 block text-meta text-tinta-redup">
                              Isi di sini, atau isi {jenis === 'ONLINE' ? 'link' : 'lokasi'} umum di atas.
                            </span>
                          )}
                        </td>
                      </tr>
                      )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </section>

            {/* ── PENILAI ── */}
            <section className={KARTU}>
              <p className={LABEL}>Penilai yang ikut interview</p>
              {users.length === 0 ? (
                <p className="mt-3 text-meta text-tinta-redup">Lowongan ini belum punya user. Tambahkan di Pengaturan lowongan → Rincian.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {users.map((u) => {
                    const dipilih = pilihUser.includes(u.id);
                    return (
                      <li key={u.id}>
                        <label className="flex items-center gap-3 text-dasar text-tinta">
                          <input
                            type="checkbox"
                            checked={dipilih}
                            onChange={(e) =>
                              setUserIds(e.target.checked ? [...pilihUser, u.id] : pilihUser.filter((x) => x !== u.id))
                            }
                            className="h-4 w-4 accent-brand-600"
                          />
                          <span className="min-w-0 flex-auto">
                            <strong>{u.nama}</strong>
                            {u.peran ? ` · ${u.peran}` : ''} <span className="text-tinta-redup">{u.email}</span>
                          </span>
                          {dipilih ? (
                            <Lencana nada="daun">Penilai · bisa memberi komentar</Lencana>
                          ) : (
                            <Lencana nada="netral">Tidak diundang</Lencana>
                          )}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-2.5 text-meta text-tinta-redup">
                Bawaan: user bercentang “ikut interview”. Penilai menerima email + undangan kalender per kandidat, berisi
                Lembar Kandidat dengan formulir komentar.
              </p>
              {/* Keputusan 5 November 2026: isian pewawancara & email tamu lain dihapus —
                  orang lain yang ikut didaftarkan sebagai user peminta lowongan. */}
              <p className="mt-1 text-meta text-tinta-redup">Penilai lain? Tambahkan sebagai user di Pengaturan lowongan.</p>
            </section>

            {/* ── KABARI KANDIDAT LEWAT ── */}
            <section className={KARTU}>
              <p className={LABEL}>Kabari kandidat lewat</p>
              <div className="mt-3">
                <SaklarSegmen
                  label="Kabari kandidat lewat"
                  nilai={saluran}
                  onPilih={setSaluran}
                  pilihan={[
                    { kunci: 'EMAIL', teks: 'Email', mati: !templateEmailSiap, title: !templateEmailSiap ? 'Template email interview belum dibuat' : undefined },
                    { kunci: 'WHATSAPP', teks: 'WhatsApp (antrean)' },
                    { kunci: 'LUAR', teks: 'Sudah dikabari di luar aplikasi' },
                  ]}
                />
              </div>
              <p className="mt-2 text-meta text-tinta-redup">
                {saluran === 'EMAIL'
                  ? `Email dari template Undangan interview ke ${jalan.length} kandidat — tercatat terkirim atau gagal per kandidat. Formulir data diri ikut untuk yang belum mengisi, berlaku 14 hari.`
                  : saluran === 'WHATSAPP'
                    ? `Sesudah disimpan, antrean WhatsApp terbuka: satu “Buka WhatsApp” per kandidat — Anda yang menekan kirim. Tautan formulir ikut di pesan. Penilai tetap menerima email.`
                    : 'Kandidat sudah tahu jadwalnya. Tautan formulir tetap dikirim lewat saluran di bawah. Penilai tetap menerima email.'}
              </p>
              {!templateEmailSiap && (
                <p className="mt-1.5 text-meta text-amber-800">
                  Template email interview belum dibuat —{' '}
                  <Link href="/hrd/template-pesan?tab=interview" className="font-semibold underline">
                    buat di Template pesan → Undangan interview
                  </Link>
                  .
                </p>
              )}
              {tanpaEmail.length > 0 && (
                <p className="mt-1.5 text-meta text-rose-600">Tanpa alamat email: {tanpaEmail.map((b) => b.nama).join(', ')}.</p>
              )}
              {nomorSalah.length > 0 && (
                <p className="mt-1.5 text-meta text-amber-800">
                  Nomor WhatsApp belum terbaca: {nomorSalah.map((b) => b.nama).join(', ')} — jadwalnya tetap tersimpan; pesannya
                  baru bisa dibuka setelah nomornya dibetulkan lewat Detail kandidat.
                </p>
              )}
              {saluran === 'LUAR' && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={LABEL}>
                      Bagaimana kandidat dikabari? <span className="text-rose-600">*</span>
                    </span>
                    <input
                      value={keteranganLuar}
                      onChange={(e) => setKeteranganLuar(e.target.value)}
                      maxLength={200}
                      placeholder="mis. ditelepon 5/11 pukul 10.15"
                      className={`${ISIAN} mt-2 w-full`}
                    />
                  </label>
                  <div>
                    <span className={LABEL}>Kirim tautan formulir lewat</span>
                    <div className="mt-2">
                      <SaklarSegmen
                        label="Kirim tautan formulir lewat"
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
            </section>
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
                  Ya, simpan & kirim
                </button>
              </>
            );
          })()
        ) : (
          <>
            <button type="button" onClick={tutup} disabled={kemajuan !== null} className={kelasTombol('sekunder', 'jendela')}>
              Batal
            </button>
            <button
              type="button"
              onClick={() => void simpan(true)}
              disabled={!dasarSah}
              title="Menyimpan jadwal tanpa mengirim apa pun ke kandidat maupun penilai"
              className={kelasTombol('sekunder', 'jendela')}
            >
              Simpan jadwalnya saja
            </button>
            <button type="button" onClick={() => void mintaKirim()} disabled={!bisaKirim} className={kelasTombol('utama', 'jendela')}>
              {saluran === 'WHATSAPP' ? `Simpan & buka antrean WhatsApp (${jalan.length})` : `Simpan & kirim undangan ke ${jalan.length} kandidat`}
            </button>
          </>
        )}
      </Kaki>
    </Modal>
  );
}

/** Kepala jendela ukuran mockup papan 2–3: judul Montserrat 22/700, keterangan 13px, ✕ 37px. */
export function Kepala({ judul, sub, tutup }: { judul: string; sub: React.ReactNode; tutup: () => void }) {
  return (
    <div className="flex shrink-0 items-start gap-3 border-b border-zinc-100 px-7 pb-[18px] pt-6">
      <div className="min-w-0 flex-auto">
        <h2 className="m-0 font-judul text-[22px] font-bold leading-[27px] text-tinta">{judul}</h2>
        <p className="m-0 mt-1 text-isi text-tinta-redup">{sub}</p>
      </div>
      <button type="button" onClick={tutup} aria-label="Tutup" title="Tutup" className={kelasTombol('sekunder', 'ikon', 'h-[37px] w-[37px] !p-0')}>
        <IconTutup className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

/** Kaki jendela ukuran mockup: padding 14×28, tombol kanan. */
export function Kaki({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-zinc-100 bg-white px-7 py-3.5">
      {children}
    </div>
  );
}
