'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useEffect, useRef, useState } from 'react';
import { MASA_FORMULIR_HARI, PILIHAN_MENIT, periksaTempat, ringkasJatah, type JenisInterview, type SaluranUndangan } from '@/lib/jadwal-massal';
import type { JadwalSesi } from './jadwal-sesi';
import { tulisGagalKirim } from '@/lib/template-kiriman';
import Modal from './Modal';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { Lencana } from './Lencana';
import { SaklarSegmen } from './SaklarSegmen';
import { Bagian, Info, KartuPilih, Kaki, Kepala, Lipat, SebabMati, YangAkanTerjadi } from './PolaJendela';
import { PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';

/**
 * JADWALKAN ULANG interview (9j butir 5, Tahap 6; mockup papan 3, 760px).
 *
 * Jadwal lama tampil DICORET (dengan tanda "Tidak hadir" kalau ada) dan tetap
 * tersimpan di Riwayat (`jadwal_interview_riwayat`, ditulis server di transaksi
 * yang sama dengan jadwal baru — `setJadwalInterview()`). Isian lama sudah
 * terisi; alasan OPSIONAL, ke riwayat, tidak dikirim ke kandidat. Kandidat
 * dikabari lewat saluran pilihan (bawaan: saluran undangan terakhir); penilai
 * menerima email "Perubahan jadwal" dan undangan kalendernya diperbarui (nomor
 * revisi naik — kode yang ada). Penilaian jadwal pertama dibiarkan (benturan 14).
 */
// Pola tampilan 20 November 2026: label biasa, tanpa HURUF KAPITAL kecil-kecil.
const LABEL = 'block text-isi font-medium text-tinta';
const ISIAN =
  'h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-dasar text-tinta outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';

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
  const [bahan, setBahan] = useState<JadwalSesi | null>(null);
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
  const [tanya, setTanya] = useState<{ sisa: number } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const jalanRef = useRef(false);

  useEffect(() => {
    // Pemuatan yang sudah usang (efek dijalankan ulang) tidak boleh menimpa isian.
    let batal = false;
    void (async () => {
      const res = await fetch(`/api/hrd/sessions/${sesiId}/jadwal`).catch(() => null);
      const json = res ? await res.json().catch(() => ({})) : {};
      if (batal) return;
      if (!res?.ok) {
        setGalat(json.message ?? 'Gagal membaca jadwalnya.');
        return;
      }
      const j = json.jadwal as JadwalSesi;
      setBahan(j);
      // Isian lama sudah terisi; ubah bila perlu (mockup papan 3).
      const t = j.tersimpan;
      if (t) {
        setTanggal(t.mulai.slice(0, 10));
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
  const sudahLewat = mulai !== '' && new Date(`${mulai}:00+07:00`).getTime() <= Date.now();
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
        formValidForDays: MASA_FORMULIR_HARI,
        kirim: true,
      }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    jalanRef.current = false;
    setSibuk(false);
    if (!res) return setGalat(PESAN_KONEKSI_SIMPAN);
    if (!res.ok) return setGalat(json.message ?? 'Gagal menyimpan jadwal baru.');
    const teks = `Jadwal baru tersimpan. Jadwal lama masuk Riwayat${tidakHadirOleh ? ' dan tanda tidak hadir dihapus' : ''}.`;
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
  const sebabMati =
    !bahan || sibuk || tanya || bisa
      ? null
      : mulai === ''
        ? 'Isi tanggal dan jam dulu.'
        : sudahLewat
          ? 'Waktunya sudah lewat.'
          : !cekTempat.ok
            ? `Isi ${jenis === 'ONLINE' ? 'link meeting' : 'lokasi'} dulu.`
            : lewatEmail && !bahan.templateEmailSiap
              ? 'Template email interview belum dibuat.'
              : lewatEmail && !bahan.tujuan
                ? 'Kandidat tidak punya alamat email.'
                : null;

  return (
    <Modal tutup={tutup} lebar="kerja" label="Jadwalkan ulang interview" tinggiTetap tahan={sibuk}>
      <Kepala judul="Jadwalkan ulang interview" sub={`${nama} · ${posisi ?? '—'}`} tutup={tutup} />
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-7 py-6">
        {!bahan && !galat && <p className="text-isi text-tinta-redup">Membaca jadwal…</p>}
        {t && (
          <div
            className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 ${
              tidakHadirOleh ? 'border-bata-100 bg-bata-100/40' : 'border-zinc-200 bg-zinc-50'
            }`}
          >
            {tidakHadirOleh && <Lencana nada="bata">Tidak hadir</Lencana>}
            <div className="min-w-0">
              <p className="m-0 break-words text-dasar text-tinta-redup line-through">
                Jadwal lama: {t.mulaiTeks} · {t.jenis === 'ONLINE' ? 'Online' : t.jenis === 'OFFLINE' ? 'Offline' : '—'}
                {t.lokasi ? ` · ${t.lokasi}` : ''}
              </p>
              <p className="m-0 mt-1 text-meta text-tinta-redup">
                {tidakHadirOleh ? `Ditandai tidak hadir oleh ${tidakHadirOleh}. ` : ''}Jadwal lama tetap tersimpan di Riwayat.
              </p>
              {/* B7: menjadwalkan ulang tidak menghapus penilaian yang sudah masuk. */}
              {(bahan?.jumlahPenilaian ?? 0) > 0 && (
                <p className="m-0 mt-1 text-meta text-tinta-redup">
                  {bahan!.jumlahPenilaian} penilai sudah mengisi — penilaiannya tetap tersimpan.
                </p>
              )}
            </div>
          </div>
        )}

        {bahan && (
          <>
            {/* ── 1. JADWAL BARU ── */}
            <Bagian nomor={1} judul="Jadwal baru" inti="Isian lama sudah terisi; ubah yang perlu saja.">
              <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
                <label className="block">
                  <span className={LABEL}>Tanggal</span>
                  <IsianTanggal value={tanggal} onChange={(v) => setTanggal(v)} className={`${ISIAN} mt-1.5`} />
                </label>
                <div>
                  <span className={LABEL}>Jam mulai (WIB)</span>
                  <div className="mt-1.5">
                    <PilihJam nilai={jam} onUbah={setJam} />
                  </div>
                </div>
                <label className="block">
                  <span className={LABEL}>Lama</span>
                  <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${ISIAN} mt-1.5`}>
                    {[...new Set([...PILIHAN_MENIT, menit])].sort((a, b) => a - b).map((m) => (
                      <option key={m} value={m}>
                        {m} menit
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {sudahLewat && <p className="mt-1.5 text-meta text-rose-600">Waktunya sudah lewat.</p>}
              <div className="mt-4 flex flex-wrap items-start gap-3">
                <SaklarSegmen
                  label="Jenis interview"
                  nilai={jenis}
                  onPilih={setJenis}
                  pilihan={[
                    { kunci: 'OFFLINE', teks: 'Offline' },
                    { kunci: 'ONLINE', teks: 'Online' },
                  ]}
                />
                <input
                  value={tempat}
                  onChange={(e) => setTempat(e.target.value)}
                  maxLength={500}
                  aria-label={jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi'}
                  placeholder={jenis === 'ONLINE' ? 'Tempel link meeting' : 'Alamat atau ruangan'}
                  className={`${ISIAN} min-w-0 flex-1`}
                />
              </div>
              {tempat.trim() !== '' && !cekTempat.ok && <p className="mt-1.5 text-meta text-rose-600">{cekTempat.sebab}</p>}
            </Bagian>

            {/* ── 2. PENILAI ── */}
            <Bagian nomor={2} judul="Penilai" inti="Undangan kalender penilai ikut diperbarui.">
              <div className="flex flex-wrap gap-2">
                {penilai.map((u) => (
                  <span key={u.id} className="inline-flex items-center gap-1.5 rounded-full bg-daun-100 px-3 py-1.5 text-isi font-semibold text-daun-800">
                    ✓ {u.nama}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setUbahPenilai(!ubahPenilai)}
                  className="inline-flex items-center rounded-full border border-dashed border-zinc-400 bg-white px-3 py-1.5 text-isi font-semibold text-zinc-700"
                >
                  {ubahPenilai ? 'Selesai mengubah' : '+ Ubah penilai'}
                </button>
              </div>
              {ubahPenilai && (
                <ul className="mt-3 divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                  {bahan.users.map((u) => (
                    <li key={u.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-dasar hover:bg-zinc-50">
                        <input
                          type="checkbox"
                          checked={userIds.includes(u.id)}
                          onChange={(e) => setUserIds(e.target.checked ? [...userIds, u.id] : userIds.filter((x) => x !== u.id))}
                          className="h-4 w-4 accent-brand-600"
                        />
                        <span className="font-medium text-tinta">{u.nama}</span>
                        {u.peran ? <span className="text-tinta-redup">· {u.peran}</span> : null}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <Info>Penilai lain? Tambahkan sebagai user di Pengaturan lowongan.</Info>
            </Bagian>

            {/* ── 3. KABARI KANDIDAT ── */}
            <Bagian nomor={3} judul="Kabari kandidat" inti="Bawaannya saluran undangan terakhir.">
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Kabari kandidat">
                <KartuPilih
                  aktif={saluran === 'EMAIL'}
                  mati={emailMati}
                  onPilih={() => setSaluran('EMAIL')}
                  judul="Email"
                  ket={
                    !bahan.templateEmailSiap
                      ? 'Template email interview belum dibuat.'
                      : !bahan.tujuan
                        ? 'Kandidat tidak punya alamat email.'
                        : '“Perubahan jadwal” dikirim aplikasi.'
                  }
                />
                <KartuPilih
                  aktif={saluran === 'WHATSAPP'}
                  onPilih={() => setSaluran('WHATSAPP')}
                  judul="WhatsApp"
                  ket="Anda mengirim pesannya dari antrean."
                />
                <KartuPilih
                  aktif={saluran === 'LUAR'}
                  onPilih={() => setSaluran('LUAR')}
                  judul="Sudah dikabari di luar aplikasi"
                  ket="Misalnya lewat telepon."
                />
              </div>
              {saluran === 'LUAR' && (
                <label className="mt-3 block">
                  <span className={LABEL}>
                    Bagaimana kandidat dikabari? <span className="font-normal text-tinta-redup">(boleh kosong)</span>
                  </span>
                  <input
                    value={keteranganLuar}
                    onChange={(e) => setKeteranganLuar(e.target.value)}
                    maxLength={200}
                    placeholder="mis. ditelepon 5/11 pukul 10.15"
                    className={`${ISIAN} mt-1.5`}
                  />
                </label>
              )}
              <Lipat ringkas="Tambah alasan menjadwalkan ulang (opsional)" terbuka={alasan !== ''}>
                <input
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  maxLength={500}
                  aria-label="Alasan menjadwalkan ulang"
                  placeholder="mis. Kandidat tidak hadir, minta dijadwalkan ulang lewat telepon."
                  className={ISIAN}
                />
                <Info>Tercatat di Riwayat. Tidak dikirim ke kandidat.</Info>
              </Lipat>
            </Bagian>

            {/* ── YANG AKAN TERJADI ── */}
            <YangAkanTerjadi>
              <li>✓ Jadwal baru disimpan; jadwal lama masuk Riwayat{tidakHadirOleh ? ' dan tanda tidak hadir dihapus' : ''}.</li>
              {saluran === 'EMAIL' && (
                <li className="break-words">
                  ✉ {nama} (kandidat) <span className="break-all text-tinta-redup">{bahan.tujuan ?? '—'}</span> · email
                  “Perubahan jadwal interview”.
                </li>
              )}
              {saluran === 'WHATSAPP' && <li>💬 Pesan perubahan jadwal masuk antrean WhatsApp — Anda yang menekan kirim.</li>}
              {saluran === 'LUAR' && <li>💬 Link formulir data diri masuk antrean WhatsApp (bagi yang belum mengisi).</li>}
              {penilai.length > 0 && (
                <li className="break-words">
                  ✉ {penilai.length} penilai ({penilai.map((u) => u.nama).join(', ')}) · email “Perubahan jadwal” +
                  undangan kalender diperbarui.
                </li>
              )}
              {/* Surat internal selalu ikut ke alamat pengirim aplikasi
                  (`penerimaInternalInterview()`). */}
              <li>✉ Salinan untuk HRD: kotak surat pengirim aplikasi menerima pemberitahuan + undangan kalender yang diperbarui.</li>
            </YangAkanTerjadi>
          </>
        )}
      </div>
      <Kaki>
        {galat && <p className="mr-auto max-w-[60%] text-meta text-rose-700">{galat}</p>}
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
                <button type="button" disabled={!r.boleh || sibuk} onClick={() => void simpan()} className={kelasTombol('utama', 'jendela')}>
                  Ya, lanjutkan
                </button>
              </>
            );
          })()
        ) : (
          <>
            <button type="button" onClick={tutup} disabled={sibuk} className={kelasTombol('sekunder', 'jendela')}>
              Batal
            </button>
            <button type="button" onClick={() => void minta()} disabled={!bisa} className={kelasTombol('utama', 'jendela')}>
              {/* B2: tombolnya menyebut yang benar-benar terjadi — "kabari kandidat"
                  hanya kalau aplikasi memang mengirim email ke kandidat. */}
              {sibuk
                ? 'Menyimpan…'
                : saluran === 'EMAIL'
                  ? `Simpan & kabari kandidat + ${penilai.length} penilai`
                  : saluran === 'WHATSAPP'
                    ? `Simpan${penilai.length > 0 ? ` & kirim ke ${penilai.length} penilai` : ''} & buka antrean WhatsApp`
                    : penilai.length > 0
                      ? `Simpan jadwal & kirim ke ${penilai.length} penilai`
                      : 'Simpan jadwal'}
            </button>
          </>
        )}
      </Kaki>
    </Modal>
  );
}
