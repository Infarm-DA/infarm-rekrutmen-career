'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Modal from '../_ui/Modal';

/**
 * Impor lamaran dari CSV Glints.
 *
 * Glints tidak punya API employer, jadi jalurnya: HRD mengunduh CSV di
 * dashboard Glints (Kelola Kandidat -> Export CSV), lalu mengunggahnya di sini.
 *
 * Susunan kolom CSV-nya BERBEDA antar paket langganan dan bisa berubah
 * sewaktu-waktu, jadi pemetaan kolom ditentukan HRD — program hanya menebak
 * awalnya dari nama kolom yang umum. Tebakan yang salah di sini berarti nama
 * dan email kandidat tertukar, jadi ada pratinjau sebelum disimpan.
 *
 * CSV diurai di browser; yang dikirim ke server sudah berupa baris terstruktur.
 */

type Tujuan =
  | 'applicantEmail'
  | 'applicantName'
  | 'phone'
  | 'positionApplied'
  | 'receivedAt'
  | 'externalId'
  | 'sourceUrl';

const TUJUAN: { key: Tujuan; label: string; wajib?: boolean; petunjuk?: string }[] = [
  { key: 'applicantEmail', label: 'Email pelamar', wajib: true, petunjuk: 'tanpa ini link test tidak bisa dikirim' },
  { key: 'applicantName', label: 'Nama pelamar' },
  { key: 'phone', label: 'No. HP' },
  { key: 'positionApplied', label: 'Posisi dilamar' },
  { key: 'receivedAt', label: 'Tanggal melamar', petunjuk: 'dibaca sebagai hari/bulan/tahun' },
  { key: 'externalId', label: 'ID lamaran', petunjuk: 'kalau ada — mencegah data ganda lebih akurat' },
  { key: 'sourceUrl', label: 'Link profil di Glints' },
];

/** Tebakan awal dari nama kolom yang lazim dipakai, Indonesia maupun Inggris. */
const TEBAKAN: Record<Tujuan, string[]> = {
  applicantEmail: ['email', 'e-mail', 'email address', 'alamat email'],
  applicantName: ['name', 'nama', 'full name', 'nama lengkap', 'candidate name'],
  phone: ['phone', 'telepon', 'no hp', 'nomor hp', 'phone number', 'whatsapp', 'mobile'],
  positionApplied: ['job', 'position', 'posisi', 'job title', 'lowongan', 'role', 'applied for'],
  receivedAt: ['applied', 'date', 'tanggal', 'applied at', 'application date', 'tanggal melamar'],
  externalId: ['id', 'application id', 'candidate id', 'id lamaran'],
  sourceUrl: ['profile', 'url', 'link', 'profile url', 'tautan'],
};

/** Pengurai CSV: menangani tanda kutip, koma di dalam kutip, dan kutip ganda. */
function uraiCsv(teks: string): { headers: string[]; rows: Record<string, string>[] } {
  const bersih = teks.replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const baris: string[][] = [];
  let sel = '';
  let barisIni: string[] = [];
  let dalamKutip = false;

  for (let i = 0; i < bersih.length; i++) {
    const c = bersih[i];
    if (c === '"') {
      if (dalamKutip && bersih[i + 1] === '"') {
        sel += '"';
        i++;
      } else dalamKutip = !dalamKutip;
    } else if (c === ',' && !dalamKutip) {
      barisIni.push(sel);
      sel = '';
    } else if (c === '\n' && !dalamKutip) {
      barisIni.push(sel);
      baris.push(barisIni);
      barisIni = [];
      sel = '';
    } else sel += c;
  }
  if (sel.length > 0 || barisIni.length > 0) {
    barisIni.push(sel);
    baris.push(barisIni);
  }

  const isi = baris.filter((b) => b.some((s) => s.trim() !== ''));
  if (isi.length === 0) return { headers: [], rows: [] };

  const headers = isi[0].map((h, i) => h.trim() || `Kolom ${i + 1}`);
  const rows = isi.slice(1).map((b) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = (b[i] ?? '').trim();
    });
    return obj;
  });
  return { headers, rows };
}

function tebakPemetaan(headers: string[]) {
  const map: Partial<Record<Tujuan, string>> = {};
  const terpakai = new Set<string>();

  for (const { key } of TUJUAN) {
    const kandidat = headers.find((h) => {
      if (terpakai.has(h)) return false;
      const l = h.toLowerCase().trim();
      return TEBAKAN[key].some((t) => l === t || l.includes(t));
    });
    if (kandidat) {
      map[key] = kandidat;
      terpakai.add(kandidat);
    }
  }
  return map;
}

export default function ImporGlints() {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [map, setMap] = useState<Partial<Record<Tujuan, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<{
    masuk: number;
    dilewati: number;
    ditolak: { baris: number; alasan: string }[];
  } | null>(null);

  async function pilihBerkas(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setHasil(null);

    const teks = await file.text();
    const { headers: h, rows: r } = uraiCsv(teks);
    if (h.length === 0 || r.length === 0) {
      setError('Berkas tidak terbaca sebagai CSV, atau isinya kosong.');
      setHeaders([]);
      setRows([]);
      return;
    }
    setHeaders(h);
    setRows(r);
    setMap(tebakPemetaan(h));
  }

  async function simpan() {
    if (!map.applicantEmail) {
      setError('Kolom email wajib dipetakan.');
      return;
    }
    setBusy(true);
    setError(null);

    const res = await fetch('/api/hrd/lamaran/impor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'GLINTS', rows, mapping: map }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Impor gagal.');
      return;
    }
    setHasil({ masuk: json.masuk ?? 0, dilewati: json.dilewati ?? 0, ditolak: json.ditolak ?? [] });
    setRows([]);
    setHeaders([]);
    router.refresh();
  }

  if (!buka) {
    return (
      <button
        onClick={() => setBuka(true)}
        className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700"
      >
        Impor CSV Glints
      </button>
    );
  }

  return (
    <Modal tutup={() => setBuka(false)} label="Impor CSV Glints">
    <div className="w-full rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Impor CSV Glints</h2>
          <p className="mt-1 text-sm text-slate-500">
            Di dashboard Glints: pilih lowongan → <strong>Kelola Kandidat</strong> →{' '}
            <strong>Export CSV</strong>, lalu unggah berkasnya di sini. Glints tidak menyediakan
            API untuk employer, jadi langkah unduh-unggah ini memang manual.
          </p>
          <p className="mt-2 text-sm text-amber-800">
            Ekspor CSV hanya tersedia pada paket berbayar tertentu. Kalau menu itu tidak ada di
            akun Anda, pakai <strong>Catat lamaran</strong> untuk memasukkan pelamar satu per satu.
          </p>
        </div>
        <button
          onClick={() => {
            setBuka(false);
            setRows([]);
            setHeaders([]);
            setError(null);
            setHasil(null);
          }}
          className="shrink-0 text-sm text-slate-500 underline"
        >
          Tutup
        </button>
      </div>

      {hasil && (
        <div className="mb-3 rounded border border-brand-500 bg-brand-50 p-4 text-sm">
          <p className="font-medium text-brand-700">
            {hasil.masuk} lamaran masuk · {hasil.dilewati} dilewati (sudah pernah diimpor)
          </p>
          {hasil.ditolak.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-amber-800">
                {hasil.ditolak.length} baris ditolak
              </summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-amber-800">
                {hasil.ditolak.slice(0, 25).map((d, i) => (
                  <li key={i}>
                    Baris {d.baris}: {d.alasan}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <input
        type="file"
        accept=".csv,text/csv"
        onChange={pilihBerkas}
        className="block w-full text-sm file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium"
      />

      {error && <p className="mt-3 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {headers.length > 0 && (
        <>
          <p className="mt-4 text-sm text-slate-600">
            {rows.length} baris terbaca. Cocokkan kolomnya di bawah — periksa pratinjaunya sebelum
            menyimpan.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {TUJUAN.map((t) => (
              <div key={t.key}>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor={t.key}>
                  {t.label}
                  {t.wajib && <span className="text-status-critical"> *</span>}
                </label>
                <select
                  id={t.key}
                  value={map[t.key] ?? ''}
                  onChange={(e) =>
                    setMap((prev) => ({ ...prev, [t.key]: e.target.value || undefined }))
                  }
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">— tidak dipakai —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                {t.petunjuk && <p className="mt-1 text-xs text-slate-500">{t.petunjuk}</p>}
              </div>
            ))}
          </div>

          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pratinjau 3 baris pertama
          </h3>
          <div className="mt-1 overflow-x-auto rounded border border-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  {TUJUAN.filter((t) => map[t.key]).map((t) => (
                    <th key={t.key} className="px-3 py-2">
                      {t.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 3).map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    {TUJUAN.filter((t) => map[t.key]).map((t) => (
                      <td key={t.key} className="px-3 py-2">
                        {r[map[t.key] as string] || <span className="text-slate-300">kosong</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            onClick={simpan}
            disabled={busy || !map.applicantEmail}
            className="mt-4 rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? 'Mengimpor…' : `Impor ${rows.length} baris`}
          </button>
        </>
      )}
    </div>
    </Modal>
  );
}
