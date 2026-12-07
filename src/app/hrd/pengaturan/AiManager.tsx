'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '../_ui/Modal';
import { awalBulanDepan, bacaUsd, kalimatBiaya, periksaAturan, periksaPrompt, tulisUsd } from '@/lib/ai/ai-aturan';
import { bacaTarif, periksaModelLain, PILIHAN_LAINNYA, tulisUsdRinci, type ModelLain, type TokenDipakai } from '@/lib/ai/tarif';

/**
 * Pengaturan → AI (putaran 5) — PERSIS mockup `mockup-fitur-berikutnya/AiPengaturan`.
 * Kartu "Ringkasan psikotes untuk user": saklar OFF/ON (K8, 4 Desember 2026), Penyedia & model, Kunci API
 * (tersamar, Ganti kunci), Prompt berversi (Lihat & ubah · Riwayat versi), Berkas aturan
 * (Ganti berkas), Batas biaya (bilah; 80% peringatan, 100% berhenti), Uji dengan contoh
 * hasil, kaki "Terakhir diubah". Kartu "Chatbot HRD" redup — Belum tersedia.
 *
 * HRD biasa: semua terlihat, tidak ada tombol yang bisa ditekan; route menjaga (403).
 */

export type VersiPrompt = { versi: number; isi: string; keterangan: string | null; aktif: boolean; aktifSejak: string | null; dibuatOleh: string | null; createdAt: string };
export type BarisRiwayat = { id: string; teks: string; oleh: string; pada: string };

export type PilihanPenyedia = { kode: string; nama: string; model: string[]; tanpaKunci: boolean; kunciAkhir: string | null; lain: ModelLain | null };

export type DataAi = {
  nyala: boolean;
  penyedia: string | null;
  model: string | null;
  kunciAkhir: string | null;
  bisaEnkripsi: boolean;
  aturanNama: string;
  aturanIsi: string;
  aturanBawaan: boolean;
  batasSen: number | null;
  terpakaiSen: number;
  tingkat: 'TANPA_BATAS' | 'AMAN' | 'PERINGATAN' | 'HABIS';
  persen: number;
  halangan: string | null;
  penyediaPilihan: PilihanPenyedia[];
  prompt: VersiPrompt[];
  riwayat: BarisRiwayat[];
  terakhir: string | null;
  sekarangIso: string;
};

const KARTU = 'overflow-hidden rounded-xl border border-jendela-garis-kepala bg-white shadow';
const HD = 'flex items-center gap-3 border-b border-jendela-garis-bagian px-5 py-4';
const GR = 'grid grid-cols-[200px_minmax(0,1fr)] items-center gap-x-5 gap-y-3.5 px-5 py-[18px] text-dasar';
const K = 'text-isi text-jendela-abu';
const IN = 'box-border h-[38px] min-w-[260px] rounded-lg border border-jendela-garis-isian bg-white px-3 text-dasar text-jendela-teks disabled:bg-zinc-50 disabled:text-jendela-abu';
const BT = 'whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-3 py-[7px] text-isi text-jendela-teks transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50';
const UTAMA =
  'rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-50';
const KECIL = 'text-meta text-jendela-abu';

const TGL = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' });
const TGL_JAM = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function AiManager({ data, bolehUbah }: { data: DataAi; bolehUbah: boolean }) {
  const router = useRouter();
  const [sedang, setSedang] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [jendela, setJendela] = useState<null | 'kunci' | 'prompt' | 'riwayat' | 'aturan' | 'batas' | 'uji'>(null);
  const [hasilUji, setHasilUji] = useState<{ teks: string; masukan: string; model: string; promptVersi: number; biayaUsd: number; token: TokenDipakai } | null>(null);
  /** Penyedia yang "Lainnya — ketik ID model"-nya sedang diisi. */
  const [lainFor, setLainFor] = useState<PilihanPenyedia | null>(null);

  async function kirim(body: Record<string, unknown>, kunci: string): Promise<Record<string, unknown> | null> {
    setSedang(kunci);
    setGalat(null);
    const res = await fetch('/api/hrd/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const json = (res ? await res.json().catch(() => ({})) : {}) as Record<string, unknown>;
    setSedang(null);
    if (!res?.ok) {
      setGalat((json.message as string) ?? 'Gagal menyimpan. Coba lagi.');
      return null;
    }
    router.refresh();
    return json;
  }

  const aktif = data.prompt.find((p) => p.aktif) ?? data.prompt[0] ?? null;
  const pilihanPenyedia = data.penyediaPilihan;
  const penyediaIni = pilihanPenyedia.find((p) => p.kode === data.penyedia) ?? null;
  const belumAdaPenyedia = pilihanPenyedia.length === 0;
  const peringatanBiaya = kalimatBiaya(data.tingkat, awalBulanDepan(new Date(data.sekarangIso)));

  return (
    <div className="flex flex-col gap-4">
      {galat && (
        <p role="alert" className="m-0 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-isi text-jendela-merah">
          {galat}
        </p>
      )}
      <section className={KARTU}>
        <div className={HD}>
          <div>
            <h2 className="m-0 font-sans text-[15px] font-semibold text-jendela-teks">Ringkasan psikotes untuk user</h2>
            <p className="m-0 mt-1 text-isi text-jendela-abu">Tombol &quot;Susun ringkasan (AI)&quot; di Tinjau hasil. Selalu ditinjau HRD sebelum ikut ke user.</p>
          </div>
          <span className="ml-auto flex items-center gap-2 text-isi text-jendela-teks">
            {belumAdaPenyedia ? (
              <span className="text-jendela-abu">Belum ada penyedia AI</span>
            ) : (
              <>
                OFF
                <button
                  type="button"
                  role="switch"
                  aria-checked={data.nyala}
                  aria-label="Ringkasan psikotes untuk user"
                  title={!data.nyala && data.halangan ? data.halangan : undefined}
                  disabled={!bolehUbah || sedang !== null || (!data.nyala && data.halangan !== null)}
                  onClick={() => void kirim({ action: 'SAKLAR', nyala: !data.nyala }, 'saklar')}
                  className={`relative inline-block h-[22px] w-10 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${data.nyala ? 'bg-jendela-hijau' : 'bg-zinc-300'}`}
                >
                  <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-all ${data.nyala ? 'right-[3px]' : 'left-[3px]'}`} />
                </button>
                ON
              </>
            )}
          </span>
        </div>
        {!data.nyala && data.halangan && !belumAdaPenyedia && (
          <p className="m-0 border-b border-jendela-garis-bagian bg-zinc-50 px-5 py-2 text-meta text-jendela-abu">Belum bisa ON: {data.halangan}</p>
        )}
        {peringatanBiaya && (
          <p role="status" className="m-0 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-isi text-amber-800">
            {peringatanBiaya}
          </p>
        )}
        <div className={GR}>
          <span className={K}>Penyedia &amp; model</span>
          <span>
            {belumAdaPenyedia ? (
              <span className="text-isi text-jendela-abu">Belum ada penyedia AI</span>
            ) : (
              <select
                className={IN}
                aria-label="Penyedia & model"
                disabled={!bolehUbah || sedang !== null}
                value={data.penyedia && data.model ? `${data.penyedia}|${data.model}` : ''}
                onChange={(e) => {
                  const [penyedia, model] = e.target.value.split('|');
                  if (model === PILIHAN_LAINNYA) setLainFor(pilihanPenyedia.find((p) => p.kode === penyedia) ?? null);
                  else if (penyedia && model) void kirim({ action: 'PENYEDIA', penyedia, model }, 'penyedia');
                }}
              >
                {!data.penyedia && <option value="">Pilih penyedia…</option>}
                {pilihanPenyedia.flatMap((p) => [
                  // Model yang pernah diketik ("Lainnya") ikut sebagai pilihan biasa.
                  ...[...p.model, ...(p.lain && !p.model.includes(p.lain.model) ? [p.lain.model] : [])].map((m) => (
                    <option key={`${p.kode}|${m}`} value={`${p.kode}|${m}`}>
                      {p.nama} · {m}
                    </option>
                  )),
                  ...(p.tanpaKunci
                    ? []
                    : [
                        <option key={`${p.kode}|lain`} value={`${p.kode}|${PILIHAN_LAINNYA}`}>
                          {p.nama} · Lainnya — ketik ID model
                        </option>,
                      ]),
                ])}
              </select>
            )}
            {penyediaIni?.lain && penyediaIni.lain.model === data.model && (
              <span className={`${KECIL} mt-1 block`}>
                Tarif isian admin: US$ {String(penyediaIni.lain.masukan).replace('.', ',')} masukan · US$ {String(penyediaIni.lain.keluaran).replace('.', ',')} keluaran per 1 juta token
              </span>
            )}
          </span>

          <span className={K}>Kunci API</span>
          <span className="flex flex-wrap items-center gap-2.5">
            {/* Selalu tampil (mockup). Penyedia Uji tidak memakai kuncinya — dikatakan, tidak disembunyikan. */}
            <code className="rounded-md bg-zinc-100 px-2.5 py-1.5 text-isi">{data.kunciAkhir ? `••••••••••••${data.kunciAkhir}` : 'belum ada'}</code>
            <button
              type="button"
              className={BT}
              disabled={!bolehUbah || !data.bisaEnkripsi || sedang !== null || pilihanPenyedia.every((p) => p.tanpaKunci)}
              onClick={() => setJendela('kunci')}
            >
              Ganti kunci
            </button>
            <span className={KECIL}>
              {data.bisaEnkripsi ? 'tersimpan terenkripsi; tidak bisa dilihat lagi' : 'Kunci enkripsi server belum diatur — kunci API belum bisa disimpan.'}
              {penyediaIni?.tanpaKunci ? ` · tidak dipakai penyedia ${penyediaIni.nama}` : ''}
            </span>
          </span>

          <span className={K}>Prompt</span>
          <span className="flex flex-wrap items-center gap-2.5">
            <span>
              {aktif
                ? [`Versi ${aktif.versi}`, aktif.aktifSejak ? `aktif sejak ${TGL.format(new Date(aktif.aktifSejak))}` : null, aktif.keterangan].filter(Boolean).join(' · ')
                : 'Versi 1 · sementara — menunggu teks HRD (psikolog)'}
            </span>
            <button type="button" className={BT} onClick={() => setJendela('prompt')}>
              {bolehUbah ? 'Lihat & ubah' : 'Lihat'}
            </button>
            <button type="button" className={BT} onClick={() => setJendela('riwayat')}>
              Riwayat versi
            </button>
          </span>

          <span className={K}>Berkas aturan</span>
          <span className="flex flex-wrap items-center gap-2.5">
            <span>
              {data.aturanNama} · &quot;jangan mengarang teks psikometri&quot;{data.aturanBawaan ? ' · bawaan aplikasi' : ''}
            </span>
            <button type="button" className={BT} onClick={() => setJendela('aturan')}>
              {bolehUbah ? 'Ganti berkas' : 'Lihat'}
            </button>
          </span>

          <span className={K}>Batas biaya</span>
          <span className="flex flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-2.5">
              <span>
                {tulisUsd(data.terpakaiSen)} dari {data.batasSen === null ? 'tanpa batas' : tulisUsd(data.batasSen)} per bulan
              </span>
              <button type="button" className={BT} disabled={!bolehUbah || sedang !== null} onClick={() => setJendela('batas')}>
                Ubah batas
              </button>
            </span>
            <span className="block h-2 w-[360px] overflow-hidden rounded-full bg-zinc-100" aria-hidden>
              <span
                className={`block h-full ${data.tingkat === 'HABIS' ? 'bg-rose-600' : data.tingkat === 'PERINGATAN' ? 'bg-amber-500' : 'bg-jendela-hijau'}`}
                style={{ width: `${data.batasSen === null ? 0 : data.persen}%` }}
              />
            </span>
            <span className={KECIL}>80% → admin diberi peringatan · 100% → fitur berhenti sampai bulan berikutnya</span>
          </span>

          <span className={K}>Uji</span>
          <span className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              className={BT}
              disabled={!bolehUbah || sedang !== null || data.halangan !== null || data.tingkat === 'HABIS'}
              onClick={async () => {
                const r = await kirim({ action: 'UJI' }, 'uji');
                if (r) {
                  setHasilUji(r as unknown as typeof hasilUji);
                  setJendela('uji');
                }
              }}
            >
              {sedang === 'uji' ? 'Menguji…' : 'Uji dengan contoh hasil'}
            </button>
            <span className={KECIL}>memakai hasil contoh, tidak menyentuh data kandidat</span>
          </span>
        </div>
        <div className="flex justify-end bg-zinc-50 px-5 py-2.5 text-meta text-jendela-abu">
          {data.terakhir ? `Terakhir diubah ${data.terakhir}` : 'Belum pernah diubah'}
        </div>
      </section>

      <section className={`${KARTU} opacity-75`}>
        <div className={HD}>
          <div>
            <h2 className="m-0 font-sans text-[15px] font-semibold text-jendela-teks">Chatbot HRD</h2>
            <p className="m-0 mt-1 text-isi text-jendela-abu">Tanya-jawab untuk HRD, hanya membaca data. Menyusul sesudah Ringkasan psikotes.</p>
          </div>
          <span className="ml-auto whitespace-nowrap rounded-full bg-zinc-100 px-2.5 py-[3px] text-meta text-zinc-700">Belum tersedia</span>
        </div>
      </section>

      {lainFor && (
        <JendelaLain
          penyedia={lainFor}
          tutup={() => setLainFor(null)}
          simpan={(model, masukan, keluaran) => kirim({ action: 'PENYEDIA', penyedia: lainFor.kode, model, lain: { masukan, keluaran } }, 'penyedia')}
        />
      )}
      {jendela === 'kunci' && (
        <JendelaKunci
          pilihan={pilihanPenyedia.filter((p) => !p.tanpaKunci)}
          awal={data.penyedia}
          tutup={() => setJendela(null)}
          simpan={(penyedia, kunci) => kirim({ action: 'KUNCI', penyedia, kunci }, 'kunci')}
        />
      )}
      {jendela === 'prompt' && aktif && (
        <JendelaPrompt aktif={aktif} bolehUbah={bolehUbah} tutup={() => setJendela(null)} simpan={(isi, keterangan) => kirim({ action: 'PROMPT', isi, keterangan }, 'prompt')} />
      )}
      {jendela === 'riwayat' && <JendelaRiwayat prompt={data.prompt} riwayat={data.riwayat} tutup={() => setJendela(null)} />}
      {jendela === 'aturan' && (
        <JendelaAturan
          nama={data.aturanNama}
          isi={data.aturanIsi}
          bawaan={data.aturanBawaan}
          bolehUbah={bolehUbah}
          tutup={() => setJendela(null)}
          simpan={(nama, isi) => kirim({ action: 'ATURAN', nama, isi }, 'aturan')}
        />
      )}
      {jendela === 'batas' && <JendelaBatas batasSen={data.batasSen} tutup={() => setJendela(null)} simpan={(batas) => kirim({ action: 'BATAS', batas }, 'batas')} />}
      {jendela === 'uji' && hasilUji && (
        <Modal judul="Uji dengan contoh hasil" keterangan={`Penyedia ${penyediaIni?.nama ?? '—'} · ${hasilUji.model} · prompt versi ${hasilUji.promptVersi}`} tutup={() => setJendela(null)}>
          <p className="m-0 mb-1.5 text-label font-semibold uppercase tracking-label text-jendela-abu">Yang dikirim ke AI (contoh)</p>
          <pre className="m-0 mb-4 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-meta text-jendela-teks">{hasilUji.masukan}</pre>
          <p className="m-0 mb-1.5 text-label font-semibold uppercase tracking-label text-jendela-abu">Jawaban</p>
          <div className="whitespace-pre-line rounded-lg border border-jendela-garis-isian p-3 text-dasar leading-relaxed">{hasilUji.teks}</div>
          <p className="m-0 mt-3 text-meta text-jendela-abu" data-biaya-uji>
            Perkiraan biaya panggilan ini: {tulisUsdRinci(hasilUji.biayaUsd)} ({hasilUji.token.masukan + hasilUji.token.bacaCache + hasilUji.token.tulisCache} token masukan ·{' '}
            {hasilUji.token.keluaran} token keluaran)
          </p>
        </Modal>
      )}
    </div>
  );
}

/** "Lainnya — ketik ID model": model baru dipakai tanpa mengubah kode; kedua tarif WAJIB (dasar batas biaya). */
function JendelaLain({
  penyedia,
  tutup,
  simpan,
}: {
  penyedia: PilihanPenyedia;
  tutup: () => void;
  simpan: (model: string, masukan: string, keluaran: string) => Promise<unknown>;
}) {
  const angka = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));
  const [model, setModel] = useState(penyedia.lain?.model ?? '');
  const [masukan, setMasukan] = useState(angka(penyedia.lain?.masukan));
  const [keluaran, setKeluaran] = useState(angka(penyedia.lain?.keluaran));
  const [sibuk, setSibuk] = useState(false);
  const salah = periksaModelLain({ model, masukan, keluaran }, penyedia.model);
  const isian = (label: string, nilai: string, ubah: (v: string) => void) => (
    <label className="block">
      <span className="mb-1.5 block text-meta text-jendela-abu">{label}</span>
      <input
        value={nilai}
        onChange={(e) => ubah(e.target.value)}
        inputMode="decimal"
        placeholder="mis. 2 atau 0,10"
        className={`${IN} !min-w-0 w-full ${nilai.trim() && bacaTarif(nilai) === null ? '!border-rose-600' : ''}`}
      />
    </label>
  );
  return (
    <Modal
      judul={`Model lain — ${penyedia.nama}`}
      keterangan="Salin ID model dan tarifnya persis dari dokumentasi penyedia. Tarif dipakai menghitung batas biaya."
      tutup={tutup}
      kaki={
        <>
          {salah && <span className="mr-auto text-isi text-jendela-abu">{salah}</span>}
          <button type="button" className={BT} onClick={tutup}>
            Batal
          </button>
          <button
            type="button"
            className={UTAMA}
            disabled={salah !== null || sibuk}
            onClick={async () => {
              setSibuk(true);
              const ok = await simpan(model.trim(), masukan, keluaran);
              setSibuk(false);
              if (ok) tutup();
            }}
          >
            Simpan model
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1.5 block text-meta text-jendela-abu">ID model</span>
        <input value={model} onChange={(e) => setModel(e.target.value)} maxLength={80} autoComplete="off" spellCheck={false} className={`${IN} w-full`} />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {isian('Tarif masukan (US$ per 1 juta token)', masukan, setMasukan)}
        {isian('Tarif keluaran (US$ per 1 juta token)', keluaran, setKeluaran)}
      </div>
    </Modal>
  );
}

function JendelaKunci({
  pilihan,
  awal,
  tutup,
  simpan,
}: {
  pilihan: PilihanPenyedia[];
  awal: string | null;
  tutup: () => void;
  simpan: (penyedia: string, k: string) => Promise<unknown>;
}) {
  const [penyedia, setPenyedia] = useState(pilihan.find((p) => p.kode === awal)?.kode ?? pilihan[0]?.kode ?? '');
  const ini = pilihan.find((p) => p.kode === penyedia);
  const [kunci, setKunci] = useState('');
  const [sibuk, setSibuk] = useState(false);
  return (
    <Modal
      judul="Ganti kunci API"
      keterangan="Kunci disimpan terenkripsi dan tidak bisa dilihat lagi — hanya 4 huruf terakhirnya yang tampil."
      tutup={tutup}
      kaki={
        <>
          <button type="button" className={BT} onClick={tutup}>
            Batal
          </button>
          <button
            type="button"
            className={UTAMA}
            disabled={!ini || !/^[\x21-\x7e]{8,}$/.test(kunci.trim()) || sibuk}
            onClick={async () => {
              setSibuk(true);
              const ok = await simpan(penyedia, kunci.trim());
              setSibuk(false);
              if (ok) tutup();
            }}
          >
            Simpan kunci
          </button>
        </>
      }
    >
      <label className="mb-3 block">
        <span className="mb-1.5 block text-meta text-jendela-abu">Penyedia</span>
        <select value={penyedia} onChange={(e) => setPenyedia(e.target.value)} className={`${IN} w-full`}>
          {pilihan.map((p) => (
            <option key={p.kode} value={p.kode}>
              {p.nama} {p.kunciAkhir ? `(kunci sekarang ••••${p.kunciAkhir})` : '(belum ada kunci)'}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-meta text-jendela-abu">Kunci API</span>
        <input type="password" autoComplete="off" value={kunci} onChange={(e) => setKunci(e.target.value)} className={`${IN} w-full`} />
      </label>
    </Modal>
  );
}

function JendelaPrompt({
  aktif,
  bolehUbah,
  tutup,
  simpan,
}: {
  aktif: VersiPrompt;
  bolehUbah: boolean;
  tutup: () => void;
  simpan: (isi: string, keterangan: string) => Promise<unknown>;
}) {
  const [isi, setIsi] = useState(aktif.isi);
  const [ket, setKet] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const salah = periksaPrompt(isi);
  const berubah = isi !== aktif.isi;
  return (
    <Modal
      lebar
      judul={`Prompt — versi ${aktif.versi}`}
      keterangan={bolehUbah ? `Menyimpan membuat versi ${'baru'}; versi lama tetap tersimpan di Riwayat versi.` : 'Hanya admin yang bisa mengubah.'}
      tutup={tutup}
      kaki={
        bolehUbah ? (
          <>
            {salah && berubah && <span className="mr-auto text-isi text-jendela-merah">{salah}</span>}
            <button type="button" className={BT} onClick={tutup}>
              Batal
            </button>
            <button
              type="button"
              className={UTAMA}
              disabled={!berubah || salah !== null || sibuk}
              onClick={async () => {
                setSibuk(true);
                const ok = await simpan(isi, ket);
                setSibuk(false);
                if (ok) tutup();
              }}
            >
              Simpan sebagai versi baru
            </button>
          </>
        ) : undefined
      }
    >
      <textarea
        aria-label="Isi prompt"
        value={isi}
        readOnly={!bolehUbah}
        onChange={(e) => setIsi(e.target.value)}
        rows={18}
        className="box-border w-full rounded-lg border border-jendela-garis-isian p-3 font-mono text-meta leading-relaxed text-jendela-teks"
      />
      {bolehUbah && (
        <label className="mt-3 block">
          <span className="mb-1.5 block text-meta text-jendela-abu">Keterangan versi (opsional, mis. &quot;ditinjau psikolog&quot;)</span>
          <input value={ket} onChange={(e) => setKet(e.target.value)} maxLength={200} className={`${IN} w-full`} />
        </label>
      )}
    </Modal>
  );
}

function JendelaRiwayat({ prompt, riwayat, tutup }: { prompt: VersiPrompt[]; riwayat: BarisRiwayat[]; tutup: () => void }) {
  const [buka, setBuka] = useState<number | null>(null);
  return (
    <Modal lebar judul="Riwayat versi prompt" keterangan="Versi lama tidak pernah dihapus." tutup={tutup}>
      <ul className="m-0 list-none p-0">
        {prompt.map((p) => (
          <li key={p.versi} className="border-b border-zinc-100 py-2.5">
            <div className="flex items-center gap-3 text-dasar">
              <strong className="font-semibold">Versi {p.versi}</strong>
              {p.aktif && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-meta text-brand-800">aktif</span>}
              <span className="text-meta text-jendela-abu">
                {TGL_JAM.format(new Date(p.createdAt))} WIB · {p.dibuatOleh ?? 'aplikasi'}
                {p.keterangan ? ` · ${p.keterangan}` : ''}
              </span>
              <button type="button" className={`${BT} ml-auto`} onClick={() => setBuka(buka === p.versi ? null : p.versi)}>
                {buka === p.versi ? 'Tutup' : 'Lihat isi'}
              </button>
            </div>
            {buka === p.versi && <pre className="m-0 mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-meta">{p.isi}</pre>}
          </li>
        ))}
      </ul>
      {riwayat.length > 0 && (
        <>
          <p className="m-0 mb-1.5 mt-4 text-label font-semibold uppercase tracking-label text-jendela-abu">Riwayat perubahan pengaturan AI</p>
          <ul className="m-0 list-none p-0 text-meta text-jendela-abu">
            {riwayat.map((r) => (
              <li key={r.id} className="py-1">
                {r.pada} WIB · {r.oleh} · {r.teks}
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

function JendelaAturan({
  nama,
  isi,
  bawaan,
  bolehUbah,
  tutup,
  simpan,
}: {
  nama: string;
  isi: string;
  bawaan: boolean;
  bolehUbah: boolean;
  tutup: () => void;
  simpan: (nama: string, isi: string | null) => Promise<unknown>;
}) {
  const [baru, setBaru] = useState<{ nama: string; isi: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const salah = baru ? periksaAturan(baru.nama, baru.isi) : null;
  return (
    <Modal
      lebar
      judul="Berkas aturan"
      keterangan={`${baru?.nama ?? nama}${!baru && bawaan ? ' · bawaan aplikasi' : ''}`}
      tutup={tutup}
      kaki={
        bolehUbah ? (
          <>
            {salah && <span className="mr-auto text-isi text-jendela-merah">{salah}</span>}
            {!bawaan && !baru && (
              <button
                type="button"
                className={`${BT} mr-auto`}
                onClick={async () => {
                  setSibuk(true);
                  const ok = await simpan(nama, null);
                  setSibuk(false);
                  if (ok) tutup();
                }}
              >
                Kembalikan ke bawaan
              </button>
            )}
            <label className={`${BT} cursor-pointer`}>
              Pilih berkas .md
              <input
                type="file"
                accept=".md,.txt,text/markdown,text/plain"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setBaru({ nama: f.name, isi: await f.text() });
                }}
              />
            </label>
            <button
              type="button"
              className={UTAMA}
              disabled={!baru || salah !== null || sibuk}
              onClick={async () => {
                if (!baru) return;
                setSibuk(true);
                const ok = await simpan(baru.nama, baru.isi);
                setSibuk(false);
                if (ok) tutup();
              }}
            >
              Simpan berkas
            </button>
          </>
        ) : undefined
      }
    >
      <pre className="m-0 max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-meta leading-relaxed">{baru?.isi ?? isi}</pre>
    </Modal>
  );
}

function JendelaBatas({ batasSen, tutup, simpan }: { batasSen: number | null; tutup: () => void; simpan: (b: string | null) => Promise<unknown> }) {
  const [teks, setTeks] = useState(batasSen === null ? '' : (batasSen / 100).toFixed(2).replace('.', ','));
  const [sibuk, setSibuk] = useState(false);
  const kosong = teks.trim() === '';
  const sen = kosong ? null : bacaUsd(teks);
  const salah = !kosong && sen === null;
  return (
    <Modal
      judul="Batas biaya per bulan"
      keterangan="Dalam dolar AS. 80% → admin diberi peringatan · 100% → Susun ringkasan berhenti sampai bulan berikutnya. Kosongkan = tanpa batas."
      tutup={tutup}
      kaki={
        <>
          <button type="button" className={BT} onClick={tutup}>
            Batal
          </button>
          <button
            type="button"
            className={UTAMA}
            disabled={salah || sibuk}
            onClick={async () => {
              setSibuk(true);
              const ok = await simpan(kosong ? null : teks);
              setSibuk(false);
              if (ok) tutup();
            }}
          >
            Simpan batas
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1.5 block text-meta text-jendela-abu">Batas (US$)</span>
        <input value={teks} onChange={(e) => setTeks(e.target.value)} inputMode="decimal" placeholder="mis. 20" className={`${IN} w-40 ${salah ? '!border-rose-600' : ''}`} />
        {salah && <span className="mt-1 block text-isi text-jendela-merah">Tulis angka dolar, mis. 20 atau 12,50.</span>}
      </label>
    </Modal>
  );
}
