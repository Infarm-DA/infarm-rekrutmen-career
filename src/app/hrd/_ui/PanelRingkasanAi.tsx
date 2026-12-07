'use client';

import { useCallback, useEffect, useState } from 'react';
import { KALIMAT_AI_OFF, KALIMAT_KIRIMAN_AI } from '@/lib/ai/ai-aturan';

/**
 * Tab "Ringkasan untuk user" di Tinjau hasil (putaran 5) — PERSIS mockup
 * `AiTinjauRingkasan`, tiga keadaan: belum ada · draf AI (bisa disunting, belum
 * ikut ke user) · disetujui. Menyimpang dari mockup sejak 7 Desember 2026 (keputusan
 * pemilik): tombol ringkasan di dalam kartu, kaki keputusan kandidat tetap tampil.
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
const b2 = 'whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-isi text-jendela-teks transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50';
const b1 =
  'whitespace-nowrap rounded-lg bg-jendela-hijau px-3.5 py-1.5 text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-50';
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
  // AI OFF: ringkasan yang sudah ada hanya dibaca — tanpa satu tombol pun.
  const bacaSaja = data !== null && !data.nyala;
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
      {/* Seragam dengan tab lain (7 Desember 2026): latar & kartu putih yang sama. Tombol ringkasan
          di dalam kartunya — kaki jendela tetap milik keputusan kandidat. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-jendela-latar px-7 pb-5 pt-3">
        <div className={`flex min-h-[260px] flex-col rounded-xl border border-zinc-200 bg-white p-4 ${draf && !bacaSaja ? 'flex-1' : ''}`} data-kartu-ringkasan>
        {galat && (
          <p role="alert" className="m-0 mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {galat}
          </p>
        )}
        {!data ? (
          !galat && <p className="py-8 text-center text-isi text-tinta-redup">Membaca ringkasan…</p>
        ) : bacaSaja ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3" data-ringkasan-baca-saja>
            {r && (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={`${PL} ${r.status === 'DISETUJUI' ? 'bg-brand-100 text-brand-800' : 'bg-biru-100 text-biru-800'}`}>
                    {r.status === 'DISETUJUI' ? 'Disetujui' : 'Draf AI · belum disetujui'}
                  </span>
                  <span className="text-meta text-jendela-abu">
                    {r.status === 'DISETUJUI'
                      ? `oleh ${r.disetujuiOleh ?? 'HRD'}${r.disetujuiPada ? ` · ${WAKTU.format(new Date(r.disetujuiPada))}` : ''}`
                      : r.disusunPada
                        ? `disusun ${WAKTU.format(new Date(r.disusunPada))}`
                        : ''}
                  </span>
                </div>
                <div tabIndex={0} className={`${TA} min-h-[120px] overflow-y-auto whitespace-pre-line bg-zinc-50`}>{r.isi}</div>
              </>
            )}
            <p className="m-0 text-meta text-jendela-abu">{KALIMAT_AI_OFF}</p>
          </div>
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
          <div className="flex min-h-0 flex-1 flex-col gap-3">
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
            {/* Kotaknya bergulir SENDIRI (7 Desember 2026, keputusan pemilik): baris keadaan di atas
                dan kalimat "Periksa…" di bawah selalu terlihat. Tingginya MINTA 60% layar lalu
                menyusut kalau jendelanya mentok — tanpa dasar ini jendela cuma setinggi min-h
                dan kotaknya gepeng. */}
            <textarea
              aria-label="Ringkasan untuk user"
              value={isi}
              onChange={(e) => setIsi(e.target.value)}
              className={`${TA} min-h-[120px] flex-[1_1_60vh] resize-none overflow-y-auto`}
            />
            <p className="m-0 text-meta text-jendela-abu">Periksa setiap kalimat terhadap tab hasil. AI tidak boleh menambah kesimpulan yang tidak ada di tafsir.</p>
          </div>
        ) : (
          // 3 · Sudah disetujui
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`${PL} bg-brand-100 text-brand-800`}>Disetujui</span>
              <span className="text-meta text-jendela-abu">
                oleh {r.disetujuiOleh ?? 'HRD'}
                {r.disetujuiPada ? ` · ${WAKTU.format(new Date(r.disetujuiPada))}` : ''} · ikut dikirim saat &quot;Kirim hasil ke user&quot;
              </span>
            </div>
            <div tabIndex={0} className={`${TA} min-h-[120px] overflow-y-auto whitespace-pre-line bg-zinc-50`}>{r.isi}</div>
          </div>
        )}
        {data && r && !bacaSaja && (
          <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2.5 border-t border-jendela-garis-bagian pt-3">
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
        </div>
      </div>
    </>
  );
}
