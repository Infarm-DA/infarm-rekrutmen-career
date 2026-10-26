'use client';

import { useState } from 'react';
import { KepalaModal } from './Modal';
import KonfirmasiKirim from './KonfirmasiKirim';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { Pilihan } from './Pilihan';
import { SaklarSegmen } from './SaklarSegmen';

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
  /**
   * Tamu yang diisikan lebih dulu untuk jadwal PERTAMA: user lowongan bertanda
   * "ikut interview" (Tahap H2). Kosong kalau sudah pernah dijadwalkan.
   * Opsional demi pemanggil lama.
   */
  tamuBawaan?: string[];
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
  peringatan,
}: {
  /** Peringatan di awal isi — mis. "cek nama" (26 Oktober 2026). */
  peringatan?: React.ReactNode;
  jadwal: JadwalSesi;
  tutup: () => void;
  /**
   * Dipanggil setelah jadwal tersimpan, supaya pemanggilnya menyegarkan.
   * `bukaWa` = kandidat dikabari lewat WhatsApp: pemanggil membuka panel WA.
   */
  selesai: (kabar: string, bukaWa?: boolean) => void;
}) {
  const t = jadwal.tersimpan;
  const [mulai, setMulai] = useState(t?.mulai ?? '');
  const [menit, setMenit] = useState<number>(t?.menit ?? 60);
  const [lokasi, setLokasi] = useState(t?.lokasi ?? '');
  const [pewawancara, setPewawancara] = useState(t?.pewawancara ?? '');
  const [catatan, setCatatan] = useState(t?.catatan ?? '');
  const [tamu, setTamu] = useState((t?.tamu ?? jadwal.tamuBawaan ?? []).join(', '));
  /**
   * Kabari kandidat lewat (26 Oktober 2026) — saklar yang sama dengan pop-up
   * kirim lain, menggantikan centang "Kirim undangannya sekarang":
   * Email (template email) · WhatsApp (panel WA dibuka sesudah simpan) ·
   * Tidak dikabari (jadwal disimpan saja, tidak ada yang dikirim).
   */
  const [kabar, setKabar] = useState<'EMAIL' | 'WHATSAPP' | 'TIDAK'>('EMAIL');
  const kirim = kabar !== 'TIDAK';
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
    // Penegasan hanya untuk EMAIL ke kandidat — di jalur WhatsApp yang menekan
    // kirim terakhir adalah HRD sendiri, di panel WA sesudahnya.
    if (kabar !== 'EMAIL') {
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
        kabar,
        // Formnya hanya boleh ikut kalau undangannya memang dikirim LEWAT EMAIL:
        // tautan yang terbit tanpa satu pun surat yang menyebutkannya adalah
        // tautan yang tidak pernah sampai ke siapa pun, dan masa berlakunya
        // sudah mulai berjalan. Pesan WhatsApp tidak membawanya.
        sertakanForm: kabar === 'EMAIL' && sertakanForm,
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
    const ikutForm = kabar === 'EMAIL' && sertakanForm ? ' Form kandidat ikut di dalam undangannya.' : '';
    selesai(
      kabar === 'TIDAK'
        ? 'Jadwal tersimpan. Undangannya BELUM dikirim — kandidat belum tahu jadwalnya, dan form kandidat belum diterbitkan.'
        : kabar === 'WHATSAPP'
          ? 'Jadwal tersimpan. Kandidat belum dikabari — kirim pesannya dari panel WhatsApp yang terbuka sekarang.'
          : !email
            ? 'Jadwal tersimpan, tetapi email ke kandidat TIDAK dikirim (jatah email per jam habis atau alamatnya kosong). Kabari kandidat sendiri.'
            : !email.terkirim
              ? `Jadwal tersimpan, tetapi undangannya tidak terkirim: ${email.alasan} Kabari kandidat sendiri.`
              : `Jadwal tersimpan dan undangannya terkirim ke kandidat.${ikutForm}`,
      kabar === 'WHATSAPP',
    );
  }

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      {/* Kepala baku pop-up (mockup Oktober 2026). */}
      <KepalaModal
        judul={t ? 'Ubah jadwal interview' : 'Atur jadwal interview'}
        tutup={tutup}
        keterangan={`${jadwal.nama} · ${[jadwal.posisi, jadwal.tujuan].filter(Boolean).join(' · ') || '—'}`}
      />

      {/* -------------------------------------------------- ISI YANG BERGULIR */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
        {peringatan}
        {/* Dijaga server juga (`SCHEDULE_INTERVIEW` menolak sesi yang bukan
            INTERVIEW). Ditampilkan di sini supaya sebabnya terbaca sebelum
            tombolnya ditekan, bukan sesudahnya. */}
        {!jadwal.bolehDijadwalkan && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            Kandidat ini belum diputuskan lanjut interview, jadi jadwalnya belum bisa dibuat.
            Putuskan dulu lewat <strong>Tinjau hasil</strong> di tab “Tes selesai”.
          </p>
        )}

        {t && (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
            <strong>Sudah dijadwalkan:</strong> {t.mulaiTeks} · {t.menit} menit.{' '}
            {t.terkirimPada
              ? 'Undangannya sudah terkirim.'
              : 'Undangannya belum pernah dikirim — kandidat belum tahu.'}
          </p>
        )}

        {!jadwal.tujuan && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            Kandidat ini tidak punya alamat email, jadi undangan tidak bisa dikirim. Jadwalnya tetap
            bisa disimpan sebagai catatan.
          </p>
        )}

        {!jadwal.smtpSiap && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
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
                className={`${KELAS_ISIAN}`}
              />
              <PilihJam
                nilai={mulai.slice(11, 16)}
                onUbah={(j) => setMulai(j && mulai.slice(0, 10) ? `${mulai.slice(0, 10)}T${j}` : '')}
              />
            </div>
            {sudahLewat && (
              <span className="mt-1 block text-meta text-rose-600">
                Waktunya sudah lewat. Undangan untuk waktu yang sudah lewat tidak muncul di kalender
                siapa pun.
              </span>
            )}
          </div>

          <div>
            <label className={labelIsian} htmlFor="jadwal-menit">
              Lama
            </label>
            <Pilihan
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
          {/* Aplikasi tidak membuatkan tautan rapat sendiri — kalau dikira bisa,
              HRD mengirim undangan tanpa tempat sama sekali. */}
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
              <span className="mt-1 block text-meta text-rose-600">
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
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
          <p className={judulKecil}>Form kandidat</p>

          {!jadwal.bisaKirimForm ? (
            <p className="mt-2 text-meta text-zinc-600">
              Sesi ini tidak terhubung ke lamaran mana pun, jadi form kandidatnya tidak bisa
              disusun — isinya diambil dari lowongan yang dilamar. Jadwalnya tetap bisa dikirim.
            </p>
          ) : (
            <>
              {jadwal.formSebelumnya && (
                <p
                  className={`mt-2 rounded-lg border p-2 text-meta ${
                    formSudahDijawab
                      ? 'border-brand-200 bg-brand-50 text-brand-800'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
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

              <label className="mt-2 flex cursor-pointer items-start gap-2 text-isi text-zinc-700">
                <input
                  type="checkbox"
                  checked={sertakanForm}
                  disabled={kabar !== 'EMAIL'}
                  onChange={(e) => setSertakanForm(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span>
                  Sertakan <strong>tautan form kandidat</strong> di undangan yang sama.
                  <span className="mt-0.5 block text-meta text-tinta-redup">
                    Satu surat, satu tautan — bukan surat kedua. Dua surat untuk satu orang berarti
                    satu di antaranya pasti ada yang lupa dibuka.
                    {kabar !== 'EMAIL' && ' Hanya ikut lewat email.'}
                  </span>
                </span>
              </label>

              {sertakanForm && kabar === 'EMAIL' && (
                <label className="mt-2 flex flex-wrap items-center gap-2 text-meta text-zinc-600">
                  Form bisa diisi selama
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={formHari}
                    onChange={(e) => setFormHari(Number(e.target.value))}
                    className={`${KELAS_ISIAN} w-20`}
                  />
                  hari sejak dikirim.
                </label>
              )}
            </>
          )}
        </div>
      </div>

      {/* -------------------------------------------------------- TOMBOL */}
      <div className="shrink-0 border-t border-zinc-100 bg-zinc-50 px-6 py-4">
        {error && (
          <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {error}
          </p>
        )}

        {/* "Tidak dikabari" berguna saat waktunya masih mungkin bergeser:
            undangan yang sebentar lagi ditarik lagi lebih buruk daripada belum
            ada undangan. */}
        <div>
          <p className={judulKecil}>Kabari kandidat lewat</p>
          <div className="mt-1.5">
            <SaklarSegmen
              label="Kabari kandidat lewat"
              nilai={kabar}
              onPilih={setKabar}
              pilihan={[
                { kunci: 'EMAIL', teks: 'Email' },
                { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                { kunci: 'TIDAK', teks: 'Tidak dikabari' },
              ]}
            />
          </div>
          <p className="mt-1.5 text-meta text-tinta-redup">
            {kabar === 'EMAIL'
              ? 'Email dari template undangan interview — tercatat terkirim atau gagal; yang gagal masuk Surat belum terkirim.'
              : kabar === 'WHATSAPP'
                ? 'Panel WhatsApp terbuka sesudah disimpan — Anda yang menekan kirim. Tidak ada catatan terkirim; form kandidat tidak ikut.'
                : 'Jadwalnya cuma tersimpan — kandidat dan pewawancara belum tahu apa-apa.'}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            onClick={tutup}
            disabled={sibuk}
            className={kelasTombol('sekunder', 'sedang')}
          >
            Batal
          </button>
          <button
            onClick={mintaSimpan}
            disabled={!bisaSimpan || !jadwal.bolehDijadwalkan}
            className={kelasTombol('utama', 'sedang')}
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
                : kabar === 'WHATSAPP'
                  ? 'Simpan & buka WhatsApp'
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
