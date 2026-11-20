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
import { Kaki, Kepala } from './JendelaJadwal';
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
const LABEL = 'block text-label font-semibold uppercase tracking-label text-soil-700';
const KARTU = 'rounded-xl border border-zinc-200 bg-white p-[18px]';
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

  return (
    <Modal tutup={tutup} lebar="ulang" label="Jadwalkan ulang interview" tinggiTetap tahan={sibuk}>
      <Kepala judul="Jadwalkan ulang interview" sub={`${nama} · ${posisi ?? '—'}`} tutup={tutup} />
      <div className="min-h-0 flex-1 space-y-[18px] overflow-y-auto px-7 py-5">
        {!bahan && !galat && <p className="text-isi text-tinta-redup">Membaca jadwal…</p>}
        {t && (
          <div
            className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 ${
              tidakHadirOleh ? 'border-bata-100 bg-bata-100/40' : 'border-zinc-200 bg-zinc-50'
            }`}
          >
            {tidakHadirOleh && <Lencana nada="bata">Tidak hadir</Lencana>}
            <div className="min-w-0">
              <p className="m-0 text-dasar text-tinta-redup line-through">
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
            <section className={KARTU}>
              <p className={LABEL}>Jadwal baru</p>
              <div className="mt-3.5 grid gap-3.5 sm:grid-cols-3">
                <label className="block">
                  <span className={LABEL}>Tanggal</span>
                  <IsianTanggal value={tanggal} onChange={(v) => setTanggal(v)} className={`${ISIAN} mt-2`} />
                </label>
                <div>
                  <span className={LABEL}>Jam (WIB)</span>
                  <div className="mt-2">
                    <PilihJam nilai={jam} onUbah={setJam} />
                  </div>
                </div>
                <label className="block">
                  <span className={LABEL}>Lama</span>
                  <select value={menit} onChange={(e) => setMenit(Number(e.target.value))} className={`${ISIAN} mt-2`}>
                    {[...new Set([...PILIHAN_MENIT, menit])].sort((a, b) => a - b).map((m) => (
                      <option key={m} value={m}>
                        {m} menit
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {sudahLewat && <p className="mt-1.5 text-meta text-rose-600">Waktunya sudah lewat.</p>}
              <div className="mt-[18px]">
                <span className={LABEL}>Jenis interview</span>
                <div className="mt-2">
                  <SaklarSegmen
                    label="Jenis interview"
                    nilai={jenis}
                    onPilih={setJenis}
                    pilihan={[
                      { kunci: 'OFFLINE', teks: 'Offline' },
                      { kunci: 'ONLINE', teks: 'Online' },
                    ]}
                  />
                </div>
              </div>
              <label className="mt-[18px] block">
                <span className={LABEL}>{jenis === 'ONLINE' ? 'Link meeting' : 'Lokasi'}</span>
                <input value={tempat} onChange={(e) => setTempat(e.target.value)} maxLength={500} className={`${ISIAN} mt-2`} />
                <span className="mt-1.5 block text-meta text-tinta-redup">Isian lama sudah terisi; ubah bila perlu.</span>
                {tempat.trim() !== '' && !cekTempat.ok && <span className="mt-1 block text-meta text-rose-600">{cekTempat.sebab}</span>}
              </label>
            </section>

            <section className={KARTU}>
              <p className={LABEL}>Penilai</p>
              <div className="mt-3 flex flex-wrap gap-2">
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
                <ul className="mt-3 space-y-1.5">
                  {bahan.users.map((u) => (
                    <li key={u.id}>
                      <label className="flex items-center gap-2.5 text-dasar">
                        <input
                          type="checkbox"
                          checked={userIds.includes(u.id)}
                          onChange={(e) => setUserIds(e.target.checked ? [...userIds, u.id] : userIds.filter((x) => x !== u.id))}
                          className="h-4 w-4 accent-brand-600"
                        />
                        <strong>{u.nama}</strong>
                        {u.peran ? <span className="text-tinta-redup">· {u.peran}</span> : null}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2.5 text-meta text-tinta-redup">
                Penilai menerima email “Perubahan jadwal” dan undangan kalendernya diperbarui otomatis.
              </p>
              <p className="mt-1 text-meta text-tinta-redup">Penilai lain? Tambahkan sebagai user di Pengaturan lowongan.</p>
            </section>

            <section className={KARTU}>
              <p className={LABEL}>Alasan (opsional)</p>
              <input
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                maxLength={500}
                placeholder="mis. Kandidat tidak hadir, minta dijadwalkan ulang lewat telepon."
                className={`${ISIAN} mt-3`}
              />
              <p className="mt-1.5 text-meta text-tinta-redup">Tercatat di Riwayat. Tidak dikirim ke kandidat.</p>
            </section>

            <section className={KARTU}>
              <p className={LABEL}>Kabari kandidat lewat</p>
              <div className="mt-3">
                <SaklarSegmen
                  label="Kabari kandidat lewat"
                  nilai={saluran}
                  onPilih={setSaluran}
                  pilihan={[
                    { kunci: 'EMAIL', teks: 'Email', mati: emailMati },
                    { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                    { kunci: 'LUAR', teks: 'Sudah dikabari di luar aplikasi' },
                  ]}
                />
              </div>
              <p className="mt-2 text-meta text-tinta-redup">
                {saluran === 'EMAIL'
                  ? `Email “Perubahan jadwal interview” dikirim ke ${bahan.tujuan ?? '—'} dan tercatat.`
                  : saluran === 'WHATSAPP'
                    ? 'Sesudah disimpan, pesannya masuk antrean WhatsApp. Anda yang menekan kirim.'
                    : 'Kandidat sudah tahu jadwal barunya.'}
              </p>
              {saluran === 'LUAR' && (
                <input
                  value={keteranganLuar}
                  onChange={(e) => setKeteranganLuar(e.target.value)}
                  maxLength={200}
                  placeholder="Bagaimana kandidat dikabari? (boleh kosong) mis. ditelepon 5/11 pukul 10.15"
                  className={`${ISIAN} mt-3`}
                />
              )}
            </section>
          </>
        )}
      </div>
      <Kaki>
        {galat && <p className="mr-auto max-w-[60%] text-meta text-rose-700">{galat}</p>}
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
