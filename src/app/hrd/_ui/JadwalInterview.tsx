'use client';

import { useState } from 'react';
import KonfirmasiKirim from './KonfirmasiKirim';
import PilihJam from './PilihJam';

/**
 * Menjadwalkan interview satu kandidat, dari tab "Penjadwalan".
 *
 * Jendela mengambang, bukan halaman tersendiri — alasannya sama dengan jendela
 * tinjau hasil: menjadwalkan setumpuk kandidat adalah pekerjaan berturut-turut,
 * dan berpindah halaman tiap orang berarti daftar antreannya hilang tiap kali.
 *
 * Panelnya di halaman sesi (`InterviewPanel`) **tetap ada** dan tetap jadi
 * tempat menyunting jadwal yang sudah berjalan. Yang di sini sengaja lebih
 * sempit: satu jadwal, satu kali kirim.
 *
 * **Tidak ada jalan tulis baru.** Penyimpanannya lewat
 * `action: 'SCHEDULE_INTERVIEW'` pada route sesi yang sudah dipakai panel itu.
 * Dua jalan tulis untuk satu hal pasti menyimpang, dan yang menyimpang di sini
 * berarti nomor revisi undangan kalender yang tidak berurutan — kandidat
 * melihat dua acara dengan jam berbeda dan tidak ada yang bisa menghapus yang
 * lama dari kalendernya.
 */

type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

export type JadwalSesi = {
  sesiId: string;
  nama: string;
  tujuan: string | null;
  posisi: string | null;
  bolehDijadwalkan: boolean;
  smtpSiap: boolean;
  /** Sesi tanpa lamaran tidak punya lowongan, jadi formnya tidak bisa disusun. */
  bisaKirimForm: boolean;
  /** Tautan form kandidat terakhir. `null` = belum pernah diterbitkan. */
  formSebelumnya: { status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA'; expiresAt: string } | null;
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

const judulKecil = 'text-[11px] font-bold uppercase tracking-wider text-slate-500';
const labelIsian = 'block text-[10px] font-bold uppercase tracking-wider text-slate-500';
const kotak =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';

export default function JadwalInterview({
  jadwal,
  tutup,
  selesai,
}: {
  jadwal: JadwalSesi;
  tutup: () => void;
  /** Dipanggil setelah jadwal tersimpan, supaya pemanggilnya menyegarkan. */
  selesai: (kabar: string) => void;
}) {
  const t = jadwal.tersimpan;
  const [mulai, setMulai] = useState(t?.mulai ?? '');
  const [menit, setMenit] = useState<number>(t?.menit ?? 60);
  const [lokasi, setLokasi] = useState(t?.lokasi ?? '');
  const [pewawancara, setPewawancara] = useState(t?.pewawancara ?? '');
  const [catatan, setCatatan] = useState(t?.catatan ?? '');
  const [tamu, setTamu] = useState((t?.tamu ?? []).join(', '));
  const [kirim, setKirim] = useState(true);
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Penegasan sebelum undangan interview berangkat. Lihat `KonfirmasiKirim`. */
  const [tanyaKirim, setTanyaKirim] = useState(false);

  /**
   * Form kandidat ikut atau tidak (29 Agustus 2026).
   *
   * Dicentang lebih dulu kalau kandidatnya belum pernah menerima formnya —
   * itulah jalur utamanya, dan tahap ini memang tempat formnya berangkat.
   * Kalau sudah pernah, sengaja TIDAK dicentang: menerbitkan yang baru
   * mematikan tautan lama, dan HRD yang cuma menggeser jamnya tidak boleh
   * membuang isian yang sedang diketik kandidat tanpa memilihnya sendiri.
   */
  const [sertakanForm, setSertakanForm] = useState(
    jadwal.bisaKirimForm && jadwal.formSebelumnya === null,
  );
  const [formHari, setFormHari] = useState(14);
  const formSudahDijawab = jadwal.formSebelumnya?.status === 'SETUJU';

  /**
   * Alamat pewawancara dipisah koma. Dibersihkan di sini supaya kesalahan ketik
   * yang paling umum — spasi berlebih dan koma di ujung — tidak jadi alasan
   * seluruh penyimpanan ditolak server.
   */
  const daftarTamu = tamu
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const tamuSalah = daftarTamu.filter((x) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));

  // Kotak isian browser memberi waktu tanpa zona; dibaca sebagai WIB, sama
  // seperti server (`bacaWaktuWib`). Kalau dibaca sebagai waktu lokal peramban,
  // HRD yang jamnya disetel zona lain menjadwalkan pada jam yang berbeda dari
  // yang diketiknya — dan yang datang salah jam kandidatnya.
  const sudahLewat = mulai !== '' && new Date(`${mulai}:00+07:00`).getTime() <= Date.now();
  const bisaSimpan = mulai !== '' && !sudahLewat && tamuSalah.length === 0 && !sibuk;

  /**
   * Yang ditekan tombolnya.
   *
   * Penegasan hanya muncul kalau undangannya MEMANG dikirim. Dengan centangan
   * "kirim" dimatikan, tombol ini cuma menyimpan jadwal — tidak ada surat yang
   * berangkat, jadi tidak ada yang perlu ditegaskan.
   */
  function mintaSimpan() {
    if (!kirim) {
      void simpan();
      return;
    }
    setError(null);
    setTanyaKirim(true);
  }

  async function simpan() {
    setSibuk(true);
    setError(null);

    const res = await fetch(`/api/hrd/sessions/${jadwal.sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'SCHEDULE_INTERVIEW',
        mulai,
        menit,
        lokasi: lokasi.trim() || undefined,
        pewawancara: pewawancara.trim() || undefined,
        catatan: catatan.trim() || undefined,
        tamu: daftarTamu,
        kirim,
        // Formnya hanya boleh ikut kalau undangannya memang dikirim: tautan
        // yang terbit tanpa satu pun surat yang menyebutkannya adalah tautan
        // yang tidak pernah sampai ke siapa pun, dan masa berlakunya sudah
        // mulai berjalan.
        sertakanForm: kirim && sertakanForm,
        formValidForDays: formHari,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSibuk(false);

    if (!res.ok) {
      setError(json.message ?? 'Gagal menyimpan jadwal.');
      return;
    }

    // Jadwal TETAP tersimpan walau undangannya gagal terkirim, dan kabarnya
    // harus mengatakan itu apa adanya — kalau ditulis "tersimpan" saja, HRD
    // mengira kandidat sudah tahu jadwalnya.
    const email = json.email as HasilKirim | undefined;
    // Formnya disebut terpisah dari jadwalnya: keduanya bisa berbeda nasib —
    // undangan terkirim sementara formnya gagal diterbitkan. Kabar yang
    // menggabungkannya jadi satu kalimat membuat HRD mengira dua-duanya beres.
    const ikutForm = kirim && sertakanForm ? ' Form kandidat ikut di dalam undangannya.' : '';
    selesai(
      !kirim
        ? 'Jadwal tersimpan. Undangannya BELUM dikirim — kandidat belum tahu jadwalnya, dan form kandidat belum diterbitkan.'
        : email && !email.terkirim
          ? `Jadwal tersimpan, tetapi undangannya tidak terkirim: ${email.alasan} Kabari kandidat sendiri.`
          : `Jadwal tersimpan dan undangannya terkirim ke kandidat.${ikutForm}`,
    );
  }

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2 className={judulKecil}>{t ? 'Ubah jadwal interview' : 'Atur jadwal interview'}</h2>
          <p className="mt-1 truncate font-semibold text-slate-900">{jadwal.nama}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {[jadwal.posisi, jadwal.tujuan].filter(Boolean).join(' · ') || '—'}
          </p>
        </div>
        <button
          onClick={tutup}
          aria-label="Tutup"
          className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-sm leading-none text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
        >
          ✕
        </button>
      </div>

      {/* -------------------------------------------------- ISI YANG BERGULIR */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {/* Dijaga server juga (`SCHEDULE_INTERVIEW` menolak sesi yang bukan
            INTERVIEW). Ditampilkan di sini supaya sebabnya terbaca sebelum
            tombolnya ditekan, bukan sesudahnya. */}
        {!jadwal.bolehDijadwalkan && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Kandidat ini belum diputuskan lanjut interview, jadi jadwalnya belum bisa dibuat.
            Putuskan dulu lewat <strong>Tinjau hasil</strong> di tab “Tes selesai”.
          </p>
        )}

        {t && (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <strong>Sudah dijadwalkan:</strong> {t.mulaiTeks} · {t.menit} menit.{' '}
            {t.terkirimPada
              ? 'Undangannya sudah terkirim.'
              : 'Undangannya belum pernah dikirim — kandidat belum tahu.'}
          </p>
        )}

        {!jadwal.tujuan && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Kandidat ini tidak punya alamat email, jadi undangan tidak bisa dikirim. Jadwalnya tetap
            bisa disimpan sebagai catatan.
          </p>
        )}

        {!jadwal.smtpSiap && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Pengaturan pengiriman email belum diisi, jadi undangan tidak akan terkirim. Jadwalnya
            tetap tersimpan dan bisa dikirim ulang setelah pengaturannya lengkap.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelIsian} htmlFor="jadwal-mulai">
              Mulai (WIB)
            </label>
            {/* Tanggal dan jam DIPISAH (23 September 2026, permintaan HRD):
                bagian jam pada kotak `datetime-local` menampilkan AM/PM
                mengikuti bahasa perangkat, bukan bahasa halaman. */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="jadwal-mulai"
                type="date"
                value={mulai.slice(0, 10)}
                onChange={(e) =>
                  setMulai(e.target.value ? `${e.target.value}T${mulai.slice(11, 16) || '09:00'}` : '')
                }
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <PilihJam
                nilai={mulai.slice(11, 16)}
                onUbah={(j) => setMulai(j && mulai.slice(0, 10) ? `${mulai.slice(0, 10)}T${j}` : '')}
              />
            </div>
            {sudahLewat && (
              <span className="mt-1 block text-xs text-red-600">
                Waktunya sudah lewat. Undangan untuk waktu yang sudah lewat tidak muncul di kalender
                siapa pun.
              </span>
            )}
          </div>

          <div>
            <label className={labelIsian} htmlFor="jadwal-menit">
              Lama
            </label>
            <select
              id="jadwal-menit"
              value={menit}
              onChange={(e) => setMenit(Number(e.target.value))}
              className={kotak}
            >
              {DURASI.map((d) => (
                <option key={d} value={d}>
                  {d} menit
                </option>
              ))}
            </select>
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
          {/* Aplikasi tidak membuatkan tautan rapat sendiri — kalau dikira bisa,
              HRD mengirim undangan tanpa tempat sama sekali. */}
          <span className="mt-1 block text-xs text-slate-500">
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
          </div>
          <div>
            <label className={labelIsian} htmlFor="jadwal-tamu">
              Email pewawancara yang ikut diundang
            </label>
            <input
              id="jadwal-tamu"
              value={tamu}
              onChange={(e) => setTamu(e.target.value)}
              placeholder="dipisah koma"
              className={kotak}
            />
            {tamuSalah.length > 0 && (
              <span className="mt-1 block text-xs text-red-600">
                Bukan alamat email: {tamuSalah.join(', ')}
              </span>
            )}
          </div>
        </div>

        <div>
          <label className={labelIsian} htmlFor="jadwal-catatan">
            Pesan untuk kandidat (boleh kosong)
          </label>
          <textarea
            id="jadwal-catatan"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="mis. bawa KTP asli dan ijazah terakhir"
            className={kotak}
          />
        </div>

        {/* ------------------------------------------- FORM KANDIDAT

            Digabung ke jendela ini (29 Agustus 2026), menggantikan tombol
            "Kirim form kandidat" yang berdiri sendiri di menu Tindakan.

            Alasannya bukan kerapian: dua tindakan terpisah untuk satu langkah
            yang sama berarti urutan antar keduanya tidak dijaga apa pun — dan
            yang sering terjadi jadwalnya terkirim, formnya lupa. Kandidat
            datang wawancara tanpa data dirinya pernah terisi, dan tidak ada
            layar yang menyebutkan itu sebelum harinya. */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className={judulKecil}>Form kandidat</p>

          {!jadwal.bisaKirimForm ? (
            <p className="mt-2 text-xs text-slate-600">
              Sesi ini tidak terhubung ke lamaran mana pun, jadi form kandidatnya tidak bisa
              disusun — isinya diambil dari lowongan yang dilamar. Jadwalnya tetap bisa dikirim.
            </p>
          ) : (
            <>
              {jadwal.formSebelumnya && (
                <p
                  className={`mt-2 rounded-lg border p-2 text-xs ${
                    formSudahDijawab
                      ? 'border-brand-200 bg-brand-50 text-brand-800'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  {formSudahDijawab ? (
                    <>
                      Kandidat ini <strong>sudah mengisi</strong> form kandidatnya. Menerbitkan yang
                      baru berarti dia diminta mengisi ulang dari kosong.
                    </>
                  ) : (
                    <>
                      Kandidat ini <strong>sudah pernah</strong> dikirimi form kandidat.
                      Menerbitkan yang baru <strong>mematikan tautan yang lama</strong> — kalau dia
                      sedang mengisinya, isiannya hilang.
                    </>
                  )}
                </p>
              )}

              <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sertakanForm}
                  disabled={!kirim}
                  onChange={(e) => setSertakanForm(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span>
                  Sertakan <strong>tautan form kandidat</strong> di undangan yang sama.
                  <span className="mt-0.5 block text-xs text-slate-500">
                    Satu surat, satu tautan — bukan surat kedua. Dua surat untuk satu orang berarti
                    satu di antaranya pasti ada yang lupa dibuka.
                    {!kirim && ' Tidak bisa dicentang selama undangannya tidak dikirim.'}
                  </span>
                </span>
              </label>

              {sertakanForm && kirim && (
                <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  Form bisa diisi selama
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={formHari}
                    onChange={(e) => setFormHari(Number(e.target.value))}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm"
                  />
                  hari sejak dikirim.
                </label>
              )}
            </>
          )}
        </div>
      </div>

      {/* -------------------------------------------------------- TOMBOL */}
      <div className="shrink-0 border-t border-slate-200 bg-slate-50/70 px-5 py-4">
        {error && (
          <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {/* Menyimpan tanpa mengirim berguna saat waktunya masih mungkin
            bergeser: undangan yang sebentar lagi ditarik lagi lebih buruk
            daripada belum ada undangan. */}
        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={kirim}
            onChange={(e) => setKirim(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-600"
          />
          <span>
            Kirim undangannya sekarang
            <span className="block text-xs text-slate-500">
              Dimatikan berarti jadwalnya cuma tersimpan — kandidat belum tahu apa-apa.
            </span>
          </span>
        </label>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            onClick={tutup}
            disabled={sibuk}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-white disabled:opacity-50"
          >
            Batal
          </button>
          <button
            onClick={mintaSimpan}
            disabled={!bisaSimpan || !jadwal.bolehDijadwalkan}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {/* Tulisannya menyebut APA YANG BENAR-BENAR AKAN TERKIRIM. Tombol
                yang cuma berbunyi "kirim undangan" sementara formnya ikut
                membuat orang mengira formnya belum berangkat, lalu dia
                menerbitkannya sekali lagi — dan yang kedua mematikan yang
                pertama. */}
            {sibuk
              ? 'Menyimpan…'
              : !kirim
                ? 'Simpan jadwalnya saja'
                : sertakanForm
                  ? t
                    ? 'Simpan & kirim ulang undangan + form'
                    : 'Simpan & kirim undangan + form'
                  : t
                    ? 'Simpan & kirim ulang undangan'
                    : 'Simpan & kirim undangan'}
          </button>
        </div>
      </div>

      {tanyaKirim && (
        <KonfirmasiKirim
          judul={t ? 'Kirim ulang undangan interview?' : 'Kirim undangan interview?'}
          jenisSurat={
            sertakanForm ? 'undangan interview beserta tautan form kandidat' : 'undangan interview'
          }
          penerima={[{ nama: jadwal.nama, email: jadwal.tujuan }]}
          sedang={sibuk}
          labelLanjut="Ya, simpan & kirim"
          catatan={
            <>
              Jadwalnya <strong>{mulai.replace('T', ' ')} WIB</strong>, {menit} menit
              {lokasi.trim() ? ` · ${lokasi.trim()}` : ''}.
              {sertakanForm && (
                <>
                  {' '}
                  Tautan form kandidat ikut diterbitkan di dalam undangan yang sama —{' '}
                  <strong>tautan form sebelumnya (kalau ada) akan mati.</strong>
                </>
              )}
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
