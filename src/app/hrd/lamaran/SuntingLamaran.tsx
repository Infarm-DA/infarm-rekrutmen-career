'use client';

import { tombolJendela, KELAS_ISIAN_JENDELA, KELAS_AREA_JENDELA } from '../_ui/PolaJendela';
import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useState } from 'react';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';
import { fetchAman } from '@/lib/fetch-aman';
import { bacaNomor } from '@/lib/whatsapp';
import { sebutanLowongan } from '@/lib/lowongan';
import { opsiLowongan, tandaPilihanDitutup } from '@/lib/lowongan-pilihan';
import { LABEL_SUMBER, SUMBER_PILIHAN, perluKeterangan, type SumberPilihan } from '@/lib/sumber-lamaran';
import { periksaSunting } from '@/lib/lamaran-sunting';
import type { LamaranItem, LowonganPilihan } from './LamaranList';
import { kelasTombol } from '../_ui/Tombol';
import { KakiModal } from '../_ui/Modal';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

/**
 * Membetulkan data lamaran yang salah ketik (7 September 2026, permintaan HRD).
 *
 * Sebelum ini tidak ada cara membetulkan apa pun — satu-satunya jalan mencatat
 * lamaran BARU, yang meninggalkan dua baris untuk satu orang di dua tab berbeda
 * dan dua-duanya kelihatan benar.
 *
 * Isinya TIDAK dibaca dari server: seluruh bidang yang bisa disunting sudah ikut
 * termuat bersama daftarnya, jadi formulir ini terisi seketika. Route baca kedua
 * cuma menambah satu jalan yang bisa menyimpang dari daftarnya.
 *
 * Aturannya `periksaSunting()` — fungsi yang SAMA dengan yang dipakai server.
 * Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang, dan
 * penyimpangannya muncul sebagai "sudah saya betulkan kok ditolak".
 */
export function SuntingLamaran({
  lamaran,
  lowongan,
  batal,
  selesai,
  teleponUsulan = null,
  namaUsulan = null,
  admin = false,
}: {
  lamaran: LamaranItem;
  lowongan: LowonganPilihan[];
  /**
   * Nomor dari formulir data diri ("Pakai nomor ini", K-K): kotak No. HP terisi
   * nomor itu — belum tersimpan sampai Simpan ditekan.
   */
  teleponUsulan?: string | null;
  /** Nama dari formulir data diri ("Pakai nama dari formulir", 26 Oktober 2026) — kotak Nama terisi, HRD yang menyimpan. */
  namaUsulan?: string | null;
  /** Peran dari guard (database). "Ganti link khusus admin." hanya untuk HRD biasa (T002). */
  admin?: boolean;
  batal: () => void;
  /** Pesan susulan yang perlu dibaca HRD, kalau ada. */
  selesai: (kabar?: string) => void;
}) {
  /**
   * Tanggalnya dipotong jadi `YYYY-MM-DD` menurut WIB, bukan menurut zona
   * peramban. Baris yang tersimpan pukul 00.00 WIB adalah 17.00 UTC hari
   * sebelumnya; dipotong dengan `toISOString()` apa adanya, kotak tanggalnya
   * terisi mundur SATU HARI — dan yang menyimpannya lagi menggeser tanggalnya
   * tanpa ada yang meminta.
   */
  const tanggalAwal = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
  }).format(new Date(lamaran.receivedAt));

  const [nama, setNama] = useState(namaUsulan ?? lamaran.applicantName ?? '');
  const [email, setEmail] = useState(lamaran.applicantEmail);
  const [telepon, setTelepon] = useState(teleponUsulan ?? lamaran.phone ?? '');
  const [posisiId, setPosisiId] = useState(lamaran.positionId ?? '');
  const [sumber, setSumber] = useState<SumberPilihan>(
    // Lamaran dari email (dan baris lama bertanda MANUAL) tidak punya padanan
    // di daftar pilihan — keduanya ditetapkan mesin. Kotaknya diisi Referensi
    // supaya formulirnya bisa dipakai, dan layar mengatakan sumber aslinya.
    (SUMBER_PILIHAN.find((s) => s.kunci === lamaran.source)?.kunci ?? 'REFERENSI') as SumberPilihan,
  );
  const [sumberLain, setSumberLain] = useState(lamaran.sourceLain ?? '');
  const [tautanCv, setTautanCv] = useState(lamaran.sourceUrl ?? '');
  const [tanggal, setTanggal] = useState(tanggalAwal);
  const [catatan, setCatatan] = useState(lamaran.note ?? '');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * F2 (audit 18 November 2026): kandidat yang sudah mengisi formulir data diri
   * menerima surat di alamat FORMULIR (`emailKandidat()`), bukan alamat lamaran.
   * Pilihan ini hanya muncul kalau keduanya berbeda; tercentang, server ikut
   * menulis `Candidate.email` dan mencatat alamat lama → baru.
   */
  const emailFormulir = lamaran.kandidat?.email?.trim() || null;
  const formulirBeda = Boolean(emailFormulir && emailFormulir.toLowerCase() !== email.trim().toLowerCase());
  const [pakaiUntukSurat, setPakaiUntukSurat] = useState(false);

  // Lowongan ditutup tidak ditawarkan (M1) — kecuali yang sedang terpasang,
  // supaya menyimpan perubahan lain tidak mengosongkan posisinya diam-diam.
  const daftarPosisi = opsiLowongan(lowongan, [lamaran.positionId]).sort((a, b) =>
    sebutanLowongan(a).localeCompare(sebutanLowongan(b), 'id-ID'),
  );

  const isian = {
    applicantName: nama,
    applicantEmail: email,
    phone: telepon,
    positionId: posisiId || null,
    source: sumber,
    sourceLain: sumberLain,
    sourceUrl: tautanCv,
    receivedAt: tanggal,
    note: catatan,
  };
  const masalah = periksaSunting(isian, new Date());
  const nomor = bacaNomor(telepon);

  /**
   * Sumber aslinya BUKAN salah satu yang bisa dipilih.
   *
   * `EMAIL` ditetapkan mesin saat lamarannya ditarik dari mailbox, dan `MANUAL`
   * nilai lama yang tidak ditawarkan lagi. Menyimpan formulir ini akan
   * MENGGANTI keduanya dengan pilihan di kotak — dan itu menghapus keterangan
   * bahwa lamarannya datang lewat email. Dikatakan, bukan didiamkan.
   */
  const sumberAsliHilang = !SUMBER_PILIHAN.some((s) => s.kunci === lamaran.source);
  /**
   * Lamaran yang ditarik dari mailbox: sumbernya TETAP Email dan tidak bisa
   * diganti (29 Oktober 2026) — server mengabaikan pilihan sumbernya. Lampiran
   * hanya ada pada lamaran dari mailbox, jadi itu tandanya juga.
   */
  const dariEmail = lamaran.source === 'EMAIL' || lamaran.attachments.length > 0;

  async function simpan() {
    setBusy(true);
    setError(null);

    const res = await fetchAman(`/api/hrd/lamaran/${lamaran.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SUNTING', ...isian, pakaiUntukSurat: formulirBeda && pakaiUntukSurat }),
    });
    if (!res) {
      setBusy(false);
      setError(PESAN_KONEKSI_SIMPAN);
      return;
    }
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    // F1: surat tetap ke alamat formulir — dikatakan, bukan didiamkan.
    if (json.kabarSurat) {
      selesai(
        json.tesPerluDisesuaikan
          ? `${json.kabarSurat} Lowongannya juga berubah, tapi paket tesnya masih yang lama. Admin bisa memakai Ubah tes di menu ⋯ tab Psikotes.`
          : json.kabarSurat,
      );
      return;
    }
    /**
     * Kalau lowongannya berubah pada orang yang SUDAH punya sesi, paket tesnya
     * tidak ikut berubah — ia dibekukan saat link dibuat. Dikatakan sekarang,
     * bukan didiamkan: tanpa ini HRD membetulkan lowongannya lalu mengira
     * selesai, dan kandidatnya mengerjakan paket lowongan yang lain.
     */
    selesai(
      json.tesPerluDisesuaikan
        ? 'Data lamaran tersimpan. Lowongannya berubah, tapi paket tesnya masih yang lama. Tekan “Sesuaikan tes” di baris orangnya di tab Psikotes, lalu kirim link barunya.'
        : undefined,
    );
  }

  return (
    // Judul & keterangannya digambar kepala Modal (mockup Oktober 2026) — lihat
    // jendela Rincian lamaran di LamaranList, yang mengganti judulnya selagi
    // formulir ini terbuka.
    <div className="space-y-4">

      <div className="grid gap-3 sm:grid-cols-2">
        <Kotak label="Nama pelamar">
          <input value={nama} onChange={(e) => setNama(e.target.value)} className={`${KELAS_ISIAN_JENDELA} w-full`} />
        </Kotak>

        <Kotak label="Email" wajib>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
          {formulirBeda && (
            <label className="mt-1.5 flex items-start gap-2 text-meta text-jendela-teks">
              <input
                type="checkbox"
                checked={pakaiUntukSurat}
                onChange={(e) => setPakaiUntukSurat(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Pakai alamat ini juga untuk surat
                <span className="block text-jendela-abu">Alamat formulir kandidat: {emailFormulir}</span>
              </span>
            </label>
          )}
        </Kotak>

        <Kotak label="No. HP / WhatsApp">
          <input
            value={telepon}
            onChange={(e) => setTelepon(e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
          {/* Nomornya dibacakan kembali dalam bentuk internasional — itulah
              bentuk yang benar-benar dipakai membuka WhatsApp. Kalau layar
              menampilkan 08… sementara yang dikirim 62…, tidak ada cara
              memeriksa nomornya tertukar atau tidak. */}
          {telepon.trim() !== '' && (
            <p className={`mt-1 text-meta ${nomor.ok ? 'text-jendela-hijau' : 'text-jendela-amber-teks'}`}>
              {nomor.ok ? `Terbaca: ${nomor.tampil}` : nomor.alasan}
            </p>
          )}
        </Kotak>

        <Kotak label="Tanggal lamaran" wajib>
          <IsianTanggal
            value={tanggal}
            onChange={(v) => setTanggal(v)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
          {/* Jam yang sudah tersimpan tidak ikut berubah. Pada lamaran email jam
              itu waktu sungguhan dari pesannya, dan membetulkan tanggal yang
              salah ketik tidak boleh membuangnya. */}
          <p className="mt-1 text-meta text-jendela-abu">Jam yang tersimpan tidak ikut berubah.</p>
        </Kotak>

        <Kotak label="Lowongan yang dilamar">
          <Pilihan
            value={posisiId}
            onChange={(e) => setPosisiId(e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          >
            <option value="">— belum dipetakan —</option>
            {daftarPosisi.map((l) => (
              <option key={l.id} value={l.id}>
                {sebutanLowongan(l)}
                {tandaPilihanDitutup(l)}
              </option>
            ))}
          </Pilihan>
        </Kotak>

        {dariEmail ? (
          <Kotak label="Dari mana pelamarnya datang">
            <p className="py-2 text-dasar text-jendela-teks">Email — ditarik dari mailbox, tidak bisa diganti</p>
          </Kotak>
        ) : (
        <Kotak label="Dari mana pelamarnya datang">
          <Pilihan
            value={sumber}
            onChange={(e) => setSumber(e.target.value as SumberPilihan)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          >
            {SUMBER_PILIHAN.map((s) => (
              <option key={s.kunci} value={s.kunci}>
                {s.label}
              </option>
            ))}
          </Pilihan>
          {sumberAsliHilang && (
            <span className="mt-1 block text-meta text-jendela-abu">
              Sumber lamaran ini, <strong>{LABEL_SUMBER[lamaran.source]}</strong>, tidak ada di
              pilihan. Kalau disimpan, sumbernya diganti pilihan di atas.
            </span>
          )}
        </Kotak>
        )}

        {!dariEmail && perluKeterangan(sumber) && (
          <Kotak label="Sebutkan salurannya" wajib>
            <input
              value={sumberLain}
              onChange={(e) => setSumberLain(e.target.value)}
              placeholder="mis. Job fair UGM"
              className={`${KELAS_ISIAN_JENDELA} w-full`}
            />
          </Kotak>
        )}

        <Kotak label="Link CV atau profil">
          <input
            value={tautanCv}
            onChange={(e) => setTautanCv(e.target.value)}
            placeholder="https://…"
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
        </Kotak>
      </div>

      <Kotak label="Catatan HRD">
        <textarea
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          rows={3}
          className={`${KELAS_AREA_JENDELA} w-full`}
        />
      </Kotak>

      {/**
       * Akibat mengubah email pada orang yang SUDAH punya sesi tes — dikatakan
       * sebelum tombolnya ditekan, bukan sesudahnya.
       *
       * Undangan yang sudah berangkat tidak bisa ditarik kembali; yang berubah
       * cuma alamat tujuan surat BERIKUTNYA. Tanpa kalimat ini, HRD membetulkan
       * alamatnya lalu mengira kandidat akan menerima ulang undangannya.
       */}
      {lamaran.testSessionId && email.trim().toLowerCase() !== lamaran.applicantEmail && (
        // T002 (17 November 2026): link tes adalah kunci. Alamat lama yang milik
        // orang lain menuntut Ganti link, bukan link yang sama dikirim ulang.
        <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
          <p className="m-0">Undangan ke alamat lama tidak bisa ditarik.</p>
          <p className="m-0">
            Kalau alamat lama milik orang lain, pakai <strong>Ganti link</strong>.
          </p>
          {!admin && <p className="m-0">Ganti link khusus admin.</p>}
          <p className="m-0">
            Kalau surat ke alamat lama gagal, pakai <strong>Kirim ulang undangan</strong>.
          </p>
        </div>
      )}

      {masalah.length > 0 && (
        <ul className="list-disc space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 pl-7 text-meta text-amber-900">
          {masalah.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-meta text-jendela-merah">
          {error}
        </p>
      )}

      <KakiModal diDalamIsi keterangan="Perubahannya dicatat di riwayat beserta nilai lamanya dan nama Anda.">
        <button onClick={batal} className={tombolJendela('sekunder')}>
          Batal
        </button>
        <button
          onClick={simpan}
          disabled={busy || masalah.length > 0}
          className={tombolJendela('utama')}
        >
          {busy ? 'Menyimpan…' : 'Simpan perubahan'}
        </button>
      </KakiModal>
    </div>
  );
}

// Kotak isian baku — satu bentuk dengan seluruh dashboard (mockup Oktober 2026).

function Kotak({
  label,
  wajib,
  children,
}: {
  label: string;
  wajib?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-label font-semibold uppercase tracking-label text-soil">
        {label}
        {wajib && <span className="text-rose-500"> *</span>}
      </span>
      {children}
    </label>
  );
}
