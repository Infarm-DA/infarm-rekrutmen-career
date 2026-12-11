'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { KALIMAT_JAM_LAMPAU, periksaJamInterview } from '@/lib/jadwal-lampau';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PILIHAN_MENIT, kalimatKirimSekarang, periksaTempat, type JenisInterview, type SaluranUndangan } from '@/lib/jadwal-massal';
import { hariIniWib, hariKerjaSesudah, ringkasWaktu, sebutJam, tanggalCepat } from '@/lib/tanggal-cepat';
import { kalenderDariDaftar } from '@/lib/kalender-kerja';
import { peringatanJadwalLibur, type BarisLibur } from '@/lib/hari-libur';
import { bacaKalenderJendela, type KalenderJendela } from './useDaftarLibur';
import { useBatasWaktu } from './BatasWaktuKonteks';
import { KELAS_ISIAN_LIBUR, KotakLibur } from './KotakLibur';
import type { JadwalSesi } from './jadwal-sesi';
import { tulisGagalKirim } from '@/lib/template-kiriman';
import Modal from './Modal';
import { KotakJam } from './JendelaJadwal';
import {
  Bagian,
  ChipCepat,
  KartuPilih,
  Kaki,
  Kepala,
  KELAS_ISIAN_JENDELA,
  KELAS_ISIAN_KURANG,
  KELAS_KISI_KARTU,
  KotakKosong,
  Lipat,
  Info,
  SebabMati,
  YangAkanTerjadi,
  tombolJendela,
  KELAS_CENTANG_JENDELA,
  KELAS_PIL_AMBER_JENDELA,
  KELAS_PIL_NETRAL_JENDELA,
  SegmenJendela,
} from './PolaJendela';
import { PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';

/**
 * JADWALKAN ULANG interview (9j butir 5, Tahap 6).
 *
 * Jadwal lama tetap tersimpan di Riwayat (`jadwal_interview_riwayat`, ditulis
 * server di transaksi yang sama dengan jadwal baru — `setJadwalInterview()`).
 * Alasan OPSIONAL, ke riwayat, tidak dikirim ke kandidat. Kandidat dikabari
 * lewat saluran pilihan (bawaan: saluran undangan terakhir); penilai menerima
 * email "Perubahan jadwal" dan undangan kalendernya diperbarui (nomor revisi
 * naik — kode yang ada). Penilaian jadwal pertama dibiarkan (benturan 14).
 *
 * MOCKUP PEMILIK M-J09 (pola B, putaran 3, 20 November 2026):
 *  - jadwal lama SATU baris abu + lencana status, bukan pita merah bercoret —
 *    yang dibaca orang di sini jadwal BARU, dan pita merah di paling atas
 *    menarik mata ke yang sudah tidak berlaku; "ditandai oleh …" jadi tooltip;
 *  - jadwal lama yang sudah lewat tidak disalin apa adanya ke tanggal (isian
 *    yang langsung "sudah lewat" saat dibuka): tanggalnya diganti hari kerja
 *    berikutnya, jam & lama tetap jadwal lama — jam itulah yang paling mungkin
 *    dipakai lagi;
 *  - "Waktunya sudah lewat" baru muncul SESUDAH isian diubah, sekali, di bawah
 *    isian — tidak diulang di kaki;
 *  - penilai sebagai chip "Nama · Jabatan" + "Ubah penilai".
 */

/** Label isian pola B: 12px abu di atas kotak. */
const LABEL = 'mb-1.5 block text-meta text-jendela-abu';

const lewatWaktu = (kotak: string) => kotak !== '' && new Date(`${kotak}:00+07:00`).getTime() <= Date.now();

export default function JendelaJadwalUlang({
  sesiId,
  nama,
  posisi,
  tidakHadirOleh,
  saluranTerakhir,
  tutup,
  selesai,
}: {
  sesiId: string;
  nama: string;
  posisi: string | null;
  /** Nama yang menandai tidak hadir; null = tidak bertanda. */
  tidakHadirOleh: string | null;
  saluranTerakhir: string | null;
  tutup: () => void;
  /** `bukaAntrean`: pesan WhatsApp masuk antrean server — pemanggil membuka antrean bersama. */
  selesai: (kabar: string, bukaAntrean?: boolean) => void;
}) {
  const masaFormulir = useBatasWaktu().formulir;
  const [bahan, setBahan] = useState<JadwalSesi | null>(null);
  // Hari libur dari SERVER (database menang) — fitur #8; dimuat bersama jadwalnya.
  const [kalJendela, setKalJendela] = useState<KalenderJendela | null>(null);
  const daftarLibur: BarisLibur[] | null = kalJendela?.daftar ?? null;
  const [galat, setGalat] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState('');
  const [jam, setJam] = useState('');
  const [menit, setMenit] = useState(60);
  const [jenis, setJenis] = useState<JenisInterview>('OFFLINE');
  const [tempat, setTempat] = useState('');
  const [userIds, setUserIds] = useState<string[]>([]);
  const [ubahPenilai, setUbahPenilai] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [saluran, setSaluran] = useState<SaluranUndangan>(
    saluranTerakhir === 'WHATSAPP' || saluranTerakhir === 'LUAR' ? saluranTerakhir : 'EMAIL',
  );
  const [keteranganLuar, setKeteranganLuar] = useState('');
  // Sudah diubah orangnya: dasar pesan "sudah lewat" (tidak saat baru dibuka).
  const [diubah, setDiubah] = useState(false);
  const [disentuh, setDisentuh] = useState<{ tanggal: boolean; jam: boolean }>({ tanggal: false, jam: false });
  const [tanya, setTanya] = useState<{ sisa: number } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const jalanRef = useRef(false);

  // Dihitung sekali saat jendela dibuka — lihat alasan yang sama di JendelaJadwal.
  const dibuka = useMemo(() => new Date(), []);

  useEffect(() => {
    // Pemuatan yang sudah usang (efek dijalankan ulang) tidak boleh menimpa isian.
    let batal = false;
    void (async () => {
      const [res, libur] = await Promise.all([
        fetch(`/api/hrd/sessions/${sesiId}/jadwal`).catch(() => null),
        fetch('/api/hrd/hari-libur', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : {}))
          .then((j: { daftar?: unknown; jamKerja?: unknown }) => bacaKalenderJendela(j))
          .catch(() => bacaKalenderJendela({})),
      ]);
      const json = res ? await res.json().catch(() => ({})) : {};
      if (batal) return;
      setKalJendela(libur);
      if (!res?.ok) {
        setGalat(json.message ?? 'Gagal membaca jadwalnya.');
        return;
      }
      const j = json.jadwal as JadwalSesi;
      setBahan(j);
      const t = j.tersimpan;
      if (t) {
        // Jadwal lama yang sudah lewat → hari kerja berikutnya, jam tetap.
        const lama = t.mulai.slice(0, 10);
        setTanggal(lewatWaktu(t.mulai.slice(0, 16)) ? (hariKerjaSesudah(hariIniWib(new Date()), 1, kalenderDariDaftar(libur.daftar, libur.jamKerja))[0] ?? lama) : lama);
        setJam(t.mulai.slice(11, 16));
        setMenit(t.menit);
        setJenis(t.jenis === 'ONLINE' ? 'ONLINE' : 'OFFLINE');
        setTempat(t.lokasi ?? '');
      }
      setUserIds(j.users.filter((u) => u.dicentang).map((u) => u.id));
    })();
    return () => {
      batal = true;
    };
  }, [sesiId]);

  const t = bahan?.tersimpan ?? null;
  const penilai = (bahan?.users ?? []).filter((u) => userIds.includes(u.id));
  const cekTempat = periksaTempat(jenis, tempat);
  const mulai = tanggal && jam ? `${tanggal}T${jam}` : '';
  // Jam lampau (review HRD #2): boleh hanya dengan "Sudah dikabari di luar
  // aplikasi" — aturan yang sama dengan server. Pilihan itu di sini selalu
  // mengirim link formulir lewat antrean WhatsApp, jadi tidak ada email.
  const cekJam = mulai
    ? periksaJamInterview({
        mulai: new Date(`${mulai}:00+07:00`),
        sekarang: new Date(),
        kabar: saluran,
        diterima: bahan?.diterima ? new Date(bahan.diterima) : null,
      })
    : { ok: true as const };
  const sudahLewat = !cekJam.ok;
  const lewatEmail = saluran === 'EMAIL';
  const emailMati = !bahan?.templateEmailSiap || !bahan?.tujuan;
  const bisa =
    bahan !== null &&
    mulai !== '' &&
    !sudahLewat &&
    cekTempat.ok &&
    !(lewatEmail && emailMati) &&
    !sibuk;
  const jumlahSurat = (lewatEmail ? 1 : 0) + penilai.length;

  // Chip: Besok · hari kerja berikut · sesudahnya, semuanya pada jam yang sedang diisi.
  const jamChip = jam || t?.mulai.slice(11, 16) || '09:00';
  const chip = useMemo(() => (kalJendela === null ? [] : tanggalCepat(dibuka, 2, kalenderDariDaftar(kalJendela.daftar, kalJendela.jamKerja))), [dibuka, kalJendela]);
  const kalimatLibur = peringatanJadwalLibur(tanggal, daftarLibur ?? []);

  async function minta() {
    setGalat(null);
    if (jumlahSurat === 0) return void simpan();
    const res = await fetch('/api/hrd/jatah-email').catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) return setGalat(json.message ?? 'Gagal membaca sisa jatah email.');
    setTanya({ sisa: json.sisa as number });
  }

  async function simpan() {
    if (jalanRef.current || !cekTempat.ok || !bahan) return;
    jalanRef.current = true;
    setSibuk(true);
    setTanya(null);
    const tamuLain = bahan.tamuLain ?? [];
    const res = await fetch(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'SCHEDULE_INTERVIEW',
        mulai,
        menit,
        jenis,
        lokasi: cekTempat.lokasi,
        catatan: t?.catatan ?? undefined,
        pewawancara: t?.pewawancara ?? undefined,
        tamu: [...new Set([...penilai.map((u) => u.email.toLowerCase()), ...tamuLain])],
        kabar: saluran,
        ...(saluran === 'LUAR' ? { keteranganLuar: keteranganLuar.trim(), formLewat: 'WHATSAPP' } : {}),
        alasanUlang: alasan.trim() || undefined,
        sertakanForm: true,
        formValidForDays: masaFormulir,
        kirim: true,
      }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    jalanRef.current = false;
    setSibuk(false);
    if (!res) return setGalat(PESAN_KONEKSI_SIMPAN);
    if (!res.ok) return setGalat(json.message ?? 'Gagal menyimpan jadwal baru.');
    const teks = `Jadwal baru tersimpan. Jadwal lama masuk Riwayat${tidakHadirOleh ? ' dan tanda tidak hadir dihapus' : ''}.`;
    if (saluran === 'LUAR' && json.formulirDiisi) {
      // Formulir sudah diisi: server tidak mengirim apa pun ke kandidat (review HRD 9 Desember 2026).
      selesai(`${teks} Kandidat sudah mengisi formulir data diri, jadi tidak ada yang dikirim ke kandidat.`);
      return;
    }
    if (saluran === 'WHATSAPP' || saluran === 'LUAR') {
      // Antrean WhatsApp interview disimpan di server (keputusan 5 November 2026).
      const masuk = Boolean(json.antrean) && json.antrean.nomorTerbaca !== false;
      selesai(
        `${teks} ${
          !masuk
            ? 'Nomor WhatsApp kandidat belum terbaca. Betulkan lewat Ubah data, lalu tekan Kirim ulang undangan.'
            : saluran === 'WHATSAPP'
              ? 'Pesan perubahan jadwal masuk antrean WhatsApp.'
              : 'Link formulir masuk antrean WhatsApp.'
        }`,
        masuk,
      );
      return;
    }
    if (json.email && json.email.terkirim === false) {
      selesai(`${teks} ${tulisGagalKirim(nama, 'perubahan jadwal tidak terkirim', json.email)}`);
      return;
    }
    selesai(`${teks} Email "Perubahan jadwal interview" dikirim ke kandidat dan ${penilai.length} penilai.`);
  }

  // Sebab tombol utama mati (pola 6) — urutannya mengikuti syarat `bisa`.
  // "Sudah lewat" sengaja tidak diulang di sini: pesannya sudah di bawah isian
  // (mockup M-J09), dan dua kalimat yang sama di satu layar terbaca dua masalah.
  const sebabMati =
    !bahan || sibuk || tanya || bisa
      ? null
      : mulai === ''
        ? 'Isi tanggal dan jam mulai dulu.'
        : sudahLewat
          ? null
          : !cekTempat.ok
            ? `Isi ${jenis === 'ONLINE' ? 'link meeting' : 'lokasi'} dulu.`
            : lewatEmail && !bahan.templateEmailSiap
              ? 'Template email interview belum dibuat.'
              : lewatEmail && !bahan.tujuan
                ? 'Kandidat tidak punya alamat email.'
                : null;

  // Status jadwal lama untuk lencana — hanya dari data yang ada di jendela ini.
  const statusLama = tidakHadirOleh
    ? { teks: 'Tidak hadir', nada: 'amber' as const, title: `Ditandai tidak hadir oleh ${tidakHadirOleh}` }
    : t && lewatWaktu(t.mulai.slice(0, 16))
      ? { teks: 'Sudah lewat', nada: 'netral' as const, title: undefined }
      : null;

  const n = penilai.length;
  const labelUtama = sibuk
    ? 'Menyimpan…'
    : saluran === 'EMAIL'
      ? 'Simpan jadwal baru dan kirim email'
      : saluran === 'WHATSAPP'
        ? `Simpan jadwal baru${n > 0 ? ', kirim ke penilai,' : ''} dan buka antrean WhatsApp`
        : n > 0
          ? 'Simpan jadwal baru dan kirim ke penilai'
          : 'Simpan jadwal baru';

  return (
    <Modal tutup={tutup} lebar="kerja" label="Jadwalkan ulang interview" tinggiTetap tahan={sibuk}>
      <Kepala judul="Jadwalkan ulang interview" sub={`${nama} · ${posisi ?? '—'}`} tutup={tutup} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!bahan && !galat && <p className="px-7 py-5 text-isi text-jendela-abu">Membaca jadwal…</p>}
        {t && (
          <div className="mx-7 mt-4 flex items-center gap-3 rounded-[10px] bg-jendela-latar px-3.5 py-3 text-dasar text-jendela-teks" title={t.mulaiTeks}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0 text-jendela-abu">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18M8 3v4M16 3v4M10 14l4 4M14 14l-4 4" />
            </svg>
            <p className="m-0 min-w-0 flex-1 break-words">
              <span className="text-jendela-abu">Jadwal lama</span> · {ringkasWaktu(t.mulai) ?? t.mulaiTeks}
              {t.lokasi ? ` · ${t.lokasi}` : ''}
            </p>
            {statusLama && (
              <span
                title={statusLama.title}
                className={statusLama.nada === 'amber' ? KELAS_PIL_AMBER_JENDELA : KELAS_PIL_NETRAL_JENDELA}
              >
                {statusLama.teks}
              </span>
            )}
          </div>
        )}

        {bahan && (
          <>
            {/* ── 1. JADWAL BARU ── */}
            <div className="border-b border-jendela-garis-bagian px-7 py-5">
              <Bagian nomor={1} judul="Jadwal baru">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <div onBlur={() => setDisentuh((d) => ({ ...d, tanggal: true }))}>
                    <span className={LABEL}>Tanggal</span>
                    <IsianTanggal
                      aria-label="Tanggal jadwal baru"
                      value={tanggal}
                      onChange={(v) => {
                        setTanggal(v);
                        setDiubah(true);
                      }}
                      className={`${KELAS_ISIAN_JENDELA} w-full ${disentuh.tanggal && !tanggal ? KELAS_ISIAN_KURANG : ''} ${kalimatLibur ? KELAS_ISIAN_LIBUR : ''}`}
                    />
                  </div>
                  <div>
                    <span className={LABEL}>Jam mulai</span>
                    <KotakJam
                      label="Jam mulai jadwal baru"
                      nilai={jam}
                      onUbah={(j) => {
                        setJam(j);
                        setDiubah(true);
                      }}
                      onTinggal={() => setDisentuh((d) => ({ ...d, jam: true }))}
                      kurang={disentuh.jam && !jam}
                    />
                  </div>
                  <label className="block">
                    <span className={LABEL}>Lama</span>
                    <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${KELAS_ISIAN_JENDELA} w-full`}>
                      {[...new Set([...PILIHAN_MENIT, menit])].sort((a, b) => a - b).map((m) => (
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
                      kunci: c.tanggal,
                      teks: `${c.sebutan}, ${sebutJam(jamChip)}`,
                      aktif: tanggal === c.tanggal && jam === jamChip,
                    }))}
                    onPilih={(k) => {
                      setTanggal(k);
                      setJam(jamChip);
                      setDiubah(true);
                    }}
                  />
                </div>
                {/* Kotak kuning hari libur (mockup PeringatanJadwal): hanya memberi tahu, tidak menahan tombol. */}
                {kalimatLibur && (
                  <div className="mb-4">
                    <KotakLibur kalimat={kalimatLibur} />
                  </div>
                )}
                {diubah && !cekJam.ok && <p className="mt-2 text-meta font-medium text-jendela-amber-teks">{cekJam.sebab}</p>}
                <p className="mt-2 text-meta text-jendela-abu">{KALIMAT_JAM_LAMPAU}</p>
                <div className="flex flex-wrap items-start gap-3">
                  <SegmenJendela
                    label="Jenis interview"
                    nilai={jenis}
                    onPilih={setJenis}
                    pilihan={[
                      { kunci: 'OFFLINE', teks: 'Tatap muka' },
                      { kunci: 'ONLINE', teks: 'Online' },
                    ]}
                  />
                  <input
                    value={tempat}
                    onChange={(e) => setTempat(e.target.value)}
                    maxLength={500}
                    aria-label={jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi'}
                    placeholder={jenis === 'ONLINE' ? 'Tempel link meeting' : 'Alamat atau ruangan'}
                    className={`${KELAS_ISIAN_JENDELA} min-w-0 flex-1`}
                  />
                </div>
                {tempat.trim() !== '' && !cekTempat.ok && <p className="mt-1.5 text-meta text-jendela-merah">{cekTempat.sebab}</p>}
              </Bagian>
            </div>

            {/* ── 2. PENILAI ── */}
            <div className="border-b border-jendela-garis-bagian px-7 py-5">
              <Bagian nomor={2} judul="Penilai">
                {bahan.users.length === 0 ? (
                  // Tab baru ke Rincian lowongan (id dari route jadwal sejak putaran 4).
                  <KotakKosong
                    judul="Lowongan ini belum punya penilai"
                    ket="Jadwal tetap bisa diubah. Penilai menerima Lembar Kandidat lewat email dan kalender."
                    tautan={`/hrd/pengaturan-lowongan${bahan.positionId ? `/${bahan.positionId}` : ''}`}
                    teksTautan="Tambah penilai"
                  />
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {penilai.length === 0 && <span className="text-isi text-jendela-abu">Belum ada penilai dipilih.</span>}
                      {penilai.map((u) => (
                        <span key={u.id} className="rounded-full border border-jendela-garis-isian px-3 py-1.5 text-dasar text-jendela-teks">
                          {u.nama}
                          {u.peran ? ` · ${u.peran}` : ''}
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => setUbahPenilai(!ubahPenilai)}
                        aria-expanded={ubahPenilai}
                        className="ml-1 text-dasar text-jendela-hijau underline hover:text-jendela-hijau-sentuh"
                      >
                        {ubahPenilai ? 'Selesai mengubah' : 'Ubah penilai'}
                      </button>
                    </div>
                    {ubahPenilai && (
                      <ul className="mt-3 divide-y divide-jendela-garis-bagian rounded-[10px] border border-jendela-garis-kartu">
                        {bahan.users.map((u) => (
                          <li key={u.id}>
                            <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-isi hover:bg-jendela-latar">
                              <input
                                type="checkbox"
                                checked={userIds.includes(u.id)}
                                onChange={(e) => setUserIds(e.target.checked ? [...userIds, u.id] : userIds.filter((x) => x !== u.id))}
                                className={KELAS_CENTANG_JENDELA}
                              />
                              <span className="font-medium text-jendela-teks">{u.nama}</span>
                              {u.peran ? <span className="text-jendela-abu">· {u.peran}</span> : null}
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                {/* B7: menjadwalkan ulang tidak menghapus penilaian yang sudah masuk. */}
                {(bahan.jumlahPenilaian ?? 0) > 0 && (
                  <p className="m-0 mt-2.5 text-meta text-jendela-abu">
                    {bahan.jumlahPenilaian} penilai sudah mengisi — penilaiannya tetap tersimpan.
                  </p>
                )}
              </Bagian>
            </div>

            {/* ── 3. KABARI KANDIDAT ── */}
            <div className="px-7 py-5">
              <Bagian nomor={3} judul="Kabari kandidat">
                <div className={KELAS_KISI_KARTU} role="radiogroup" aria-label="Kabari kandidat">
                  <KartuPilih
                    aktif={saluran === 'EMAIL'}
                    mati={emailMati}
                    onPilih={() => setSaluran('EMAIL')}
                    judul="Email"
                    ket={!bahan.templateEmailSiap ? 'Template email belum dibuat' : !bahan.tujuan ? 'Kandidat tanpa alamat email' : 'Dikirim aplikasi'}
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
                {saluran === 'LUAR' && (
                  <input
                    value={keteranganLuar}
                    onChange={(e) => setKeteranganLuar(e.target.value)}
                    maxLength={200}
                    aria-label="Catatan cara kandidat dikabari (boleh kosong)"
                    placeholder="Catatan (boleh kosong), mis. ditelepon 20/11 pukul 10.15"
                    className={`${KELAS_ISIAN_JENDELA} mt-3 w-full`}
                  />
                )}
                <Lipat ringkas="+ Alasan menjadwalkan ulang" terbuka={alasan !== ''}>
                  <input
                    value={alasan}
                    onChange={(e) => setAlasan(e.target.value)}
                    maxLength={500}
                    aria-label="Alasan menjadwalkan ulang"
                    placeholder="mis. Kandidat tidak hadir, minta dijadwalkan ulang lewat telepon."
                    className={`${KELAS_ISIAN_JENDELA} w-full`}
                  />
                  <Info>Tercatat di Riwayat. Tidak dikirim ke kandidat.</Info>
                </Lipat>
              </Bagian>
            </div>

            {/* ── YANG AKAN TERJADI ── */}
            <div className="px-7 pb-5">
              <YangAkanTerjadi>
                <li>
                  Jadwal {mulai ? `${ringkasWaktu(mulai) ?? mulai} ` : 'baru '}disimpan; jadwal lama pindah ke Riwayat
                  {tidakHadirOleh ? ' dan tanda tidak hadir dihapus' : ''}.
                </li>
                {saluran === 'EMAIL' && (
                  <li className="break-words">
                    {nama} menerima email “Perubahan jadwal interview” di{' '}
                    <span className="break-all text-jendela-abu">{bahan.tujuan ?? '—'}</span>.
                  </li>
                )}
                {saluran === 'WHATSAPP' && <li>Pesan perubahan jadwal masuk antrean WhatsApp — Anda yang menekan kirim.</li>}
                {saluran === 'LUAR' &&
                  (bahan.formSebelumnya && bahan.formSebelumnya.status !== 'MENUNGGU' ? (
                    <li>Tidak ada pesan ke kandidat — formulir data diri sudah diisi, tidak ada link yang perlu dikirim.</li>
                  ) : (
                    <li>Link formulir data diri masuk antrean WhatsApp — Anda yang menekan kirim.</li>
                  ))}
                {penilai.length > 0 ? (
                  <li className="break-words">
                    {penilai.map((u) => u.nama).join(', ')} menerima email “Perubahan jadwal” + undangan kalender yang diperbarui.
                  </li>
                ) : (
                  <li>Tidak ada penilai yang dikirimi undangan kalender.</li>
                )}
                {/* Surat internal selalu ikut ke alamat pengirim aplikasi
                    (`penerimaInternalInterview()`). */}
                <li>Salinan untuk HRD dikirim ke alamat pengirim aplikasi (pemberitahuan + undangan kalender yang diperbarui).</li>
              </YangAkanTerjadi>
            </div>
          </>
        )}
      </div>
      <Kaki>
        {galat && <p className="mr-auto max-w-[60%] text-meta text-jendela-merah">{galat}</p>}
        {!galat && <SebabMati>{sebabMati}</SebabMati>}
        {tanya ? (
          (() => {
            // Putaran 3: kalimat yang SAMA dengan Jadwalkan interview (`kalimatKirimSekarang`,
            // mockup RingkasanPenerima). Jatah kurang: kalimat merah lama, tombol mati.
            // "Sudah dikabari di luar aplikasi" di sini selalu lewat antrean WhatsApp.
            const r = kalimatKirimSekarang({
              kandidat: [nama],
              saluran,
              formLewat: 'WHATSAPP',
              penilai: penilai.map((u) => u.nama),
              jumlahSurat,
              sisa: tanya.sisa,
              surat: 'perubahan',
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
                <button type="button" disabled={!r.boleh || sibuk} onClick={() => void simpan()} className={tombolJendela('utama')}>
                  Ya, kirim
                </button>
              </>
            );
          })()
        ) : (
          <>
            <button type="button" onClick={tutup} disabled={sibuk} className={tombolJendela('sekunder')}>
              Batal
            </button>
            {/* B2: tombolnya menyebut yang benar-benar terjadi — "kirim email" hanya
                kalau aplikasi memang mengirim email ke kandidat. */}
            <button type="button" onClick={() => void minta()} disabled={!bisa} className={tombolJendela('utama')}>
              {labelUtama}
            </button>
          </>
        )}
      </Kaki>
    </Modal>
  );
}
