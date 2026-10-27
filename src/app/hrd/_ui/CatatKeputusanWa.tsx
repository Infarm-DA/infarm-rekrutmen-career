'use client';

import { useEffect, useState } from 'react';
import Modal from './Modal';
import { SaklarSegmen } from './SaklarSegmen';
import { KotakPeringatan } from './KotakPeringatan';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import PilihJam from './PilihJam';
import Penegasan from './Penegasan';
import { bacaWaktuWib } from '@/lib/kalender';
import { periksaJamMenjawab } from '@/lib/riwayat-aturan';

/**
 * Pop-up "Catat keputusan" prescreening lewat WhatsApp (keputusan HRD
 * 20 Oktober 2026, siang — mockup `LolosCV-CatatKeputusan`).
 *
 * Jawaban kandidat ada di WhatsApp HRD dan TIDAK disimpan di aplikasi. Yang
 * dicatat di sini hanya: sikap kandidat terhadap SoW (keterangan saja, tidak
 * mengunci apa pun), catatan HRD, dan keputusannya.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 *  - **"Tidak lolos" tidak mencatat apa pun di sini.** Ia membuka jendela kabar
 *    penolakan yang sama dengan jalur lain (Email · WhatsApp · Tidak dikabari),
 *    dan keputusannya baru tercatat saat jendela itu dikirim — aksi
 *    `TOLAK_PRESCREENING_WA`, yang membawa sikap SoW-nya.
 *  - **Alasan Tidak lolos dipilih di jendela Tidak lolos** (dropdown, 26 Oktober
 *    2026); catatan di sini opsional dan ikut sebagai catatan tambahan.
 *    Dijaga server juga (`catatKeputusanWa()`).
 *  - **Boleh untuk kandidat yang belum dikirimi lewat aplikasi** — HRD bisa
 *    mengirim dari ponselnya sendiri. Ringkasannya lalu berbunyi "belum pernah
 *    dibuka lewat aplikasi", bukan dikarang.
 */

type Sow = 'SETUJU' | 'TIDAK_SETUJU' | 'BELUM';

type Ringkasan = {
  nama: string;
  posisi: string | null;
  waDibuka: { pada: string; oleh: string | null } | null;
  judulTemplate: string | null;
  sow: 'SETUJU' | 'TIDAK_SETUJU' | null;
};

const labelBagian = 'text-label font-semibold uppercase tracking-label text-soil';

const fmt = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));

export default function CatatKeputusanWa({
  lamaranId,
  tujuanLanjut,
  tutup,
  selesai,
  tidakLolos,
}: {
  lamaranId: string;
  /** Tulisan tombol "Lanjut ke …" — tab yang dihitung server. */
  tujuanLanjut: string;
  tutup: () => void;
  selesai: (kabar: string) => void;
  /** Membuka jendela kabar penolakan, membawa catatan, sikap SoW, dan jam jawaban (`YYYY-MM-DDTHH:mm` WIB). */
  tidakLolos: (catatan: string, sow: 'SETUJU' | 'TIDAK_SETUJU' | null, menjawabPada: string | null) => void;
}) {
  const [data, setData] = useState<Ringkasan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sow, setSow] = useState<Sow>('BELUM');
  const [catatan, setCatatan] = useState('');
  /**
   * Penegasan "Lanjut" (27 Oktober 2026, permintaan HRD): keputusan ini membuka
   * jalan ke psikotes. Sikap SoW yang dipilih dibacakan ulang, dan kalau bukan
   * "Setuju" diberi kotak amber — SoW tetap keterangan, tidak mengunci apa pun.
   */
  const [tanyaLanjut, setTanyaLanjut] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  // "Kandidat menjawab pada" (M2a): tanggal + jam dipisah, alasan yang sama
  // dengan jadwal interview — kotak jam bawaan peramban bisa tampil AM/PM.
  const [tglJawab, setTglJawab] = useState('');
  const [jamJawab, setJamJawab] = useState('');

  useEffect(() => {
    let batal = false;
    void fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'INFO_PRESCREENING_WA', lamaranId }),
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as Ringkasan & { message?: string };
        if (batal) return;
        if (!res.ok) {
          setError(json.message ?? 'Gagal memuat.');
          return;
        }
        setData(json);
        if (json.sow) setSow(json.sow);
      })
      .catch(() => !batal && setError('Jaringan terputus.'));
    return () => {
      batal = true;
    };
  }, [lamaranId]);

  const sowKirim = sow === 'BELUM' ? null : sow;

  // Kosong keduanya = tidak diisi (sah, selangnya dihitung bercampur).
  // Separuh terisi atau tidak masuk akal = tombol keputusan ditahan, supaya HRD
  // tidak mengira jamnya tercatat. Pemeriksanya sama dengan server.
  const menjawabPada = tglJawab && jamJawab ? `${tglJawab}T${jamJawab}` : null;
  const masalahJam = (() => {
    if (!tglJawab && !jamJawab) return null;
    if (!menjawabPada) return 'Lengkapi tanggal dan jamnya, atau kosongkan keduanya.';
    const d = bacaWaktuWib(menjawabPada);
    if (!d) return 'Tanggal atau jamnya tidak terbaca.';
    return periksaJamMenjawab(d, data?.waDibuka ? new Date(data.waDibuka.pada) : null, new Date());
  })();

  async function catat(hasil: 'LANJUT' | 'CADANGAN') {
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/lamaran/${lamaranId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CATAT_PRESCREENING_WA',
        hasil,
        sow: sowKirim,
        catatan: catatan.trim() || null,
        menjawabPada,
      }),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as { message?: string }) : {};
    setSibuk(false);
    if (!res || !res.ok) {
      setError(json.message ?? 'Keputusan tidak tersimpan.');
      return;
    }
    const nama = data?.nama ?? 'Kandidat';
    selesai(hasil === 'LANJUT' ? `${nama} lanjut — pindah ke tab ${tujuanLanjut}.` : `${nama} dicadangkan.`);
  }

  return (
    <>
    <Modal
      tutup={tutup}
      label="Catat keputusan prescreening"
      judul="Catat keputusan prescreening"
      keterangan={data ? `${data.nama} · ${data.posisi ?? 'belum dipetakan'} · mode WhatsApp` : 'Memuat…'}
      keteranganKaki={`“Lanjut” hanya memindahkan kandidat ke tab ${tujuanLanjut} — tidak mengirim apa pun.`}
      kaki={
        <>
          <button
            onClick={() => tidakLolos(catatan.trim(), sowKirim, menjawabPada)}
            disabled={!data || sibuk || masalahJam !== null}
            className={kelasTombol('bahaya', 'sedang')}
          >
            Tidak lolos
          </button>
          <button
            onClick={() => void catat('CADANGAN')}
            disabled={!data || sibuk || masalahJam !== null}
            className={kelasTombol('cadangan', 'sedang')}
          >
            Cadangan
          </button>
          <button
            onClick={() => setTanyaLanjut(true)}
            disabled={!data || sibuk || masalahJam !== null}
            className={kelasTombol('utama', 'sedang')}
          >
            {sibuk ? 'Menyimpan…' : `Lanjut ke ${tujuanLanjut.toLowerCase()}`}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <PeringatanDuaHrd lamaranIds={[lamaranId]} jendela="CATAT_KEPUTUSAN" />
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}

        <KotakPeringatan>
          <p>
            Jawaban kandidat ada di WhatsApp dan <strong>tidak disimpan di aplikasi</strong>. Baca jawabannya di
            sana, lalu catat keputusannya di sini.
          </p>
        </KotakPeringatan>

        <section>
          <p className={labelBagian}>Ringkasan</p>
          <dl className="mt-1.5 text-isi">
            <BarisKv label="Posisi">{data?.posisi ?? '—'}</BarisKv>
            <BarisKv label="WA dibuka">
              {data?.waDibuka
                ? `${fmt(data.waDibuka.pada)} WIB${data.waDibuka.oleh ? ` · oleh ${data.waDibuka.oleh}` : ''}`
                : 'belum pernah dibuka lewat aplikasi'}
            </BarisKv>
            <BarisKv label="Template">{data?.judulTemplate ?? '—'}</BarisKv>
          </dl>
        </section>

        <section>
          <p className={labelBagian}>SoW (Google Docs)</p>
          <div className="mt-1.5">
            <SaklarSegmen
              label="Sikap kandidat terhadap SoW"
              nilai={sow}
              onPilih={setSow}
              pilihan={[
                { kunci: 'SETUJU', teks: 'Setuju' },
                { kunci: 'TIDAK_SETUJU', teks: 'Tidak setuju' },
                { kunci: 'BELUM', teks: 'Belum menjawab' },
              ]}
            />
          </div>
          <p className="mt-1.5 text-meta text-tinta-redup">
            Keterangan saja — tidak mengunci apa pun. “Tidak setuju” tampil sebagai lencana amber.
          </p>
        </section>

        <section>
          <p className={labelBagian}>
            Kandidat menjawab pada{' '}
            <span className="font-normal normal-case tracking-normal text-tinta-redup">(opsional)</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Tanggal kandidat menjawab"
              value={tglJawab}
              onChange={(e) => setTglJawab(e.target.value)}
              className={KELAS_ISIAN}
            />
            <PilihJam nilai={jamJawab} onUbah={setJamJawab} />
            {(tglJawab || jamJawab) && (
              <button
                type="button"
                onClick={() => {
                  setTglJawab('');
                  setJamJawab('');
                }}
                className="text-meta text-tinta-redup underline"
              >
                Kosongkan
              </button>
            )}
          </div>
          {masalahJam ? (
            <p className="mt-1.5 text-meta text-rose-700">{masalahJam}</p>
          ) : (
            <p className="mt-1.5 text-meta text-tinta-redup">
              Lihat jam balasan kandidat di WhatsApp. Kalau diisi, lama tahap Lolos CV terpisah jadi waktu
              kandidat dan waktu HRD; kalau kosong, selangnya dihitung bercampur. Jawabannya sendiri tetap tidak
              disimpan.
            </p>
          )}
        </section>

        <label className="block">
          <span className={labelBagian}>
            Catatan HRD{' '}
            <span className="font-normal normal-case tracking-normal text-tinta-redup">
              (opsional · alasan Tidak lolos dipilih di langkah berikutnya · tidak pernah sampai ke kandidat)
            </span>
          </span>
          <textarea
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={3}
            maxLength={2000}
            className={`${KELAS_ISIAN} mt-1.5 w-full`}
          />
        </label>
      </div>
    </Modal>

    {tanyaLanjut && (
      <Penegasan
        judul={`Lanjutkan ke ${tujuanLanjut.toLowerCase()}?`}
        keterangan={data?.nama}
        labelLanjut={`Ya, lanjut ke ${tujuanLanjut.toLowerCase()}`}
        sedang={sibuk}
        galat={error}
        onBatal={() => setTanyaLanjut(false)}
        onLanjut={async () => {
          await catat('LANJUT');
          setTanyaLanjut(false);
        }}
      >
        <p className="m-0">
          <strong>{data?.nama ?? 'Kandidat'}</strong> dinyatakan lolos prescreening dan pindah ke tab{' '}
          <strong>{tujuanLanjut}</strong>. Belum ada yang dikirim.
        </p>
        <p className="m-0">
          Sikap terhadap SoW yang dicatat:{' '}
          <strong>{sow === 'SETUJU' ? 'Setuju' : sow === 'TIDAK_SETUJU' ? 'Tidak setuju' : 'Belum menjawab'}</strong>.
        </p>
        {sow !== 'SETUJU' && (
          <p className="m-0 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
            {sow === 'TIDAK_SETUJU'
              ? 'Kandidat menyatakan tidak setuju dengan SoW. Pastikan memang tetap dilanjutkan.'
              : 'Kandidat belum menyatakan sikap terhadap SoW. Pastikan ini disengaja, atau pilih sikapnya dulu.'}
          </p>
        )}
      </Penegasan>
    )}
    </>
  );
}

function BarisKv({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-zinc-100 py-[7px]">
      <dt className="text-tinta-redup">{label}</dt>
      <dd className="text-right text-tinta">{children}</dd>
    </div>
  );
}
