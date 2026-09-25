'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import KonfirmasiKirim from '@/app/hrd/_ui/KonfirmasiKirim';
import PilihJam from '@/app/hrd/_ui/PilihJam';

/**
 * Jadwal interview untuk kandidat yang diputuskan lanjut.
 *
 * Undangannya dikirim sebagai email berlampiran jadwal. Gmail mengenali lampiran
 * itu dan menampilkan kotak jadwal beserta tombol "Ya / Mungkin / Tidak"
 * langsung di dalam suratnya, lalu memasukkannya ke Google Calendar penerima —
 * termasuk kalender KANDIDAT, apa pun layanan email yang dia pakai.
 *
 * Panel ini hanya muncul untuk keputusan "Lanjut interview". Kandidat cadangan
 * memang tidak dijadwalkan dan tidak menerima surat apa pun; itu keputusan HRD,
 * dan tidak ada tombol di sini yang bisa melanggarnya tanpa sengaja.
 */

type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

export type JadwalTersimpan = {
  /** Format kotak isian browser dalam WIB, mis. "2026-08-20T14:00". */
  mulai: string;
  mulaiTeks: string;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  catatan: string | null;
  tamu: string[];
  /** Kapan undangannya terkirim. Kosong = jadwal tersimpan tapi belum dikirim. */
  terkirimPada: string | null;
};

const DURASI = [30, 45, 60, 90, 120] as const;

export function InterviewPanel({
  sessionId,
  nama,
  tujuan,
  jadwal,
  smtpSiap,
}: {
  sessionId: string;
  /** Nama kandidat, untuk penegasan sebelum undangannya berangkat. */
  nama: string;
  /** Alamat kandidat yang akan menerima undangan. null = tidak punya email. */
  tujuan: string | null;
  jadwal: JadwalTersimpan | null;
  smtpSiap: boolean;
}) {
  const router = useRouter();
  const [ubah, setUbah] = useState(jadwal === null);
  const [mulai, setMulai] = useState(jadwal?.mulai ?? '');
  const [menit, setMenit] = useState<number>(jadwal?.menit ?? 60);
  const [lokasi, setLokasi] = useState(jadwal?.lokasi ?? '');
  const [pewawancara, setPewawancara] = useState(jadwal?.pewawancara ?? '');
  const [catatan, setCatatan] = useState(jadwal?.catatan ?? '');
  const [tamu, setTamu] = useState((jadwal?.tamu ?? []).join(', '));
  const [kirim, setKirim] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilKirim | null>(null);
  // Surat internal untuk pewawancara & HRD — dilaporkan terpisah dari surat
  // kandidat, karena yang satu gagal tidak berarti yang lain ikut gagal.
  const [hasilInternal, setHasilInternal] = useState<HasilKirim | null>(null);
  /** Penegasan sebelum undangan interview berangkat. Lihat `KonfirmasiKirim`. */
  const [tanyaKirim, setTanyaKirim] = useState(false);

  /**
   * Alamat pewawancara dipisah koma. Dibersihkan di sini supaya kesalahan ketik
   * yang paling umum — spasi berlebih dan koma di ujung — tidak jadi alasan
   * seluruh penyimpanan ditolak server.
   */
  const daftarTamu = tamu
    .split(/[,;\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const tamuSalah = daftarTamu.filter((t) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t));

  const sudahLewat = mulai !== '' && new Date(`${mulai}:00+07:00`).getTime() <= Date.now();
  const bisaSimpan = mulai !== '' && !sudahLewat && tamuSalah.length === 0 && !busy;

  async function simpan() {
    setBusy(true);
    setError(null);
    setHasil(null);
    setHasilInternal(null);

    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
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
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Gagal menyimpan jadwal.');
      return;
    }
    // Jadwal tetap tersimpan walau undangannya gagal terkirim — hasilnya
    // ditampilkan apa adanya supaya HRD tahu perlu mengabari sendiri.
    setHasil((json.email as HasilKirim | undefined) ?? null);
    setHasilInternal((json.emailInternal as HasilKirim | undefined) ?? null);
    setUbah(false);
    router.refresh();
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Jadwal interview</h2>
      <p className="mt-1 text-sm text-slate-500">
        Undangannya dikirim ke kandidat sebagai email berisi jadwal. Kalau kandidat memakai Gmail,
        jadwalnya bisa langsung ditambahkan ke Google Calendar lewat tombol di dalam surat itu.
      </p>

      {!tujuan && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Kandidat ini tidak punya alamat email, jadi undangan tidak bisa dikirim. Jadwalnya tetap
          bisa disimpan sebagai catatan.
        </p>
      )}

      {!smtpSiap && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Pengaturan pengiriman email belum diisi, jadi undangan tidak akan terkirim. Jadwalnya tetap
          tersimpan dan bisa dikirim ulang setelah pengaturannya lengkap.
        </p>
      )}

      {hasil && (
        <p
          className={`mt-4 rounded border p-3 text-sm ${
            hasil.terkirim
              ? 'border-brand-200 bg-brand-50 text-brand-700'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          {hasil.terkirim ? (
            <>Undangan terkirim ke kandidat. Jadwalnya sudah ada di kotak suratnya.</>
          ) : (
            <>
              <strong>Jadwal tersimpan, tetapi undangannya tidak terkirim.</strong>{' '}
              {hasil.sebab === 'BELUM_DIATUR'
                ? 'Pengaturan pengiriman email belum diisi.'
                : hasil.alasan}{' '}
              Hubungi kandidat sendiri, lalu simpan ulang jadwal ini untuk mencoba mengirim lagi.
            </>
          )}
        </p>
      )}

      {/* Kegagalan surat internal ditampilkan terpisah dan tidak disamakan
          dengan kegagalan surat kandidat: yang ini hanya berarti pewawancara
          perlu dikabari lewat jalan lain, bukan kandidat kehilangan jadwalnya. */}
      {hasilInternal && !hasilInternal.terkirim && (
        <p className="mt-3 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Pemberitahuan ke pewawancara tidak terkirim.</strong>{' '}
          {hasilInternal.sebab === 'BELUM_DIATUR'
            ? 'Pengaturan pengiriman email belum diisi.'
            : hasilInternal.alasan}{' '}
          Kandidat tetap menerima undangannya — yang perlu Anda kabari sendiri hanya
          pewawancaranya.
        </p>
      )}

      {jadwal && !ubah && (
        <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-4">
          <p className="font-medium">{jadwal.mulaiTeks}</p>
          <dl className="mt-2 space-y-1 text-sm text-slate-600">
            <Baris label="Perkiraan" nilai={`${jadwal.menit} menit`} />
            <Baris label="Tempat" nilai={jadwal.lokasi} />
            <Baris label="Pewawancara" nilai={jadwal.pewawancara} />
            <Baris label="Diundang juga" nilai={jadwal.tamu.join(', ') || null} />
            <Baris label="Catatan" nilai={jadwal.catatan} />
          </dl>
          <p className="mt-2 text-xs text-slate-400">
            {jadwal.terkirimPada
              ? `Undangan terkirim ${jadwal.terkirimPada}.`
              : 'Undangan belum pernah terkirim.'}
          </p>
          <button
            onClick={() => setUbah(true)}
            className="mt-3 rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            Ubah jadwal
          </button>
        </div>
      )}

      {ubah && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="mulai">
                Tanggal &amp; jam <span className="text-status-critical">*</span>
              </label>
              {/* Tanggal & jam dipisah — lihat catatan di `PilihJam`. */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="mulai"
                  type="date"
                  value={mulai.slice(0, 10)}
                  onChange={(e) =>
                    setMulai(
                      e.target.value ? `${e.target.value}T${mulai.slice(11, 16) || '09:00'}` : '',
                    )
                  }
                  className="rounded border border-slate-300 px-3 py-2 text-sm"
                />
                <PilihJam
                  nilai={mulai.slice(11, 16)}
                  onUbah={(j) =>
                    setMulai(j && mulai.slice(0, 10) ? `${mulai.slice(0, 10)}T${j}` : '')
                  }
                />
              </div>
              <p className="mt-1 text-xs text-slate-400">Waktu Indonesia Barat (WIB), 24 jam.</p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="menit">
                Perkiraan lama
              </label>
              <select
                id="menit"
                value={menit}
                onChange={(e) => setMenit(Number(e.target.value))}
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm"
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
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="lokasi">
              Tempat atau tautan rapat
            </label>
            <input
              id="lokasi"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              placeholder="Kantor Infarm, atau tempelkan tautan Google Meet / Zoom"
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-slate-400">
              Aplikasi tidak membuat tautan rapat sendiri — buat dulu di Google Meet atau Zoom, lalu
              tempelkan di sini.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1 block text-sm font-medium text-slate-700"
                htmlFor="pewawancara"
              >
                Nama pewawancara
              </label>
              <input
                id="pewawancara"
                value={pewawancara}
                onChange={(e) => setPewawancara(e.target.value)}
                placeholder="mis. Ibu Sinta, Manajer Operasional"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-400">Muncul di surat supaya kandidat tahu akan bertemu siapa.</p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="tamu">
                Email pewawancara
              </label>
              <input
                id="tamu"
                value={tamu}
                onChange={(e) => setTamu(e.target.value)}
                placeholder="pisahkan dengan koma"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
              {tamuSalah.length > 0 ? (
                <p className="mt-1 text-xs text-red-600">
                  Bukan alamat email yang sah: {tamuSalah.join(', ')}
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-400">
                  Ikut menerima undangan yang sama, jadi jadwalnya masuk ke kalender mereka juga.
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="catatan">
              Catatan untuk kandidat
            </label>
            <textarea
              id="catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              rows={3}
              placeholder="mis. mohon membawa fotokopi ijazah, dan hadir 15 menit lebih awal."
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-slate-400">
              Ikut terbaca di kalender kandidat, jadi tulis yang memang boleh dilihat orang lain
              kalau layarnya sedang terbuka.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input
              type="checkbox"
              checked={kirim}
              onChange={(e) => setKirim(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-brand-600"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800">
                Kirim undangan sekarang
              </span>
              <span className="block text-xs text-slate-500">
                {tujuan
                  ? `Undangan dikirim ke ${tujuan}. Pemberitahuan terpisah dikirim ke pewawancara${daftarTamu.length ? ` (${daftarTamu.join(', ')})` : ''} dan kotak surat HRD — isinya berbeda, dan kandidat tidak melihat alamat mereka. Matikan kalau waktunya masih mungkin bergeser.`
                  : 'Kandidat tidak punya alamat email — jadwalnya hanya akan disimpan.'}
              </span>
            </span>
          </label>

          {sudahLewat && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Waktu itu sudah lewat. Undangan untuk jadwal yang sudah berlalu tidak muncul di
              kalender siapa pun.
            </p>
          )}

          {jadwal?.terkirimPada && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Kandidat sudah menerima undangan untuk jadwal sebelumnya. Menyimpan perubahan akan
              mengirim <strong>surat perubahan jadwal</strong>, dan jadwal lama di kalendernya
              diganti otomatis — bukan ditambah.
            </p>
          )}

          {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                // Penegasan hanya kalau undangannya memang berangkat. Tanpa
                // centangan kirim (atau tanpa alamat), tombol ini cuma
                // menyimpan jadwal.
                if (kirim && tujuan) {
                  setTanyaKirim(true);
                  return;
                }
                void simpan();
              }}
              disabled={!bisaSimpan}
              className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Menyimpan…' : kirim && tujuan ? 'Simpan & kirim undangan' : 'Simpan jadwal'}
            </button>
            {jadwal && (
              <button
                onClick={() => {
                  setUbah(false);
                  setMulai(jadwal.mulai);
                  setMenit(jadwal.menit);
                  setLokasi(jadwal.lokasi ?? '');
                  setPewawancara(jadwal.pewawancara ?? '');
                  setCatatan(jadwal.catatan ?? '');
                  setTamu(jadwal.tamu.join(', '));
                  setError(null);
                }}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              >
                Batal
              </button>
            )}
          </div>
        </div>
      )}

      {tanyaKirim && (
        <KonfirmasiKirim
          judul={jadwal ? 'Kirim ulang undangan interview?' : 'Kirim undangan interview?'}
          jenisSurat="undangan interview"
          penerima={[{ nama, email: tujuan }]}
          sedang={busy}
          labelLanjut="Ya, simpan & kirim"
          catatan={
            <>
              Jadwalnya <strong>{mulai.replace('T', ' ')} WIB</strong>, {menit} menit
              {lokasi.trim() ? ` · ${lokasi.trim()}` : ''}.
              {daftarTamu.length > 0 && (
                <>
                  {' '}
                  Pewawancara yang ikut dikabari: {daftarTamu.join(', ')}.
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
    </section>
  );
}

function Baris({ label, nilai }: { label: string; nilai: string | null }) {
  if (!nilai) return null;
  return (
    <div className="flex gap-2">
      <dt className="w-28 shrink-0 text-slate-400">{label}</dt>
      <dd className="text-slate-700">{nilai}</dd>
    </div>
  );
}
