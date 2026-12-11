'use client';

import { tombolJendela, KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA } from '../_ui/PolaJendela';
import { useRouter } from 'next/navigation';
import { kelasTombol } from '../_ui/Tombol';
import { useState } from 'react';
import { KELAS_TABEL } from '../_ui/Tabel';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { bacaNomor } from '@/lib/whatsapp';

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
  { key: 'applicantEmail', label: 'Email pelamar', wajib: true, petunjuk: 'tanpa ini link tes tidak bisa dikirim' },
  { key: 'applicantName', label: 'Nama pelamar' },
  { key: 'phone', label: 'No. HP' },
  { key: 'positionApplied', label: 'Posisi dilamar' },
  { key: 'receivedAt', label: 'Tanggal melamar', petunjuk: 'dibaca sebagai hari/bulan/tahun' },
  { key: 'externalId', label: 'ID lamaran', petunjuk: 'kalau ada, data ganda lebih mudah dicegah' },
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

/**
 * Isi tab "CSV Glints" pada jendela Input lamaran.
 *
 * Tanpa tombol pemicu dan tanpa jendelanya sendiri sejak 29 Agustus 2026 —
 * lihat catatan yang sama di `TambahManual.tsx`.
 */
export function IsiGlints() {
  const router = useRouter();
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

    const res = await fetchAtauGagal('/api/hrd/lamaran/impor', {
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

  return (
    <div>
      <div className="mb-3">
        <p className="text-isi text-jendela-abu">
          Di dashboard Glints: pilih lowongan → <strong>Kelola Kandidat</strong> →{' '}
          <strong>Export CSV</strong>, lalu unggah berkasnya di sini. Glints tidak menyediakan
          API untuk employer, jadi langkah unduh-unggah ini memang manual.
        </p>
        <p className="mt-2 text-meta text-jendela-abu">
          Ekspor CSV hanya ada di paket Glints tertentu. Kalau menunya tidak ada, pakai{' '}
          <strong>Ketik manual</strong>.
        </p>
      </div>

      {hasil && (
        <div className="mb-3 rounded-xl border border-brand-200 bg-jendela-kartu-aktif p-4 text-isi">
          <p className="font-medium text-jendela-hijau">
            {hasil.masuk} lamaran masuk · {hasil.dilewati} dilewati (sudah pernah diimpor)
          </p>
          {hasil.ditolak.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-jendela-amber-teks">
                {hasil.ditolak.length} baris ditolak
              </summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-meta text-jendela-amber-teks">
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
        className="block w-full text-isi file:mr-3 file:rounded-lg file:border file:border-jendela-garis-isian file:bg-white file:px-3 file:py-[7px] file:text-isi file:font-medium file:text-jendela-teks hover:file:bg-jendela-latar"
      />

      {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}

      {headers.length > 0 && (
        <>
          <p className="mt-4 text-isi text-jendela-abu">
            {rows.length} baris terbaca. Cocokkan kolomnya di bawah — periksa pratinjaunya sebelum
            menyimpan.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {TUJUAN.map((t) => (
              <div key={t.key}>
                <label className={`mb-1.5 block ${KELAS_LABEL_JENDELA}`} htmlFor={t.key}>
                  {t.label}
                  {t.wajib && <span className="text-status-critical"> *</span>}
                </label>
                <Pilihan
                  id={t.key}
                  value={map[t.key] ?? ''}
                  onChange={(e) =>
                    setMap((prev) => ({ ...prev, [t.key]: e.target.value || undefined }))
                  }
                  className={`${KELAS_ISIAN_JENDELA} w-full`}
                >
                  <option value="">— tidak dipakai —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Pilihan>
                {t.petunjuk && <p className="mt-1 text-meta text-jendela-abu">{t.petunjuk}</p>}
              </div>
            ))}
          </div>

          <h3 className={`mt-4 ${KELAS_LABEL_JENDELA}`}>
            Pratinjau 3 baris pertama
          </h3>
          <div className="mt-1 overflow-x-auto rounded-xl border border-jendela-garis-kartu bg-white">
            <table className={KELAS_TABEL.tabel}>
              <thead>
                <tr>
                  {TUJUAN.filter((t) => map[t.key]).map((t) => (
                    <th key={t.key} className={KELAS_TABEL.kepala}>
                      {t.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 3).map((r, i) => (
                  <tr key={i}>
                    {TUJUAN.filter((t) => map[t.key]).map((t) => (
                      <td key={t.key} className={KELAS_TABEL.sel}>
                        {r[map[t.key] as string] || <span className="text-zinc-400">kosong</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Review HRD 9 Desember 2026: nomor yang tidak terbaca dulu baru ketahuan di
              jendela kirim. Disebut di sini, per baris — tetap diimpor apa adanya
              (`bacaNomor()` yang sama dengan tombol WhatsApp). */}
          {(() => {
            const kolom = map.phone;
            if (!kolom) return null;
            const salah = rows
              .map((r, i) => ({ baris: i + 1, nama: (map.applicantName && r[map.applicantName]) || '(tanpa nama)', nomor: (r[kolom] ?? '').trim() }))
              .filter((x) => x.nomor !== '')
              .map((x) => ({ ...x, baca: bacaNomor(x.nomor) }))
              .filter((x) => !x.baca.ok);
            if (salah.length === 0) return null;
            return (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900">
                <p className="m-0 font-semibold">{salah.length} nomor HP tidak terbaca</p>
                <ul className="m-0 mt-1.5 list-disc space-y-0.5 pl-5 text-meta">
                  {salah.slice(0, 10).map((x) => (
                    <li key={x.baris}>
                      Baris {x.baris} · {x.nama} · &ldquo;{x.nomor}&rdquo; — {x.baca.ok ? '' : x.baca.alasan}
                    </li>
                  ))}
                  {salah.length > 10 && <li>dan {salah.length - 10} baris lain</li>}
                </ul>
                <p className="m-0 mt-1.5 text-meta">
                  Tetap diimpor apa adanya, tapi WhatsApp tidak bisa dipakai untuk mereka sampai nomornya dibetulkan lewat
                  Detail kandidat → Edit.
                </p>
              </div>
            );
          })()}

          <button
            onClick={simpan}
            disabled={busy || !map.applicantEmail}
            className={tombolJendela('utama', 'mt-4')}
          >
            {busy ? 'Mengimpor…' : `Impor ${rows.length} baris`}
          </button>
        </>
      )}
    </div>
  );
}
