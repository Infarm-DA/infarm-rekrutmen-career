'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { bacaNomor } from '@/lib/whatsapp';
import type { UserJadwal } from '@/lib/jadwal-bahan';
import { KepalaModal } from './Modal';
import KonfirmasiKirim from './KonfirmasiKirim';
import PanelWaInterview from './PanelWaInterview';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { Pilihan } from './Pilihan';
import { SaklarSegmen } from './SaklarSegmen';
import { IconGembok } from './Icons';
import { Lencana } from './Lencana';

/**
 * "Atur jadwal & kirim" — SATU jendela untuk semua kandidat di tab Interview
 * (26 Oktober 2026), menggantikan juga "Jadwalkan interview" (kandidat tanpa
 * sesi, lowongan tanpa psikotes).
 *
 * | | Sudah punya sesi | Belum punya sesi |
 * |---|---|---|
 * | Bahan | `GET …/sessions/[id]/jadwal` | `GET …/lamaran/[id]/interview` |
 * | Simpan | `SCHEDULE_INTERVIEW` (route sesi) | `INTERVIEW_LANGSUNG` (sesi tanpa tes dibuat) |
 *
 * Bentuk bahannya SAMA (`JadwalSesi`); `sesiId` null yang membedakan. Tidak ada
 * jalan tulis baru — dua jalur yang sudah ada, masing-masing menjaga aturannya
 * sendiri (revisi kalender, riwayat tahap, sesi tanpa tes).
 *
 * Yang dibawa dari "Jadwalkan interview": daftar user lowongan sebagai kotak
 * centang (bawaan "ikut interview"), kotak nomor WA kandidat yang ikut
 * tersimpan, penegasan yang menyebut SETIAP penerima email, dan panel WhatsApp
 * di jendela yang sama sesudah disimpan.
 *
 * Saklar Email | WhatsApp | Tidak dikabari HANYA untuk KANDIDAT, bawaannya
 * WhatsApp. Pewawancara & user selalu diundang lewat EMAIL mengikuti centang,
 * termasuk saat "Tidak dikabari". Email kandidat MATI selama template email
 * interview belum disimpan — server menolaknya juga.
 */

type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' | 'JATAH' };

export type JadwalSesi = {
  /** null = kandidat belum punya sesi; menyimpan membuat sesi tanpa tes. */
  sesiId: string | null;
  lamaranId: string | null;
  nama: string;
  tujuan: string | null;
  posisi: string | null;
  bolehDijadwalkan: boolean;
  /** Sebab tidak boleh dijadwalkan, kalau bukan karena keputusan tes. */
  alasanTidakBoleh?: string | null;
  smtpSiap: boolean;
  templateEmailSiap: boolean;
  bisaKirimForm: boolean;
  /** Tautan form kandidat terakhir. `null` = belum pernah diterbitkan. */
  formSebelumnya: { status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA'; expiresAt: string } | null;
  users: UserJadwal[];
  tamuLain: string[];
  telepon: string | null;
  /** Nomor dari formulir kandidat — kotaknya dikunci. */
  teleponDariProfil: boolean;
  tersimpan: {
    mulai: string;
    mulaiTeks: string;
    menit: number;
    lokasi: string | null;
    pewawancara: string | null;
    catatan: string | null;
    tamu: string[];
    terkirimPada: string | null;
  } | null;
};

const DURASI = [30, 45, 60, 90, 120] as const;

const judulKecil = 'text-label font-semibold uppercase tracking-label text-soil';
const labelIsian = 'block text-label font-semibold uppercase tracking-label text-soil';
const kotak =
  'mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-isi outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';

export default function JadwalInterview({
  jadwal,
  tutup,
  selesai,
  segarkan,
  peringatan,
}: {
  /** Peringatan di awal isi — mis. "cek nama" (26 Oktober 2026). */
  peringatan?: React.ReactNode;
  jadwal: JadwalSesi;
  tutup: () => void;
  /** Dipanggil saat jendelanya selesai dipakai; pemanggil menyegarkan & menutup. */
  selesai: (kabar: string) => void;
  /** Menyegarkan daftar tanpa menutup — sesudah disimpan, selagi panel WA terbuka. */
  segarkan?: () => void;
}) {
  const t = jadwal.tersimpan;
  const [mulai, setMulai] = useState(t?.mulai ?? '');
  const [menit, setMenit] = useState<number>(t?.menit ?? 60);
  const [lokasi, setLokasi] = useState(t?.lokasi ?? '');
  const [pewawancara, setPewawancara] = useState(t?.pewawancara ?? '');
  const [catatan, setCatatan] = useState(t?.catatan ?? '');
  const [userIds, setUserIds] = useState<string[]>(jadwal.users.filter((u) => u.dicentang).map((u) => u.id));
  const [tamu, setTamu] = useState(jadwal.tamuLain.join(', '));
  const [telepon, setTelepon] = useState(jadwal.telepon ?? '');
  /**
   * Kabari KANDIDAT lewat — bawaannya WhatsApp (keputusan HRD 26 Oktober 2026:
   * kandidat biasanya diundang lewat WhatsApp). Email mati selama template
   * email interview belum disimpan.
   */
  const [kabar, setKabar] = useState<'EMAIL' | 'WHATSAPP' | 'LUAR'>('WHATSAPP');
  /**
   * Lembar Kandidat (Oktober 2026): "Tidak dikabari" diganti "Sudah dikabari di
   * luar aplikasi" — keterangannya WAJIB, dan formulir tetap dikirim lewat
   * saluran yang dipilih di sini. Menyimpan tanpa mengirim apa pun pindah ke
   * tombol "Simpan jadwalnya saja" (keputusan HRD T8).
   */
  const [keteranganLuar, setKeteranganLuar] = useState('');
  const [formLewat, setFormLewat] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  const kandidatEmail = kabar === 'EMAIL' || (kabar === 'LUAR' && formLewat === 'EMAIL');
  const lewatWa = kabar === 'WHATSAPP' || (kabar === 'LUAR' && formLewat === 'WHATSAPP');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tanyaKirim, setTanyaKirim] = useState(false);
  /** Sesudah disimpan lewat WhatsApp: panel WA menggantikan formulirnya. */
  const [waSesi, setWaSesi] = useState<{ sesiId: string; kabar: string } | null>(null);

  /**
   * Form kandidat ikut atau tidak (29 Agustus 2026). Dicentang lebih dulu kalau
   * kandidatnya belum pernah menerimanya; kalau sudah pernah, TIDAK — yang baru
   * mematikan tautan lama.
   */
  // Lembar Kandidat: formulir data diri SELALU ikut, lewat saluran apa pun.
  // Yang sudah diisi tidak dikirim ulang; yang belum memakai tautan yang sama.
  const [formHari, setFormHari] = useState(14);
  const formSudahDijawab = jadwal.formSebelumnya !== null && jadwal.formSebelumnya.status !== 'MENUNGGU';
  const formIkut = jadwal.bisaKirimForm && !formSudahDijawab;

  const daftarTamu = tamu
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const tamuSalah = daftarTamu.filter((x) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  const userDipilih = jadwal.users.filter((u) => userIds.includes(u.id));

  // Kotak isian browser memberi waktu tanpa zona; dibaca sebagai WIB, sama
  // seperti server (`bacaWaktuWib`).
  const sudahLewat = mulai !== '' && new Date(`${mulai}:00+07:00`).getTime() <= Date.now();
  const emailMati = !jadwal.templateEmailSiap || !jadwal.tujuan;
  const bisaSimpan =
    jadwal.bolehDijadwalkan &&
    mulai.length === 16 &&
    !sudahLewat &&
    tamuSalah.length === 0 &&
    !(kandidatEmail && emailMati) &&
    !(kabar === 'LUAR' && keteranganLuar.trim() === '') &&
    !sibuk;
  // "Simpan jadwalnya saja" tidak mengirim apa pun, jadi saluran tidak ikut dinilai.
  const bisaSimpanSaja =
    jadwal.bolehDijadwalkan && mulai.length === 16 && !sudahLewat && tamuSalah.length === 0 && !sibuk;
  const nomorBaca = telepon.trim() ? bacaNomor(telepon) : null;

  /** Setiap penerima email, disebut sebelum berangkat. */
  const penerima = [
    ...userDipilih.map((u) => ({ nama: `${u.nama}${u.peran ? ` · ${u.peran}` : ''} (user)`, email: u.email })),
    ...daftarTamu
      .filter((e) => !userDipilih.some((u) => u.email.toLowerCase() === e.toLowerCase()))
      .map((e) => ({ nama: 'Pewawancara / tamu', email: e })),
    ...(kandidatEmail ? [{ nama: `${jadwal.nama} (kandidat)`, email: jadwal.tujuan }] : []),
  ];

  function mintaSimpan() {
    setError(null);
    if (penerima.length === 0) {
      void simpan();
      return;
    }
    setTanyaKirim(true);
  }

  // Klik ganda (BUG-001): `sibuk` baru mematikan tombol di render berikutnya;
  // ref ini berlaku seketika. Server tetap yang menjaga (penautan bersyarat).
  const jalanRef = useRef(false);

  async function simpan(simpanSaja = false) {
    if (jalanRef.current) return;
    jalanRef.current = true;
    setSibuk(true);
    setError(null);
    const tamuSemua = [...new Set([...userDipilih.map((u) => u.email), ...daftarTamu].map((e) => e.toLowerCase().trim()))];
    const umum = {
      mulai,
      menit,
      lokasi: lokasi.trim() || undefined,
      pewawancara: pewawancara.trim() || undefined,
      catatan: catatan.trim() || undefined,
      kabar: simpanSaja ? 'SIMPAN' : kabar,
      ...(kabar === 'LUAR' && !simpanSaja ? { keteranganLuar: keteranganLuar.trim(), formLewat } : {}),
      sertakanForm: true,
      formValidForDays: formHari,
      ...(jadwal.teleponDariProfil ? {} : { telepon: telepon.trim() }),
    };
    const res = jadwal.sesiId
      ? await fetch(`/api/hrd/sessions/${jadwal.sesiId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'SCHEDULE_INTERVIEW', ...umum, tamu: tamuSemua, kirim: true }),
        }).catch(() => null)
      : await fetch(`/api/hrd/lamaran/${jadwal.lamaranId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'INTERVIEW_LANGSUNG',
            ...umum,
            lokasi: lokasi.trim(),
            pewawancara: pewawancara.trim(),
            catatan: catatan.trim(),
            userIds,
            tamu: daftarTamu.filter((e) => !userDipilih.some((u) => u.email.toLowerCase() === e.toLowerCase())),
          }),
        }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) ?? {};
    jalanRef.current = false;
    setSibuk(false);
    if (!res?.ok) {
      setError(json.message ?? 'Gagal menyimpan jadwal.');
      return;
    }

    const sesiId: string = jadwal.sesiId ?? json.sessionId;
    // Jadwal TETAP tersimpan walau undangannya gagal terkirim — kabarnya
    // mengatakan itu apa adanya.
    const email = json.email as HasilKirim | undefined;
    const internal = penerima.length - (kandidatEmail ? 1 : 0);
    const keUser =
      (json.emailInternal as HasilKirim | undefined | null)?.terkirim === false && json.emailInternal.sebab === 'JATAH'
        ? ` Surat ke ${internal} pewawancara/user tertahan: jatah email habis — tersimpan di Surat belum terkirim.`
        : internal > 0
        ? ` Undangan email untuk ${internal} pewawancara/user ikut dikirim, beserta Lembar Kandidat masing-masing.`
        : '';
    if (simpanSaja) {
      selesai('Jadwal tersimpan. Belum ada yang dikirim — kandidat dan pewawancara belum dikabari.');
      return;
    }
    const teks =
      lewatWa
        ? `Jadwal tersimpan.${keUser} Kirim pesan WhatsApp beserta tautan formulir ke kandidat dari panel ini.`
          : jadwal.sesiId && !email
            ? 'Jadwal tersimpan, tetapi email ke kandidat TIDAK dikirim (jatah email per jam habis atau alamatnya kosong). Kabari kandidat sendiri.'
            : email && !email.terkirim
              ? email.sebab === 'JATAH'
                ? `Jadwal tersimpan. ${email.alasan} Tersimpan di Surat belum terkirim.`
                : `Jadwal tersimpan, tetapi undangannya tidak terkirim: ${email.alasan} Kabari kandidat sendiri.`
              : `Jadwal tersimpan dan undangannya terkirim ke kandidat.${formIkut ? ' Form kandidat ikut di dalamnya.' : ''}${keUser}`;
    if (lewatWa && sesiId) {
      setWaSesi({ sesiId, kabar: teks });
      segarkan?.();
      return;
    }
    selesai(teks);
  }

  if (waSesi) {
    return (
      <>
        <KepalaModal judul="Kirim undangan ke kandidat lewat WhatsApp" tutup={() => selesai(waSesi.kabar)} keterangan={jadwal.nama} />
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
          <p className="rounded-xl bg-brand-50 p-3 text-isi text-brand-800">{waSesi.kabar}</p>
          <PanelWaInterview sessionId={waSesi.sesiId} />
        </div>
        <div className="shrink-0 border-t border-zinc-100 bg-zinc-50 px-6 py-4 text-right">
          <button type="button" onClick={() => selesai(waSesi.kabar)} className={kelasTombol('sekunder', 'sedang')}>
            Tutup
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <KepalaModal
        judul={t ? 'Ubah jadwal interview' : 'Atur jadwal interview'}
        tutup={tutup}
        keterangan={`${jadwal.nama} · ${[jadwal.posisi, jadwal.tujuan].filter(Boolean).join(' · ') || '—'}${
          jadwal.sesiId ? '' : ' · tanpa psikotes'
        }`}
      />

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
        {peringatan}
        {!jadwal.bolehDijadwalkan && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            {jadwal.alasanTidakBoleh ?? (
              <>
                Kandidat ini belum diputuskan lanjut interview, jadi jadwalnya belum bisa dibuat. Putuskan dulu lewat{' '}
                <strong>Tinjau hasil</strong>.
              </>
            )}
          </p>
        )}

        {t && (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
            <strong>Sudah dijadwalkan:</strong> {t.mulaiTeks} · {t.menit} menit.{' '}
            {t.terkirimPada ? 'Undangannya sudah terkirim.' : 'Undangannya belum pernah dikirim.'}
          </p>
        )}

        {!jadwal.smtpSiap && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            Pengaturan pengiriman email belum diisi, jadi undangan email tidak akan terkirim. Jadwalnya tetap
            tersimpan.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelIsian} htmlFor="jadwal-tanggal">
              Mulai (WIB)
            </label>
            {/* Tanggal dan jam DIPISAH (23 September 2026): bagian jam kotak
                `datetime-local` menampilkan AM/PM mengikuti bahasa perangkat. */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="jadwal-tanggal"
                aria-label="Tanggal interview"
                type="date"
                value={mulai.slice(0, 10)}
                onChange={(e) => setMulai(e.target.value ? `${e.target.value}T${mulai.slice(11, 16) || '09:00'}` : '')}
                className={KELAS_ISIAN}
              />
              <PilihJam
                nilai={mulai.slice(11, 16)}
                onUbah={(j) => setMulai(j && mulai.slice(0, 10) ? `${mulai.slice(0, 10)}T${j}` : '')}
              />
            </div>
            {sudahLewat && (
              <span className="mt-1 block text-meta text-rose-600">
                Waktunya sudah lewat. Undangan untuk waktu yang sudah lewat tidak muncul di kalender siapa pun.
              </span>
            )}
          </div>
          <div>
            <label className={labelIsian} htmlFor="jadwal-menit">
              Lama
            </label>
            <Pilihan id="jadwal-menit" value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={kotak}>
              {[...new Set([...DURASI, menit])].sort((a, b) => a - b).map((d) => (
                <option key={d} value={d}>
                  {d} menit
                </option>
              ))}
            </Pilihan>
          </div>
        </div>

        <div>
          <label className={labelIsian} htmlFor="jadwal-lokasi">
            Tempat atau tautan rapat
          </label>
          <input
            id="jadwal-lokasi"
            value={lokasi}
            onChange={(e) => setLokasi(e.target.value)}
            maxLength={500}
            placeholder="mis. Kantor Infarm lt. 3, atau https://meet.google.com/…"
            className={kotak}
          />
          <span className="mt-1 block text-meta text-tinta-redup">
            Tautan rapatnya dibuat sendiri lalu ditempel di sini; aplikasi tidak membuatkannya.
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelIsian} htmlFor="jadwal-pewawancara">
              Nama pewawancara
            </label>
            <input
              id="jadwal-pewawancara"
              value={pewawancara}
              onChange={(e) => setPewawancara(e.target.value)}
              maxLength={200}
              className={kotak}
            />
            <span className="mt-1 block text-meta text-tinta-redup">Hanya di email untuk user; tidak ke kandidat.</span>
          </div>
          <div>
            <label className={labelIsian} htmlFor="jadwal-catatan">
              Catatan untuk kandidat (boleh kosong)
            </label>
            <textarea
              id="jadwal-catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="mis. bawa KTP asli dan ijazah terakhir"
              className={kotak}
            />
          </div>
        </div>

        {/* ---------------------------------- PEWAWANCARA & USER — selalu email */}
        <fieldset className="rounded-xl border border-zinc-200 p-3">
          <legend className={`${judulKecil} px-1`}>Undangan email ke pewawancara & user</legend>
          {jadwal.users.length === 0 ? (
            <p className="text-meta text-tinta-redup">
              Lowongan ini belum punya user. Tambahkan di Pengaturan lowongan → Rincian.
            </p>
          ) : (
            <ul className="space-y-1">
              {jadwal.users.map((u) => (
                <li key={u.id}>
                  <label className="flex items-center gap-2 text-isi text-zinc-700">
                    <input
                      type="checkbox"
                      checked={userIds.includes(u.id)}
                      onChange={(e) =>
                        setUserIds((ids) => (e.target.checked ? [...ids, u.id] : ids.filter((x) => x !== u.id)))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>
                      {u.nama}
                      {u.peran ? ` · ${u.peran}` : ''} <span className="text-meta text-tinta-redup">{u.email}</span>
                    </span>
                    {userIds.includes(u.id) && <Lencana nada="hijau">penilai · menerima Lembar Kandidat</Lencana>}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <label className="mt-2 block">
            <span className="text-meta text-zinc-600">Email lain (dipisah koma)</span>
            <input value={tamu} onChange={(e) => setTamu(e.target.value)} className={kotak} placeholder="opsional" />
          </label>
          {tamuSalah.length > 0 && (
            <span className="mt-1 block text-meta text-rose-600">Bukan alamat email: {tamuSalah.join(', ')}</span>
          )}
          <p className="mt-2 text-meta text-tinta-redup">
            Yang dicentang SELALU menerima undangan email beserta berkas kalender, dan tautan Lembar Kandidat
            miliknya sendiri. Email lain hanya menerima undangan &amp; kalender — tanpa Lembar Kandidat.
          </p>
        </fieldset>

        {/* ------------------------------------------------------- KANDIDAT */}
        <fieldset className="rounded-xl border border-zinc-200 p-3">
          <legend className={`${judulKecil} px-1`}>Kandidat</legend>
          <label className="block">
            <span className="text-meta text-zinc-600">Nomor WhatsApp kandidat</span>
            <input
              value={telepon}
              onChange={(e) => setTelepon(e.target.value)}
              disabled={jadwal.teleponDariProfil}
              placeholder="08…"
              className={`${kotak} disabled:bg-zinc-50 disabled:text-zinc-500`}
            />
          </label>
          {jadwal.teleponDariProfil ? (
            <span className="mt-1 block text-meta text-tinta-redup">
              Dari formulir kandidat — nomor inilah yang dipakai pesan WhatsApp.
            </span>
          ) : nomorBaca === null ? (
            <span className="mt-1 block text-meta text-amber-700">
              Nomor kosong — jadwal tetap tersimpan, tapi pesan WhatsApp baru bisa dibuka setelah nomornya diisi.
            </span>
          ) : nomorBaca.ok ? (
            <span className="mt-1 block text-meta text-brand-800">
              Terbaca sebagai <strong>{nomorBaca.tampil}</strong>.
            </span>
          ) : (
            <span className="mt-1 block text-meta text-amber-700">{nomorBaca.alasan}</span>
          )}

          <p className={`${judulKecil} mt-3`}>Kabari kandidat lewat</p>
          <div className="mt-1.5">
            <SaklarSegmen
              label="Kabari kandidat lewat"
              nilai={kabar}
              onPilih={setKabar}
              pilihan={[
                {
                  kunci: 'EMAIL',
                  teks: 'Email',
                  mati: emailMati,
                  title: !jadwal.templateEmailSiap
                    ? 'Template email interview belum dibuat'
                    : !jadwal.tujuan
                      ? 'Kandidat tidak punya alamat email'
                      : undefined,
                },
                { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                { kunci: 'LUAR', teks: 'Sudah dikabari di luar aplikasi' },
              ]}
            />
          </div>
          {!jadwal.templateEmailSiap && (
            <p className="mt-1.5 text-meta text-amber-800">
              Template email interview belum dibuat —{' '}
              <Link href="/hrd/template-pesan?tab=interview" className="font-semibold underline">
                buat di Template pesan → Undangan interview
              </Link>
              .
            </p>
          )}
          <p className="mt-1.5 text-meta text-tinta-redup">
            {kabar === 'EMAIL'
              ? `Email ke ${jadwal.tujuan} dari template undangan interview — tercatat terkirim atau gagal.`
              : kabar === 'WHATSAPP'
                ? 'Panel WhatsApp terbuka di jendela ini sesudah disimpan — Anda yang menekan kirim. Tidak ada catatan terkirim; tautan formulir ikut di pesan lewat {{link_formulir}}.'
                : 'Kandidat sudah tahu jadwalnya. Tautan formulir tetap dikirim lewat saluran di bawah.'}
          </p>

          {kabar === 'LUAR' && (
            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="text-meta text-zinc-600">
                  Bagaimana kandidat dikabari? <span className="text-rose-600">*</span>
                </span>
                <input
                  value={keteranganLuar}
                  onChange={(e) => setKeteranganLuar(e.target.value)}
                  maxLength={200}
                  placeholder="mis. ditelepon 27/10 pukul 10.15"
                  className={kotak}
                />
                <span className="mt-1 block text-meta text-tinta-redup">
                  Wajib — tercatat di riwayat kandidat apa adanya.
                </span>
              </label>
              <div>
                <p className="text-meta text-zinc-600">Kirim tautan formulir lewat</p>
                <div className="mt-1.5">
                  <SaklarSegmen
                    label="Kirim tautan formulir lewat"
                    nilai={formLewat}
                    onPilih={setFormLewat}
                    pilihan={[
                      { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                      { kunci: 'EMAIL', teks: 'Email', mati: emailMati },
                    ]}
                  />
                </div>
                <p className="mt-1.5 text-meta text-tinta-redup">
                  Pesannya template undangan interview yang sama — jadwal tertulis beserta tautan formulir.
                  {formLewat === 'WHATSAPP' ? ' Panel WhatsApp terbuka sesudah disimpan.' : ''}
                </p>
              </div>
            </div>
          )}

          {/* Formulir data diri SELALU ikut — baris terkunci, pola "wajib ada" di jendela kirim psikotes. */}
          {jadwal.bisaKirimForm && (
            <div className="mt-3 flex items-start gap-2 rounded-md bg-zinc-100 px-2.5 py-1.5 text-isi text-zinc-600">
              <IconGembok className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-auto">
                {formSudahDijawab ? (
                  <>
                    Formulir data diri <strong>sudah diisi</strong> kandidat — tidak dikirim ulang.
                  </>
                ) : jadwal.formSebelumnya ? (
                  <>Formulir data diri ikut — tautan yang sama dengan kiriman sebelumnya (belum diisi).</>
                ) : (
                  <>
                    Formulir data diri ikut{kandidatEmail ? ' di tempat {{rincian}}' : ''} — bisa diisi selama{' '}
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={formHari}
                      onChange={(e) => setFormHari(Number(e.target.value))}
                      className={`${KELAS_ISIAN} inline-block w-16 py-0.5`}
                    />{' '}
                    hari sejak dikirim.
                  </>
                )}
              </span>
              <span className="text-label font-semibold uppercase tracking-label text-soil">selalu ikut</span>
            </div>
          )}
        </fieldset>
      </div>

      <div className="shrink-0 border-t border-zinc-100 bg-zinc-50 px-6 py-4">
        {error && (
          <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button onClick={tutup} disabled={sibuk} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button
            onClick={() => void simpan(true)}
            disabled={!bisaSimpanSaja}
            title="Menyimpan jadwal tanpa mengirim apa pun ke kandidat maupun pewawancara"
            className={kelasTombol('sekunder', 'sedang')}
          >
            Simpan jadwalnya saja
          </button>
          <button onClick={mintaSimpan} disabled={!bisaSimpan} className={kelasTombol('utama', 'sedang')}>
            {sibuk
              ? 'Menyimpan…'
              : lewatWa
                ? 'Simpan & buka WhatsApp'
                : formIkut
                  ? 'Simpan & kirim undangan + form'
                  : 'Simpan & kirim undangan'}
          </button>
        </div>
      </div>

      {tanyaKirim && (
        <KonfirmasiKirim
          judul={t ? 'Simpan perubahan & kirim undangan?' : 'Simpan jadwal & kirim undangan?'}
          jenisSurat={formIkut ? 'undangan interview beserta tautan form kandidat' : 'undangan interview'}
          penerima={penerima}
          sedang={sibuk}
          labelLanjut="Ya, simpan & kirim"
          catatan={
            <>
              Jadwalnya <strong>{mulai.replace('T', ' ')} WIB</strong>, {menit} menit
              {lokasi.trim() ? ` · ${lokasi.trim()}` : ''}.
              {!kandidatEmail && ' Kandidat TIDAK menerima email — dikabari lewat WhatsApp.'}
            </>
          }
          onBatal={() => setTanyaKirim(false)}
          onLanjut={() => {
            setTanyaKirim(false);
            void simpan();
          }}
        />
      )}
    </>
  );
}
