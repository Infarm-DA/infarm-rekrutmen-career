import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/guards';
import { suratDitahan } from '@/lib/env';
import { lingkunganUji } from '@/lib/lingkungan';
import { diagnosisLingkungan } from '@/lib/diagnosis-lingkungan';
import { bisaEnkripsi, NAMA_ENV_KUNCI } from '@/lib/ai/kunci-ai';
import { PageHeader } from '../_ui/StatTile';
import { Kartu } from '../_ui/Kartu';

/**
 * Diagnosis lingkungan: HANYA di staging/preview, HANYA admin, tanpa rahasia (6 November 2026).
 * Dicek lingkungannya SEBELUM login diperiksa, jadi di produksi alamat ini 404 untuk siapa pun.
 */
export const dynamic = 'force-dynamic';

const kosong = (v: string | null) => v ?? '—';
const yaTidak = (v: boolean) => (v ? 'terisi' : 'kosong');

/** Hanya keadaannya: nilai kuncinya tidak pernah ditampilkan, panjangnya saja kalau salah. */
function keadaanKunciAi(): string {
  const isi = process.env[NAMA_ENV_KUNCI]?.trim() ?? '';
  if (!isi) return 'kosong';
  return bisaEnkripsi() ? 'sah' : `tidak sah (${isi.length} huruf)`;
}

export default async function DiagnosisPage() {
  if (!lingkunganUji()) notFound();
  await requireAdmin();
  const d = diagnosisLingkungan(process.env, !suratDitahan());
  if (!d) notFound();

  const baris: { label: string; nilai: string; harus?: string }[] = [
    { label: 'Database (6 huruf ref)', nilai: `${kosong(d.refDatabase)} · ${d.databaseStaging ? 'staging' : 'BUKAN staging'}`, harus: 'urckaf · staging' },
    { label: 'Mode surat', nilai: d.modeSurat === 'KIRIM_LANGSUNG' ? 'Kirim langsung' : 'Ditahan', harus: 'Kirim langsung' },
    { label: 'Alamat izin', nilai: d.izinTujuan.length ? d.izinTujuan.join(', ') : '—', harus: 'alamat yang Anda isi' },
    { label: 'Alamat pengirim SMTP', nilai: kosong(d.smtpPengirim), harus: 'akun uji' },
    { label: 'Akun SMTP', nilai: kosong(d.smtpAkun), harus: 'akun uji' },
    { label: 'Host IMAP', nilai: kosong(d.imapHost) },
    { label: 'Akun IMAP', nilai: kosong(d.imapAkun), harus: 'akun uji' },
    { label: 'APP_BASE_URL', nilai: kosong(d.appBaseUrl), harus: 'alamat preview ini' },
    { label: 'NEXTAUTH_URL', nilai: yaTidak(d.nextauthUrlTerisi), harus: 'kosong' },
    { label: 'CRON_SECRET', nilai: yaTidak(d.cronSecretTerisi), harus: 'kosong' },
    { label: 'AI_KUNCI_ENKRIPSI', nilai: keadaanKunciAi(), harus: 'sah' },
    { label: 'Jenis lingkungan', nilai: kosong(d.vercelEnv), harus: 'preview' },
    { label: 'Branch', nilai: kosong(d.cabang) },
    { label: 'Commit', nilai: kosong(d.commit) },
  ];

  return (
    <div>
      <PageHeader judul="Diagnosis lingkungan" keterangan="Cocokkan sebelum mulai uji. Halaman ini tidak ada di produksi dan tidak menampilkan password atau kunci." />
      {d.peringatan.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          <p className="font-semibold">Perlu diperiksa</p>
          <ul className="mt-1 list-disc pl-5">
            {d.peringatan.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mb-3 text-isi text-tinta-redup">{d.keteranganSurat}</p>
      <Kartu className="overflow-x-auto">
        <table className="w-full text-isi">
          <thead>
            <tr className="border-b border-zinc-100 text-left text-label uppercase tracking-kolom text-tinta-redup">
              <th className="px-4 py-2.5 font-semibold">Pengaturan</th>
              <th className="px-4 py-2.5 font-semibold">Nilai sekarang</th>
              <th className="px-4 py-2.5 font-semibold">Seharusnya</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.label} className="border-b border-zinc-100 last:border-0">
                <td className="px-4 py-2.5 font-medium text-tinta">{b.label}</td>
                <td className="break-all px-4 py-2.5 text-tinta">{b.nilai}</td>
                <td className="px-4 py-2.5 text-tinta-redup">{b.harus ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kartu>
    </div>
  );
}
