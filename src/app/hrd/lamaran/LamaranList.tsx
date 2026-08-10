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

const statusLabel: Record<LamaranItem['status'], { text: string; cls: string }> = {
  NEW: { text: 'Baru', cls: 'bg-sky-100 text-sky-800' },
  LINKED: { text: 'Sudah dibuatkan link', cls: 'bg-brand-100 text-brand-700' },
  IGNORED: { text: 'Diabaikan', cls: 'bg-slate-200 text-slate-600' },
};

const sumberLabel: Record<LamaranItem['source'], { text: string; cls: string }> = {
  EMAIL: { text: 'Email', cls: 'bg-slate-100 text-slate-600' },
  GLINTS: { text: 'Glints', cls: 'bg-indigo-100 text-indigo-700' },
  MANUAL: { text: 'Diketik manual', cls: 'bg-slate-100 text-slate-600' },
};

export default function LamaranList({
  items,
  tests,
}: {
  items: LamaranItem[];
  tests: TestOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(tests.map((t) => t.code));
  const [days, setDays] = useState(7);
  const [link, setLink] = useState<{ id: string; url: string } | null>(null);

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
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded bg-brand-50 p-3 text-sm text-brand-700">{notice}</p>}

      {items.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Belum ada lamaran tercatat. Tekan “Catat lamaran” untuk memasukkan pelamar satu per satu,
          atau “Tarik email sekarang” untuk mengambil lamaran dari mailbox.
        </p>
      )}

      {items.map((it) => {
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
                {it.sourceUrl && (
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
                      setOpenFor(openFor === it.id ? null : it.id);
                      setLink(null);
                    }}
                    disabled={sedang}
                    className="rounded bg-brand-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Buat link test
                  </button>
                )}
                {it.status === 'NEW' ? (
                  <button
                    onClick={() => act(it.id, { action: 'ABAIKAN' })}
                    disabled={sedang}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50"
                  >
                    Abaikan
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
                <p className="mb-2 text-sm font-medium text-brand-700">
                  Link dibuat. Salin sekarang — link ini tidak bisa ditampilkan lagi.
                </p>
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

            {it.note && <p className="mt-2 text-xs text-slate-500">Catatan: {it.note}</p>}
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
