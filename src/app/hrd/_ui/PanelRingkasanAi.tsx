'use client';

import { useCallback, useEffect, useState } from 'react';
import { KALIMAT_KIRIMAN_AI } from '@/lib/ai/ai-aturan';

/**
 * Tab "Ringkasan untuk user" di Tinjau hasil (putaran 5) — PERSIS mockup
 * `AiTinjauRingkasan`, tiga keadaan: belum ada · draf AI (bisa disunting, belum
 * ikut ke user) · disetujui. Menggambar isi yang bergulir DAN kakinya sendiri —
 * di tab ini kaki keputusan Tinjau hasil diganti kaki ringkasan (mockup).
 *
 * Masukan ke AI dirakit server (skor & tafsir saja); layar hanya menekan Susun.
 */

type Ringkasan = {
  id: string;
  isi: string;
  status: 'DRAF' | 'DISETUJUI';
  model: string | null;
  promptVersi: number | null;
  disusunPada: string | null;
  disetujuiPada: string | null;
  disetujuiOleh: string | null;
};
type Data = { nyala: boolean; bolehSusun: boolean; sebabTidakSusun: string | null; ringkasan: Ringkasan | null };

const WAKTU = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const b2 = 'whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-isi text-jendela-teks transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50';
const b1 =
  'whitespace-nowrap rounded-lg bg-jendela-hijau px-3.5 py-2 text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-50';
const PL = 'whitespace-nowrap rounded-full px-2.5 py-[3px] text-meta';
const TA = 'box-border w-full rounded-lg border border-jendela-garis-isian bg-white px-3.5 py-3 text-dasar leading-relaxed text-jendela-teks';

export function PanelRingkasanAi({ sesiId }: { sesiId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [isi, setIsi] = useState('');
  const [ubah, setUbah] = useState(false);

  const muat = useCallback(async () => {
    const res = await fetch(`/api/hrd/sessions/${sesiId}/ringkasan-ai`).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setGalat((j as { message?: string }).message ?? 'Ringkasan belum bisa dibaca.');
      return;
    }
    setData(j as Data);
    setIsi((j as Data).ringkasan?.isi ?? '');
    setUbah(false);
  }, [sesiId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  async function kirim(body: Record<string, unknown>, kunci: string) {
    setSibuk(kunci);
    setGalat(null);
    const res = await fetch(`/api/hrd/sessions/${sesiId}/ringkasan-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setSibuk(null);
    if (!res?.ok) {
      setGalat((j as { message?: string }).message ?? 'Gagal. Coba lagi.');
      return;
    }
    await muat();
  }

  const r = data?.ringkasan ?? null;
  const disetujui = r?.status === 'DISETUJUI' && !ubah;
  const draf = r && !disetujui;
  const berubah = r ? isi !== r.isi : false;
  const tombolSusun = (teks: string, kelas: string) => (
    <button
      type="button"
      className={kelas}
      disabled={!data?.bolehSusun || sibuk !== null}
      title={data?.sebabTidakSusun ?? undefined}
      onClick={() => void kirim({ aksi: 'SUSUN' }, 'susun')}
    >
      {sibuk === 'susun' ? 'Menyusun…' : teks}
    </button>
  );

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white px-7 py-5">
        {galat && (
          <p role="alert" className="m-0 mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {galat}
          </p>
        )}
        {!data ? (
          !galat && <p className="py-8 text-center text-isi text-tinta-redup">Membaca ringkasan…</p>
        ) : !r ? (
          // 1 · Belum ada ringkasan
          <div className="flex flex-col items-start gap-3">
            <p className="m-0 text-dasar text-jendela-teks">
              Ringkasan singkat yang ikut dikirim ke user bersama hasil tes. Disusun AI <strong className="font-semibold">hanya dari skor &amp; tafsir yang sudah ada</strong>,
              lalu Anda tinjau sebelum dikirim.
            </p>
            {tombolSusun('Susun ringkasan (AI)', b1)}
            {!data.bolehSusun && data.sebabTidakSusun && <p className="m-0 text-meta text-amber-800">{data.sebabTidakSusun}</p>}
            <p className="m-0 text-meta text-jendela-abu">{KALIMAT_KIRIMAN_AI}</p>
          </div>
        ) : draf ? (
          // 2 · Draf AI — bisa disunting, belum ikut ke user
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {r.status === 'DISETUJUI' ? (
                <span className={`${PL} bg-brand-100 text-brand-800`}>Disetujui · sedang diubah</span>
              ) : (
                <span className={`${PL} bg-biru-100 text-biru-800`}>Draf AI · belum disetujui</span>
              )}
              <span className="text-meta text-jendela-abu">
                {[r.disusunPada ? `disusun ${WAKTU.format(new Date(r.disusunPada))}` : null, r.promptVersi ? `prompt versi ${r.promptVersi}` : null, r.model]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            {/* Kotaknya mengisi sisa jendela dan ikut memanjang sesuai isinya (7 Desember 2026, permintaan
                pemilik): setiap kalimat harus diperiksa, jadi yang bergulir panelnya, bukan kotak di dalamnya.
                Div tak terlihat di sel grid yang sama yang menentukan tingginya. */}
            <div className="grid flex-1 grid-cols-1">
              <div aria-hidden className={`${TA} invisible col-start-1 row-start-1 min-h-[260px] whitespace-pre-wrap break-words`}>{`${isi}
`}</div>
              <textarea
                aria-label="Ringkasan untuk user"
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                className={`${TA} col-start-1 row-start-1 h-full resize-none overflow-hidden break-words`}
              />
            </div>
            <p className="m-0 text-meta text-jendela-abu">Periksa setiap kalimat terhadap tab hasil. AI tidak boleh menambah kesimpulan yang tidak ada di tafsir.</p>
          </div>
        ) : (
          // 3 · Sudah disetujui
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`${PL} bg-brand-100 text-brand-800`}>Disetujui</span>
              <span className="text-meta text-jendela-abu">
                oleh {r.disetujuiOleh ?? 'HRD'}
                {r.disetujuiPada ? ` · ${WAKTU.format(new Date(r.disetujuiPada))}` : ''} · ikut dikirim saat &quot;Kirim hasil ke user&quot;
              </span>
            </div>
            <div className={`${TA} whitespace-pre-line bg-zinc-50`}>{r.isi}</div>
          </div>
        )}
      </div>
      {data && r && (
        <div className="flex shrink-0 items-center gap-2.5 border-t border-jendela-garis-kepala bg-zinc-50 px-7 py-3.5">
          {disetujui ? (
            <>
              <span className="flex-1 text-meta text-jendela-abu">
                Sudah terkirim ke user? Ringkasan dibekukan bersama hasilnya; perubahan hanya untuk kiriman berikutnya.
              </span>
              <button type="button" className={b2} onClick={() => setUbah(true)}>
                Ubah
              </button>
            </>
          ) : (
            <>
              {r.status === 'DISETUJUI' ? (
                <button
                  type="button"
                  className={b2}
                  onClick={() => {
                    setIsi(r.isi);
                    setUbah(false);
                  }}
                >
                  Batal
                </button>
              ) : (
                tombolSusun('Susun ulang', b2)
              )}
              <span className="flex-1" />
              <button
                type="button"
                className={b2}
                disabled={sibuk !== null || !isi.trim() || (!berubah && r.status === 'DRAF')}
                onClick={() => void kirim({ aksi: 'SIMPAN', isi, idDilihat: r.id }, 'simpan')}
              >
                {sibuk === 'simpan' ? 'Menyimpan…' : 'Simpan draf'}
              </button>
              <button type="button" className={b1} disabled={sibuk !== null || !isi.trim()} onClick={() => void kirim({ aksi: 'SETUJUI', isi, idDilihat: r.id }, 'setujui')}>
                {sibuk === 'setujui' ? 'Menyimpan…' : 'Setujui untuk user'}
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
