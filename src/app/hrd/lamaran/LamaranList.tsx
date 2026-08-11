'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export type LamaranItem = {
  id: string;
  source: 'EMAIL' | 'GLINTS' | 'MANUAL';
  applicantEmail: string;
  applicantName: string | null;
  phone: string | null;
  positionApplied: string | null;
  subject: string | null;
  sourceUrl: string | null;
  receivedAt: string;
  bodyText: string | null;
  status: 'NEW' | 'LINKED' | 'IGNORED';
  testSessionId: string | null;
  note: string | null;
  handledBy: string | null;
  attachments: { id: string; filename: string; sizeBytes: number | null; dariEmail: boolean }[];
  /** Berapa kali email ini pernah dibuatkan link sebelumnya. */
  linkSebelumnya: number;
};

export type TestOption = { code: string; name: string };

/** Bentuk hasil pengiriman dari server — lihat src/lib/mailer.ts. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

const statusLabel: Record<LamaranItem['status'], { text: string; cls: string }> = {
  NEW: { text: 'Belum discreening', cls: 'bg-sky-100 text-sky-800' },
  LINKED: { text: 'Lolos — sudah dibuatkan link', cls: 'bg-brand-100 text-brand-700' },
  IGNORED: { text: 'Tidak lolos', cls: 'bg-slate-200 text-slate-600' },
};

/**
 * Alasan tidak lolos, dipilih dari daftar.
 *
 * Kolom bebas saja tidak cukup: kalau tiap orang menulis dengan kalimatnya
 * sendiri, alasannya tidak bisa dihitung dan tidak bisa dijawab kalau pelamar
 * bertanya. Pilihan "Lainnya" tetap ada supaya tidak ada yang dipaksa masuk
 * kotak yang salah.
 */
const ALASAN = [
  'Kualifikasi tidak sesuai',
  'Pengalaman belum mencukupi',
  'Pendidikan tidak sesuai',
  'Lokasi penempatan tidak cocok',
  'Berkas tidak lengkap / CV tidak terlampir',
  'Bukan lamaran kerja',
  'Duplikat — sudah melamar sebelumnya',
] as const;

const SARINGAN = [
  { key: 'NEW', text: 'Belum discreening' },
  { key: 'LINKED', text: 'Lolos' },
  { key: 'IGNORED', text: 'Tidak lolos' },
  { key: 'ALL', text: 'Semua' },
] as const;

type Saringan = (typeof SARINGAN)[number]['key'];

const sumberLabel: Record<LamaranItem['source'], { text: string; cls: string }> = {
  EMAIL: { text: 'Email', cls: 'bg-slate-100 text-slate-600' },
  GLINTS: { text: 'Glints', cls: 'bg-indigo-100 text-indigo-700' },
  MANUAL: { text: 'Diketik manual', cls: 'bg-slate-100 text-slate-600' },
};

export type RiwayatPosisi = Record<string, { codes: string[]; tanggal: string | null }>;

export default function LamaranList({
  items,
  tests,
  riwayatPosisi,
}: {
  items: LamaranItem[];
  tests: TestOption[];
  riwayatPosisi: RiwayatPosisi;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  // Sengaja KOSONG di awal, bukan semua tercentang: tidak semua pelamar
  // mengerjakan ketiga test, dan centang bawaan yang salah baru ketahuan setelah
  // link terlanjur dikirim. Isinya ditentukan saat panel dibuka, dari riwayat
  // posisi yang bersangkutan.
  const [selected, setSelected] = useState<string[]>([]);
  const [dariRiwayat, setDariRiwayat] = useState<string | null>(null);

  /** Pilihan awal untuk satu lamaran: mengikuti posisi yang sama terakhir kali. */
  function pilihanAwal(it: LamaranItem) {
    const kunci = (it.positionApplied ?? '').trim().toLowerCase();
    const riwayat = kunci ? riwayatPosisi[kunci] : undefined;
    if (!riwayat) return { codes: [] as string[], catatan: null };
    const tanggal = riwayat.tanggal
      ? new Date(riwayat.tanggal).toLocaleDateString('id-ID', { dateStyle: 'medium' })
      : null;
    return {
      codes: riwayat.codes,
      catatan: `Mengikuti pilihan terakhir untuk posisi “${it.positionApplied}”${
        tanggal ? ` (${tanggal})` : ''
      }. Periksa lagi sebelum membuat link.`,
    };
  }
  const [days, setDays] = useState(7);
  const [link, setLink] = useState<{ id: string; url: string } | null>(null);
  const [emailStatus, setEmailStatus] = useState<HasilKirim | null>(null);
  const [saringan, setSaringan] = useState<Saringan>('NEW');
  const [tolakFor, setTolakFor] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<string>(ALASAN[0]);
  const [alasanLain, setAlasanLain] = useState('');

  const jumlah = (k: Saringan) =>
    k === 'ALL' ? items.length : items.filter((i) => i.status === k).length;
  const tampil = saringan === 'ALL' ? items : items.filter((i) => i.status === saringan);

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/hrd/lamaran/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-px">
        {SARINGAN.map((s) => (
          <button
            key={s.key}
            onClick={() => setSaringan(s.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              saringan === s.key
                ? 'border-brand-600 font-medium text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {s.text}{' '}
            <span className="text-xs text-slate-400">{jumlah(s.key)}</span>
          </button>
        ))}
      </div>

      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded bg-brand-50 p-3 text-sm text-brand-700">{notice}</p>}

      {items.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Belum ada lamaran tercatat. Tekan “Catat lamaran” untuk memasukkan pelamar satu per satu,
          atau “Tarik email sekarang” untuk mengambil lamaran dari mailbox.
        </p>
      )}

      {items.length > 0 && tampil.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          {saringan === 'NEW'
            ? 'Tidak ada lamaran yang menunggu discreening. Semua sudah diputuskan.'
            : 'Tidak ada lamaran pada saringan ini.'}
        </p>
      )}

      {tampil.map((it) => {
        const badge = statusLabel[it.status];
        const sedang = busy === it.id;

        return (
          <article key={it.id} className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {it.applicantName ?? it.applicantEmail}
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.cls}`}>
                    {badge.text}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${sumberLabel[it.source].cls}`}
                  >
                    {sumberLabel[it.source].text}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  {it.applicantEmail}
                  {it.phone && ` · ${it.phone}`}
                </p>
                {it.positionApplied && (
                  <p className="mt-1 text-sm text-slate-700">Posisi: {it.positionApplied}</p>
                )}
                {it.subject && <p className="mt-1 text-sm text-slate-700">{it.subject}</p>}
                <p className="text-xs text-slate-400">
                  {new Date(it.receivedAt).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                  {it.handledBy && ` · ditangani ${it.handledBy}`}
                </p>
                {/* Skema sudah disaring saat disimpan; diperiksa lagi di sini supaya
                    baris lama atau yang masuk lewat jalur lain tetap tidak bisa
                    menanam alamat `javascript:` di halaman HRD. */}
                {it.sourceUrl && /^https?:\/\//i.test(it.sourceUrl) && (
                  <a
                    href={it.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-block text-xs text-brand-600 underline"
                  >
                    Buka di {sumberLabel[it.source].text} ↗
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {it.testSessionId && (
                  <Link
                    href={`/hrd/sessions/${it.testSessionId}`}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    Buka sesinya
                  </Link>
                )}
                {it.status !== 'LINKED' && (
                  <button
                    onClick={() => {
                      const buka = openFor === it.id ? null : it.id;
                      setOpenFor(buka);
                      setLink(null);
                      setTolakFor(null);
                      if (buka) {
                        const awal = pilihanAwal(it);
                        setSelected(awal.codes);
                        setDariRiwayat(awal.catatan);
                      }
                    }}
                    disabled={sedang}
                    className="rounded bg-brand-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Lolos — buat link test
                  </button>
                )}
                {it.status === 'NEW' ? (
                  <button
                    onClick={() => {
                      setTolakFor(tolakFor === it.id ? null : it.id);
                      setAlasan(ALASAN[0]);
                      setAlasanLain('');
                      setOpenFor(null);
                    }}
                    disabled={sedang}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50"
                  >
                    Tidak lolos
                  </button>
                ) : it.status === 'IGNORED' ? (
                  <button
                    onClick={() => act(it.id, { action: 'BUKA_LAGI' })}
                    disabled={sedang}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50"
                  >
                    Buka lagi
                  </button>
                ) : null}
              </div>
            </div>

            {it.attachments.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {it.attachments.map((a) => (
                  <li key={a.id}>
                    {/* Hanya lampiran email yang bisa diambil aplikasi. Berkas di
                        sumber lain butuh login ke sana, jadi tidak ditawarkan. */}
                    {a.dariEmail ? (
                      <a
                        href={`/api/hrd/lamaran/${it.id}/lampiran/${a.id}`}
                        className="inline-flex items-center gap-2 rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <span className="truncate">{a.filename}</span>
                        <span className="text-slate-400">{ukuran(a.sizeBytes)}</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-2 rounded border border-dashed border-slate-300 px-3 py-1.5 text-xs text-slate-500">
                        {a.filename} · buka di sumbernya
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {it.attachments.length === 0 && (
              <p className="mt-3 text-xs text-slate-400">
                {it.source === 'EMAIL'
                  ? 'Email ini tidak punya lampiran.'
                  : 'CV tidak ikut terbawa dari sumbernya — buka lamarannya di sana.'}
              </p>
            )}

            {it.bodyText && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-slate-500">Isi email</summary>
                <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  {it.bodyText}
                </pre>
              </details>
            )}

            {tolakFor === it.id && (
              <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-4">
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor={`alasan-${it.id}`}>
                  Alasan tidak lolos screening
                </label>
                <select
                  id={`alasan-${it.id}`}
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm sm:max-w-md"
                >
                  {ALASAN.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                  <option value="LAINNYA">Lainnya…</option>
                </select>

                {alasan === 'LAINNYA' && (
                  <input
                    value={alasanLain}
                    onChange={(e) => setAlasanLain(e.target.value)}
                    placeholder="Tulis alasannya"
                    className="mt-2 w-full rounded border border-slate-300 px-3 py-2 text-sm sm:max-w-md"
                  />
                )}

                <p className="mt-2 text-xs text-slate-500">
                  Alasannya tersimpan di aplikasi sebagai catatan internal. Aplikasi tidak mengirim
                  pemberitahuan apa pun ke pelamar.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={async () => {
                      const teks = alasan === 'LAINNYA' ? alasanLain.trim() : alasan;
                      const out = await act(it.id, { action: 'ABAIKAN', note: teks || undefined });
                      if (out) setTolakFor(null);
                    }}
                    disabled={sedang || (alasan === 'LAINNYA' && alasanLain.trim() === '')}
                    className="rounded bg-slate-700 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {sedang ? 'Menyimpan…' : 'Tandai tidak lolos'}
                  </button>
                  <button
                    onClick={() => setTolakFor(null)}
                    className="rounded border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {openFor === it.id && !link && (
              <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-4">
                {it.linkSebelumnya > 0 && (
                  <p className="mb-3 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    Email <strong>{it.applicantEmail}</strong> sudah pernah dibuatkan link test{' '}
                    {it.linkSebelumnya}× sebelumnya. Kalau ini lamaran ulang untuk posisi lain,
                    silakan lanjut. Kalau maksudnya mengirim ulang link yang sama, lebih baik buka
                    sesi lamanya dan terbitkan link baru dari sana.
                  </p>
                )}

                {dariRiwayat ? (
                  <p className="mb-3 rounded border border-slate-200 bg-white p-3 text-xs text-slate-600">
                    {dariRiwayat}
                  </p>
                ) : (
                  <p className="mb-3 rounded border border-slate-200 bg-white p-3 text-xs text-slate-600">
                    Belum ada riwayat test untuk posisi ini, jadi belum ada yang tercentang. Pilih
                    sendiri test yang sesuai.
                  </p>
                )}

                <fieldset className="mb-3">
                  <legend className="mb-1 text-sm font-medium text-slate-700">
                    Test yang dikerjakan
                  </legend>
                  {tests.map((t) => (
                    <label key={t.code} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.includes(t.code)}
                        onChange={() =>
                          setSelected((prev) =>
                            prev.includes(t.code)
                              ? prev.filter((c) => c !== t.code)
                              : [...prev, t.code],
                          )
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      {t.name}
                    </label>
                  ))}
                </fieldset>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    aria-label="Masa berlaku link"
                    className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    <option value={3}>3 hari</option>
                    <option value={7}>7 hari</option>
                    <option value={14}>14 hari</option>
                    <option value={30}>30 hari</option>
                  </select>
                  <button
                    onClick={async () => {
                      const out = await act(it.id, {
                        action: 'BUAT_LINK',
                        testCodes: selected,
                        validForDays: days,
                      });
                      if (out?.link) {
                        setLink({ id: it.id, url: String(out.link) });
                        setEmailStatus((out.email as HasilKirim) ?? null);
                        setOpenFor(null);
                      }
                    }}
                    disabled={sedang || selected.length === 0}
                    className="rounded bg-brand-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {sedang ? 'Membuat…' : 'Buat link'}
                  </button>
                  <button
                    onClick={() => setOpenFor(null)}
                    className="rounded border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {link?.id === it.id && (
              <div className="mt-3 rounded border border-brand-500 bg-brand-50 p-4">
                {emailStatus?.terkirim ? (
                  <p className="mb-2 text-sm font-medium text-brand-700">
                    Undangan sudah dikirim ke {it.applicantEmail}. Link di bawah ini salinan
                    cadangan — tidak bisa ditampilkan lagi setelah halaman ditutup.
                  </p>
                ) : (
                  <p className="mb-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <strong>Link dibuat, tetapi emailnya belum terkirim.</strong>{' '}
                    {emailStatus?.sebab === 'BELUM_DIATUR'
                      ? 'Pengaturan pengiriman email belum diisi.'
                      : (emailStatus?.alasan ?? '')}{' '}
                    Salin link di bawah dan kirimkan sendiri — link ini{' '}
                    <strong>tidak bisa ditampilkan lagi</strong>.
                  </p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    readOnly
                    value={link.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link.url);
                        setNotice('Link tersalin.');
                      } catch {
                        setError('Browser menolak menyalin — blok teksnya lalu salin manual.');
                      }
                    }}
                    className="shrink-0 rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    Salin
                  </button>
                </div>
              </div>
            )}

            {it.note && (
              <p className="mt-2 text-xs text-slate-500">
                {it.status === 'IGNORED' ? 'Alasan tidak lolos' : 'Catatan'}: {it.note}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function ukuran(bytes: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
