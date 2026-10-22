/**
 * Pembaca berkas env TANPA efek samping — dipisah dari `_staging-env.ts`, yang
 * langsung memuat `.env.staging` dan berhenti kalau bukan staging begitu
 * diimpor. Dipakai skrip yang memilih sasarannya sendiri
 * (`cek-checksum-migrasi.ts --produksi`).
 */
export function bacaBerkasEnv(teks: string): Record<string, string> {
  const hasil: Record<string, string> = {};
  for (const mentah of teks.split(/\r?\n/)) {
    const baris = mentah.trim();
    if (!baris || baris.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(baris);
    if (!m) continue;
    let nilai = m[2].trim();
    if ((nilai.startsWith('"') && nilai.endsWith('"')) || (nilai.startsWith("'") && nilai.endsWith("'"))) {
      nilai = nilai.slice(1, -1);
    } else {
      nilai = nilai.replace(/\s+#.*$/, '');
    }
    hasil[m[1]] = nilai;
  }
  return hasil;
}
