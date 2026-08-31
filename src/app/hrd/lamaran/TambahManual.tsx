'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { bacaNomor, naskahTesWa, tautanWa } from '@/lib/whatsapp';
import {
  TAHAP_MASUK,
  langkahMasuk,
  perluLowongan,
  perluTanggal,
  periksaMasukTahap,
  type TahapMasuk,
} from '@/lib/masuk-tahap';
import { TANPA_JENJANG, type LowonganPilihan } from './LamaranList';

/**
 * Mencatat lamaran satu per satu — dan, kalau perlu, langsung di tahap tempat
 * kandidatnya sekarang.
 *
 * Ini jalur utama untuk lamaran yang tidak bisa ditarik mesin: Glints tanpa
 * paket yang punya ekspor CSV, lamaran lewat WhatsApp, atau titipan langsung.
 *
 * ## "Masuk di tahap" (31 Agustus 2026)
 *
 * Sebagian kandidat sudah diproses di LUAR aplikasi — datang dari rekomendasi,
 * CV-nya sudah dibaca, kadang sudah diwawancara awal — lalu perlu dimasukkan
 * pada tahap tempat dia sekarang, bukan diulang dari awal. Yang paling sering:
 * langsung ke psikotes, supaya tesnya dikerjakan lewat tautan dan dinilai
 * aplikasi alih-alih dihitung tangan.
 *
 * Sebelum ini bisa, tapi lewat tiga tombol di tiga tempat: Catat lamaran →
 * Tandai lolos CV → Kirim link tes. Tiga tombol berturut-turut untuk satu
 * pekerjaan yang utuh adalah tiga kesempatan untuk lupa di tengah jalan — dan
 * yang tertinggal separuh jalan tidak memunculkan error, cuma orang yang duduk
 * di tab yang bukan tempatnya.
 *
 * **Pilihan tahapnya PERINTAH, bukan nilai yang disimpan.** Aturannya beserta
 * alasannya ada di `src/lib/masuk-tahap.ts`; yang penting di sini: server
 * menjalankan langkah-langkah biasa, lalu tabnya dihitung seperti kandidat lain.
 * Tidak ada kolom "tahap sekarang" di mana pun.
 */

type Isian = {
  source: 'GLINTS' | 'MANUAL';
  applicantName: string;
  applicantEmail: string;
  phone: string;
  positionApplied: string;
  receivedAt: string;
  sourceUrl: string;
  note: string;
};

type Duplikat = {
  id: string;
  positionApplied: string | null;
  receivedAt: string;
  status: string;
};

/** Apa yang benar-benar terjadi — dibaca dari server, bukan dari yang diminta. */
type Hasil = {
  nama: string;
  tahapTercapai: TahapMasuk;
  langkahGagal: string | null;
  link: string | null;
  expiresAt: string | null;
  /** `null` = memang tidak diminta dikirim aplikasi, bukan gagal. */
  terkirim: boolean | null;
  /** Nomor & posisi disimpan saat berhasil, supaya tombol WA tetap benar
   *  walau formulirnya sudah dikosongkan untuk pelamar berikutnya. */
  telepon: string;
  posisi: string;
  /** Nama tes yang benar-benar ikut, untuk disebut di naskah WhatsApp-nya. */
  namaTest: string[];
};

/**
 * Tanggal dalam WIB, satu tempat.
 *
 * Vercel berjam UTC. Batas yang ditulis apa adanya membuat "berlaku sampai
 * 7 September" terbaca sebagai 6 September bagi pembacanya di Jakarta — dan yang
 * menemukan selisihnya kandidat yang membuka tautannya di hari yang disebutkan.
 */
function tanggalWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

const KOSONG: Isian = {
  source: 'GLINTS',
  applicantName: '',
  applicantEmail: '',
  phone: '',
  positionApplied: '',
  receivedAt: '',
  sourceUrl: '',
  note: '',
};

export function IsiManual({ lowongan }: { lowongan: LowonganPilihan[] }) {
  const router = useRouter();
  const [isi, setIsi] = useState<Isian>(KOSONG);
  const [tahap, setTahap] = useState<TahapMasuk>('BELUM_SCREENING');
  const [posisiId, setPosisiId] = useState<string>('');
  const [jenjangDipilih, setJenjang] = useState<string>('');
  const [lewat, setLewat] = useState<'EMAIL' | 'WA'>('EMAIL');
  const [hari, setHari] = useState(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplikat, setDuplikat] = useState<{ pesan: string; daftar: Duplikat[] } | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  const dipilih = lowongan.find((l) => l.id === posisiId) ?? null;

  // Jenjang mengikuti lowongan yang sedang terpilih, bukan disimpan sendiri —
  // dua keadaan untuk satu hal pasti berselisih suatu hari, dan yang terlihat
  // adalah kotak jenjang yang tidak cocok dengan posisi di sebelahnya.
  const jenjang = dipilih ? (dipilih.jabatan ?? TANPA_JENJANG) : jenjangDipilih;
  const daftarJenjang = [...new Set(lowongan.map((l) => l.jabatan ?? TANPA_JENJANG))].sort((a, b) =>
    a.localeCompare(b, 'id-ID'),
  );
  const sejenjang = lowongan.filter((l) => (l.jabatan ?? TANPA_JENJANG) === jenjang);

  /**
   * Aturannya dari `periksaMasukTahap()` — fungsi yang sama dengan yang dipakai
   * server. Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang,
   * dan penyimpangannya muncul sebagai lamaran yang sudah terbentuk lalu
   * tertahan di langkah kedua tanpa cara membatalkannya.
   */
  const periksa = periksaMasukTahap(
    {
      tahap,
      email: isi.applicantEmail,
      positionId: posisiId || null,
      tanggal: isi.receivedAt,
      catatan: isi.note,
    },
    new Date(),
  );

  function ubah(key: keyof Isian, nilai: string) {
    setIsi((prev) => ({ ...prev, [key]: nilai }));
    setDuplikat(null);
  }

  function kosongkan() {
    setIsi({ ...KOSONG, source: isi.source });
    setPosisiId('');
    setJenjang('');
    setError(null);
    setDuplikat(null);
  }

  async function simpan(opsi: { paksa?: boolean; pakaiLamaranId?: string } = {}) {
    setBusy(true);
    setError(null);

    const res = await fetch('/api/hrd/lamaran/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...isi,
        tahap,
        positionId: posisiId || null,
        validForDays: hari,
        // WhatsApp berarti aplikasi TIDAK mengirim apa pun — linknya dikembalikan
        // ke layar dan HRD yang menekan kirim.
        kirimEmail: tahap === 'PSIKOTES' ? lewat === 'EMAIL' : true,
        ...opsi,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (res.status === 409) {
      setDuplikat({ pesan: json.message ?? 'Sudah pernah tercatat.', daftar: json.duplikat ?? [] });
      return;
    }
    if (!res.ok) {
      setError(json.message ?? 'Gagal menyimpan.');
      return;
    }

    setHasil({
      nama: isi.applicantName || isi.applicantEmail,
      tahapTercapai: (json.tahapTercapai as TahapMasuk) ?? 'BELUM_SCREENING',
      langkahGagal: (json.langkahGagal as string) ?? null,
      link: (json.link as string) ?? null,
      expiresAt: (json.expiresAt as string) ?? null,
      terkirim: json.terkirim === undefined ? null : (json.terkirim as boolean | null),
      telepon: isi.phone,
      posisi: dipilih?.name ?? isi.positionApplied,
      namaTest: dipilih?.tes ?? [],
    });
    // Sumber & tahap dipertahankan supaya HRD bisa mencatat beberapa pelamar
    // berturut-turut dari sumber dan tahap yang sama tanpa memilih ulang.
    setIsi({ ...KOSONG, source: isi.source });
    setPosisiId('');
    setJenjang('');
    setDuplikat(null);
    router.refresh();
  }

  /**
   * Layar sesudah berhasil, dan ia MENGGANTI formulirnya — bukan muncul di
   * atasnya.
   *
   * Sebabnya link tes: ia **hanya muncul sekali**, karena tanda tangannya tidak
   * pernah disimpan. Kalau formulirnya masih terpampang di bawah, HRD yang
   * langsung mengetik pelamar berikutnya akan mendorong link itu keluar layar —
   * dan satu-satunya jalan mendapatkannya kembali adalah menerbitkan link baru,
   * yang mematikan link yang barusan dibuat.
   */
  if (hasil) {
    return <SetelahSimpan hasil={hasil} tutup={() => setHasil(null)} />;
  }

  const tahapIni = TAHAP_MASUK.find((t) => t.kunci === tahap)!;

  return (
    <div>
      <p className="mb-4 text-sm text-slate-500">
        Untuk pelamar yang datanya tidak bisa ditarik otomatis. Hanya email yang wajib — sisanya
        boleh menyusul, kecuali kalau kandidatnya dimasukkan di tahap yang bukan awal.
      </p>

      {error && <p className="mb-3 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Bidang label="Nama pelamar">
          <input
            value={isi.applicantName}
            onChange={(e) => ubah('applicantName', e.target.value)}
            placeholder="Budi Santoso"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="Email" wajib petunjuk="link test dikirim ke alamat ini">
          <input
            type="email"
            value={isi.applicantEmail}
            onChange={(e) => ubah('applicantEmail', e.target.value)}
            placeholder="budi@gmail.com"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang
          label="No. HP / WhatsApp"
          petunjuk={
            tahap === 'PSIKOTES' && lewat === 'WA'
              ? 'wajib untuk mengirim lewat WhatsApp'
              : 'dipakai kalau linknya dikirim lewat WhatsApp'
          }
        >
          <input
            value={isi.phone}
            onChange={(e) => ubah('phone', e.target.value)}
            placeholder="0812…"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="Posisi dilamar" petunjuk="ketikan bebas, tetap disimpan sebagai jejak">
          <input
            value={isi.positionApplied}
            onChange={(e) => ubah('positionApplied', e.target.value)}
            placeholder="Staf Administrasi"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="Sumber lamaran">
          <select
            value={isi.source}
            onChange={(e) => ubah('source', e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="GLINTS">Glints</option>
            <option value="MANUAL">Lainnya (WhatsApp, titipan, dsb.)</option>
          </select>
        </Bidang>

        <Bidang
          label="Tanggal masuk proses"
          wajib={perluTanggal(tahap)}
          petunjuk={
            perluTanggal(tahap)
              ? 'kapan orangnya mulai diproses — bukan hari ini, kalau prosesnya sudah lama berjalan di luar'
              : 'kosongkan kalau tidak tahu — dipakai hari ini'
          }
        >
          <input
            type="date"
            value={isi.receivedAt}
            onChange={(e) => ubah('receivedAt', e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <div className="sm:col-span-2">
          <Bidang label="Link CV atau profil" petunjuk="mis. tautan Google Drive, atau profil di Glints">
            <input
              value={isi.sourceUrl}
              onChange={(e) => ubah('sourceUrl', e.target.value)}
              placeholder="https://…"
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </Bidang>
        </div>

        <div className="sm:col-span-2">
          <Bidang
            label="Catatan"
            petunjuk={
              tahap === 'BELUM_SCREENING'
                ? undefined
                : 'dari mana kandidat ini, dan apa yang sudah dikerjakan di luar aplikasi'
            }
          >
            <textarea
              value={isi.note}
              onChange={(e) => ubah('note', e.target.value)}
              rows={2}
              placeholder={
                tahap === 'BELUM_SCREENING'
                  ? undefined
                  : 'Rekomendasi Pak Andi, CV & interview awal sudah dilakukan langsung.'
              }
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </Bidang>
        </div>
      </div>

      {/* ── Masuk di tahap ───────────────────────────────────────────────── */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          Masuk di tahap
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Untuk kandidat yang sudah diproses di luar aplikasi. Tahap sebelumnya dilewati, dan itu
          dicatat pada lamarannya.
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {TAHAP_MASUK.map((t) => (
            <label
              key={t.kunci}
              className={`cursor-pointer rounded-lg border p-3 text-xs transition ${
                tahap === t.kunci
                  ? 'border-brand-500 bg-white ring-1 ring-brand-500'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="tahap-masuk"
                  checked={tahap === t.kunci}
                  onChange={() => setTahap(t.kunci)}
                  className="accent-brand-600"
                />
                <span className="font-semibold text-slate-800">{t.label}</span>
              </span>
              <span className="mt-1 block pl-6 text-slate-500">{t.keterangan}</span>
            </label>
          ))}
        </div>

        {tahap !== 'BELUM_SCREENING' && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Bidang label="Jenjang jabatan">
              <select
                value={jenjang}
                onChange={(e) => {
                  const baru = e.target.value;
                  // Lowongan yang sedang dipilih ikut dilepas kalau jenjangnya
                  // tidak lagi cocok — kalau tidak, kedua kotak menampilkan
                  // pasangan yang tidak ada barisnya di daftar lowongan.
                  if (!lowongan.some((l) => l.id === posisiId && (l.jabatan ?? TANPA_JENJANG) === baru)) {
                    setPosisiId('');
                  }
                  setJenjang(baru);
                }}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">— pilih —</option>
                {daftarJenjang.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </Bidang>

            <Bidang
              label="Lowongan"
              wajib={perluLowongan(tahap)}
              petunjuk={
                perluLowongan(tahap) ? 'paket tesnya dibaca dari lowongan ini' : 'boleh menyusul'
              }
            >
              <select
                value={posisiId}
                onChange={(e) => setPosisiId(e.target.value)}
                disabled={jenjang === ''}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              >
                <option value="">— pilih —</option>
                {sejenjang.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.posisi ?? l.name}
                    {l.isActive ? '' : ' (ditutup)'}
                  </option>
                ))}
              </select>
            </Bidang>
          </div>
        )}

        {/* Isi paketnya disebutkan SEBELUM tombolnya ditekan. Tesnya tidak
            ditanyakan lagi di sini — dibaca dari lowongan, seperti tombol
            "Kirim link tes" di tab Lolos CV — jadi satu-satunya cara HRD
            memeriksanya adalah membacanya di sini. */}
        {dipilih && tahap === 'PSIKOTES' && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
            <p className="font-semibold text-slate-700">Tes yang akan dikirim</p>
            {dipilih.tes.length > 0 ? (
              <ul className="mt-1 list-disc pl-5 text-slate-600">
                {dipilih.tes.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-amber-800">
                Lowongan ini belum punya paket tes yang aktif — link tesnya tidak akan bisa terbit.
                Susun paketnya lewat Dokumen &amp; Form → Pemetaan lowongan.
              </p>
            )}
            {dipilih.tesMati.length > 0 && (
              <p className="mt-1 text-amber-800">
                Tidak ikut karena sedang dimatikan: {dipilih.tesMati.join(', ')}
              </p>
            )}
          </div>
        )}

        {tahap === 'PSIKOTES' && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Bidang label="Kirim link lewat">
              <select
                value={lewat}
                onChange={(e) => setLewat(e.target.value as 'EMAIL' | 'WA')}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="EMAIL">Email — dikirim aplikasi, tercatat</option>
                <option value="WA">WhatsApp — dikirim HRD sendiri</option>
              </select>
            </Bidang>
            <Bidang label="Link berlaku" petunjuk="1–90 hari">
              <input
                type="number"
                min={1}
                max={90}
                value={hari}
                onChange={(e) => setHari(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </Bidang>
          </div>
        )}

        {/* Peringatan WhatsApp ditulis di sini, bukan setelah linknya terbit:
            yang ditukar adalah catatan pengiriman, dan itu keputusan yang harus
            diambil SEBELUM tombolnya ditekan. */}
        {tahap === 'PSIKOTES' && lewat === 'WA' && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Lewat WhatsApp, <strong>aplikasi tidak mengirim apa pun</strong> — linknya muncul di
            layar dan Anda yang menekan kirim. Tidak ada catatan terkirim/gagal, jadi kalau
            pesannya tidak sampai, tidak ada satu pun daftar yang menyebutkannya.
          </p>
        )}

        <p className="mt-3 text-xs text-slate-500">
          Yang akan dijalankan:{' '}
          <strong className="text-slate-700">{langkahMasuk(tahap).join(' → ')}</strong>
          {tahap !== 'BELUM_SCREENING' && (
            <> · dicatat sebagai “{tahapIni.label}, tahap sebelumnya diproses di luar aplikasi”</>
          )}
        </p>
      </div>

      {periksa.masalah.length > 0 && (
        <ul className="mt-4 list-disc space-y-0.5 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-4 py-3 text-xs text-slate-600">
          {periksa.masalah.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      {duplikat && (
        <div className="mt-4 rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">{duplikat.pesan}</p>
          {/**
           * Dua jalan keluar, dan yang PERTAMA hampir selalu yang benar.
           *
           * Kandidat jalur luar sering sudah pernah melamar lewat email
           * berbulan-bulan lalu — orang yang direkomendasikan seseorang biasanya
           * sudah mencoba sendiri lebih dulu. Kalau baris baru yang dibuat, satu
           * orang jadi dua data di dua tab berbeda, dan dua-duanya kelihatan
           * benar.
           */}
          <ul className="mt-2 space-y-1.5 text-xs">
            {duplikat.daftar.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {d.positionApplied ?? 'posisi tidak dicatat'} ·{' '}
                  {new Date(d.receivedAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })} ·{' '}
                  {d.status}
                </span>
                {/* Tidak muncul pada tahap paling awal: di sana meneruskan
                    lamaran lama tidak mengerjakan apa pun, dan tombol yang
                    ditekan lalu tidak berakibat apa-apa membuat orang mengira
                    jendelanya rusak. */}
                {tahap !== 'BELUM_SCREENING' && (
                  <button
                    onClick={() => simpan({ pakaiLamaranId: d.id })}
                    disabled={busy}
                    className="rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Pakai lamaran ini
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            “Pakai lamaran ini” meneruskan lamaran yang sudah ada ke tahap yang dipilih — nama dan
            email yang baru diketik diabaikan, dan catatan lamanya tidak dihapus.
          </p>
          <button
            onClick={() => simpan({ paksa: true })}
            disabled={busy}
            className="mt-3 rounded border border-amber-500 bg-white px-4 py-1.5 text-sm font-medium text-amber-900 disabled:opacity-50"
          >
            Buat lamaran baru terpisah
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => simpan()}
          disabled={busy || !periksa.boleh}
          className="rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Menyimpan…' : tahap === 'BELUM_SCREENING' ? 'Simpan' : 'Simpan & jalankan'}
        </button>
        <button onClick={kosongkan} className="rounded border border-slate-300 px-4 py-2 text-sm">
          Kosongkan
        </button>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Berkas CV tidak diunggah ke sini. Simpan CV-nya di tempat biasa, lalu tempelkan tautannya di
        kolom “Link CV atau profil”.
      </p>
    </div>
  );
}

/**
 * Kabar sesudah tombolnya ditekan — termasuk link tes, kalau ada.
 *
 * Yang dibaca di sini `tahapTercapai` dari server, **bukan tahap yang diminta**.
 * Langkah kedua atau ketiga bisa gagal sementara lamarannya sudah terbentuk, dan
 * kabar "berhasil" pada keadaan setengah jadi membuat HRD mengira kandidatnya
 * sudah menerima link tes.
 */
function SetelahSimpan({ hasil, tutup }: { hasil: Hasil; tutup: () => void }) {
  const [tersalin, setTersalin] = useState(false);
  const label = TAHAP_MASUK.find((t) => t.kunci === hasil.tahapTercapai)?.label ?? '—';
  const nomor = bacaNomor(hasil.telepon);

  const sampai = hasil.expiresAt ? new Date(hasil.expiresAt) : null;
  const sampaiTeks = sampai ? tanggalWib(sampai) : '';
  const naskah =
    hasil.link && sampai
      ? naskahTesWa({
          nama: hasil.nama,
          posisi: hasil.posisi,
          tautan: hasil.link,
          berlakuSampai: sampaiTeks,
          // Nama tesnya ikut disebut di pesannya — kandidat yang tahu akan
          // mengerjakan apa bisa menyiapkan waktu yang cukup, dan yang tidak
          // tahu membuka tautannya di sela-sela pekerjaan lain.
          namaTest: hasil.namaTest,
        })
      : '';

  return (
    <div>
      <div
        className={`rounded-lg border p-4 text-sm ${
          hasil.langkahGagal
            ? 'border-amber-300 bg-amber-50 text-amber-900'
            : 'border-brand-500 bg-brand-50 text-brand-800'
        }`}
      >
        <p className="font-semibold">
          {hasil.nama} tercatat — sekarang di tahap {label}.
        </p>
        {hasil.langkahGagal && <p className="mt-1">{hasil.langkahGagal}</p>}
        {hasil.terkirim === true && <p className="mt-1">Undangan tesnya sudah terkirim.</p>}
        {hasil.terkirim === false && (
          <p className="mt-1">
            Undangan tesnya <strong>tidak terkirim</strong>. Linknya ada di bawah — salin dan kirim
            sendiri, atau ulangi pengirimannya dari daftar “Surat belum terkirim”.
          </p>
        )}
      </div>

      {/**
       * Link tes ditahan di layar sampai HRD menutupnya sendiri.
       *
       * Ia **hanya muncul sekali** — tanda tangannya tidak pernah disimpan, jadi
       * tidak bisa ditampilkan ulang, hanya diterbitkan ulang (yang mematikan
       * yang lama). Pada jalur WhatsApp yang menekan kirim orangnya, jadi
       * jendelanya harus tetap memegang link itu sampai pesannya benar-benar
       * berangkat.
       */}
      {hasil.link && (
        <div className="mt-4 rounded-lg border border-slate-200 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Link tes — hanya muncul sekali
          </p>
          <p className="mt-2 break-all rounded bg-slate-50 p-2 font-mono text-xs text-slate-700">
            {hasil.link}
          </p>
          {sampai && (
            <p className="mt-1 text-xs text-slate-500">
              Berlaku sampai {sampaiTeks}. Kalau kedaluwarsa, sesinya bisa dibuka kembali dari tab
              Psikotes — tanpa membuat link baru, dan tanpa kandidat perlu menerima tautan lagi.
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                void navigator.clipboard.writeText(hasil.link ?? '').then(() => setTersalin(true));
              }}
              className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium"
            >
              {tersalin ? 'Tersalin' : 'Salin link'}
            </button>

            {/* Tautan sungguhan, bukan `window.open()`: pemblokir jendela
                sembulan menghentikan yang kedua tanpa pemberitahuan, dan yang
                tampak rusak adalah tombolnya. */}
            {nomor.ok && naskah && (
              <a
                href={tautanWa(nomor.e164, naskah)}
                target="_blank"
                rel="noreferrer"
                className="rounded bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Buka WhatsApp ke {nomor.tampil}
              </a>
            )}
          </div>

          {!nomor.ok && hasil.terkirim === null && (
            <p className="mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
              Nomornya tidak bisa dipakai: {nomor.alasan} Salin linknya dan kirim lewat jalur lain.
            </p>
          )}
        </div>
      )}

      <button
        onClick={tutup}
        className="mt-4 rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white"
      >
        {hasil.link ? 'Selesai — catat pelamar berikutnya' : 'Catat pelamar berikutnya'}
      </button>
    </div>
  );
}

function Bidang({
  label,
  wajib,
  petunjuk,
  children,
}: {
  label: string;
  wajib?: boolean;
  petunjuk?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {wajib && <span className="text-status-critical"> *</span>}
      </label>
      {children}
      {petunjuk && <p className="mt-1 text-xs text-slate-500">{petunjuk}</p>}
    </div>
  );
}
