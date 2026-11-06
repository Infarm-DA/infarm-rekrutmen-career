/**
 * Halaman ringkasan uji E2E 9j: `uji/hasil/e2e/index.html` + `tabel.md`.
 * Membaca `kasus-<cabang>.jsonl` dan `koreksi-<cabang>.jsonl` (tanpa database).
 * Per kasus+langkah dipakai catatan TERAKHIR (putaran ulang menggantikan yang
 * lama); jumlah putaran tetap disebut. Bukti lama di akar folder cabang
 * (`B2-tinjau-jawaban.png`) disalin ke struktur per bagian lebih dulu.
 *
 *   npx tsx uji/e2e9j/laporan.ts
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const AKAR = 'uji/hasil/e2e';
const FOLDER: Record<string, string> = { A: 'A-inbox', B: 'B-lolos-cv', C: 'C-psikotes', D: 'D-interview', E: 'E-lintas', P: 'P-panduan', F: 'F-klik', G: 'G-jatah' };
const JUDUL: Record<string, string> = { A: 'A. Inbox', B: 'B. Lolos CV', C: 'C. Psikotes & Tes teknis', D: 'D. Interview', E: 'E. Lintas tahap', P: 'P. Panduan HRD "coba di staging"', F: 'F. Klik tombol', G: 'G. Jatah email habis' };
const CABANG = ['interview', 'ringkas'].filter((c) => existsSync(join(AKAR, `kasus-${c}.jsonl`)));

/** Galat aplikasi yang ditemukan uji ini, beserta commit perbaikannya (branch interview-ringkas). */
const GALAT_APLIKASI = [
  { kasus: 'D2', galat: 'Bilah antrean WhatsApp tidak sempat tampil: pemeriksaan 63 butir antrean berurutan ±40 detik.', commit: 'dc7f074', perbaikan: 'Butir diperiksa bersamaan (8 sekaligus): ±6,5 detik, hasil sama.' },
  { kasus: 'D5', galat: '"Kirim ulang undangan" ikut mengirim ulang surat ke penilai, padahal jendelanya menyebut hanya ke kandidat.', commit: '61fb68f', perbaikan: 'Server menerima hanyaKandidat; surat internal tidak dikirim.' },
  { kasus: 'D6', galat: 'Jendela Tinjau hasil menampilkan email, bukan nama, untuk kandidat tanpa tes (Lolos CV → langsung interview).', commit: 'eb5fb09', perbaikan: 'Nama dibaca dari lamaran.' },
  { kasus: 'E1', galat: 'Lowongan tes teknis saja: kandidat yang sudah menjawab tidak bisa dipindahkan ke Interview maupun dicadangkan ("Belum menyelesaikan satu tes pun").', commit: 'a86e1dc', perbaikan: 'keputusanHasilTes() menghitung tes teknis yang dijawab; dikunci cek:tahap.' },
];

type Baris = { bagian: string; kasus: string; langkah: string; harap: string; hasil: string; ok: boolean; bukti?: string; waktu: string; cabang: string };
type Koreksi = { kasus: string; langkah: string; alasan: string };

const baca = <T,>(f: string): T[] => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : []);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Bukti lama `<kasus>-<langkah>.png` di akar cabang → `<bagian>/<kasus>-0n-<langkah>.png`. */
function rapikanBuktiLama(cabang: string): Map<string, string> {
  const peta = new Map<string, string>();
  const dir = join(AKAR, cabang);
  if (!existsSync(dir)) return peta;
  const urut: Record<string, number> = {};
  for (const f of readdirSync(dir).sort()) {
    const m = /^([A-EPFG]\d+[a-z]?)-(.+)\.(png|txt)$/.exec(f);
    if (!m) continue;
    const [, kasus, sisa, ext] = m;
    const tujuanDir = join(dir, FOLDER[kasus[0]]);
    mkdirSync(tujuanDir, { recursive: true });
    const sudah = readdirSync(tujuanDir).filter((x) => x.startsWith(`${kasus}-`)).length;
    urut[kasus] = Math.max(urut[kasus] ?? sudah, sudah) + 1;
    const nama = `${kasus}-${String(urut[kasus]).padStart(2, '0')}-${sisa}.${ext}`;
    const ada = readdirSync(tujuanDir).find((x) => x.endsWith(`-${sisa}.${ext}`) && x.startsWith(`${kasus}-`));
    const tujuan = join(tujuanDir, ada ?? nama);
    if (!ada) copyFileSync(join(dir, f), tujuan);
    peta.set(join(dir, f).replace(/\\/g, '/'), tujuan.replace(/\\/g, '/'));
  }
  return peta;
}

const baris: (Baris & { putaran: number; koreksi?: string })[] = [];
for (const c of CABANG) {
  const peta = rapikanBuktiLama(c);
  const kor = baca<Koreksi>(join(AKAR, `koreksi-${c}.jsonl`));
  const terakhir = new Map<string, Baris & { putaran: number }>();
  for (const b of baca<Baris>(join(AKAR, `kasus-${c}.jsonl`))) {
    const kunci = `${b.kasus}|${b.langkah}`;
    const lama = terakhir.get(kunci);
    terakhir.set(kunci, { ...b, cabang: c, bukti: b.bukti ? (peta.get(b.bukti) ?? b.bukti) : undefined, putaran: (lama?.putaran ?? 0) + 1 });
  }
  for (const b of terakhir.values()) {
    const k = !b.ok ? kor.find((x) => x.kasus === b.kasus && x.langkah === b.langkah) : undefined;
    baris.push({ ...b, ...(k ? { koreksi: k.alasan } : {}) });
  }
}

const status = (b: (typeof baris)[number]) => (b.ok ? 'LULUS' : b.koreksi ? 'LULUS (koreksi spek)' : 'GAGAL');
const idKasus = (k: string) => k.split(' ')[0];
const urutKasus = (a: string, b: string) => a.localeCompare(b, 'id', { numeric: true });

// ── tabel.md ──
let md = '# Uji end-to-end 9j — tabel per kasus\n\n';
for (const c of CABANG) {
  md += `## Branch ${c === 'interview' ? 'interview-ringkas' : 'progress-rekrutmen-ringkas'}\n\n`;
  for (const h of Object.keys(JUDUL)) {
    const isi = baris.filter((b) => b.cabang === c && idKasus(b.kasus)[0] === h).sort((a, b) => urutKasus(a.kasus, b.kasus));
    if (!isi.length) continue;
    md += `### ${JUDUL[h]}\n\n| Kasus | Langkah | Harapan | Hasil | Status | Bukti |\n|---|---|---|---|---|---|\n`;
    for (const b of isi)
      md += `| ${b.kasus} | ${b.langkah} | ${b.harap} | ${b.hasil.slice(0, 160).replace(/\|/g, '/').replace(/\n/g, ' ')} | ${status(b)}${b.koreksi ? ` — ${b.koreksi}` : ''} | ${b.bukti ? relative(AKAR, b.bukti).replace(/\\/g, '/') : '—'} |\n`;
    md += '\n';
  }
}
md += '## Galat aplikasi & commit perbaikan\n\n| Kasus | Galat | Commit | Perbaikan |\n|---|---|---|---|\n';
for (const g of GALAT_APLIKASI) md += `| ${g.kasus} | ${g.galat} | ${g.commit} | ${g.perbaikan} |\n`;
writeFileSync(join(AKAR, 'tabel.md'), md);

// ── index.html ──
const jumlah = (f: (b: (typeof baris)[number]) => boolean) => baris.filter(f).length;
let html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Uji E2E 9j</title><style>
:root{--latar:#f6f7f5;--kartu:#fff;--tinta:#1d2a22;--redup:#5c6b62;--garis:#d9ded9;--lulus:#1f6b3a;--lulus-latar:#e3f2e7;--gagal:#9b1c31;--gagal-latar:#fbe7ea;--koreksi:#7a5300;--koreksi-latar:#fdf2d8}
@media (prefers-color-scheme:dark){:root{--latar:#141815;--kartu:#1c211d;--tinta:#e6ece7;--redup:#9aa79f;--garis:#334038;--lulus:#8fd6a5;--lulus-latar:#1e3326;--gagal:#f2a3b0;--gagal-latar:#3a1d23;--koreksi:#f0c86a;--koreksi-latar:#3a2f15}}
body{margin:0;background:var(--latar);color:var(--tinta);font:14px/1.45 system-ui,sans-serif}
main{max-width:1400px;margin:0 auto;padding:24px 16px}h1{font-size:22px;margin:0 0 4px}h2{font-size:18px;margin:28px 0 8px}h3{font-size:15px;margin:20px 0 6px}
.redup{color:var(--redup)}.ringkas{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0}.ringkas div{background:var(--kartu);border:1px solid var(--garis);border-radius:8px;padding:8px 12px}
.tbl{overflow-x:auto;background:var(--kartu);border:1px solid var(--garis);border-radius:8px}table{border-collapse:collapse;width:100%;min-width:900px}
th,td{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid var(--garis)}th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--redup)}
td.hasil{font-family:ui-monospace,monospace;font-size:12px;max-width:380px;word-break:break-word}
.st{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:600;white-space:nowrap}
.LULUS{background:var(--lulus-latar);color:var(--lulus)}.GAGAL{background:var(--gagal-latar);color:var(--gagal)}.KOREKSI{background:var(--koreksi-latar);color:var(--koreksi)}
a{color:inherit}</style></head><body><main>
<h1>Uji end-to-end 9j — Inbox sampai Interview</h1>
<p class="redup">Staging, surat ditahan. Dibuat ${esc(new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }))} WIB. Catatan terakhir per langkah yang dipakai; "putaran" = berapa kali langkah itu dijalankan.</p>
<div class="ringkas"><div>Langkah: <b>${baris.length}</b></div><div>Lulus: <b>${jumlah((b) => b.ok)}</b></div><div>Lulus sesudah koreksi spek: <b>${jumlah((b) => !b.ok && Boolean(b.koreksi))}</b></div><div>Gagal: <b>${jumlah((b) => !b.ok && !b.koreksi)}</b></div><div>Galat aplikasi diperbaiki: <b>${GALAT_APLIKASI.length}</b></div></div>`;
for (const c of CABANG) {
  html += `<h2>Branch ${c === 'interview' ? 'interview-ringkas' : 'progress-rekrutmen-ringkas'}</h2>`;
  for (const h of Object.keys(JUDUL)) {
    const isi = baris.filter((b) => b.cabang === c && idKasus(b.kasus)[0] === h).sort((a, b) => urutKasus(a.kasus, b.kasus));
    if (!isi.length) continue;
    const g = isi.filter((b) => !b.ok && !b.koreksi).length;
    html += `<h3>${JUDUL[h]} <span class="st ${g ? 'GAGAL' : 'LULUS'}">${g ? `${g} gagal` : 'semua lulus'}</span></h3><div class="tbl"><table><thead><tr><th>Kasus</th><th>Langkah</th><th>Harapan</th><th>Hasil</th><th>Status</th><th>Bukti</th></tr></thead><tbody>`;
    for (const b of isi) {
      const st = status(b);
      const kelas = st === 'LULUS' ? 'LULUS' : st === 'GAGAL' ? 'GAGAL' : 'KOREKSI';
      const bukti = b.bukti && existsSync(b.bukti) ? `<a href="${esc(relative(AKAR, b.bukti).replace(/\\/g, '/'))}">${esc(b.bukti.split('/').pop()!)}</a>` : b.bukti?.endsWith('/') ? `<a href="${esc(relative(AKAR, b.bukti).replace(/\\/g, '/'))}">folder</a>` : '—';
      html += `<tr><td>${esc(b.kasus)}</td><td>${esc(b.langkah)}</td><td>${esc(b.harap)}</td><td class="hasil">${esc(b.hasil.slice(0, 400))}</td><td><span class="st ${kelas}">${st}</span>${b.koreksi ? `<div class="redup">${esc(b.koreksi)}</div>` : ''}${b.putaran > 1 ? `<div class="redup">putaran ${b.putaran}</div>` : ''}</td><td>${bukti}</td></tr>`;
    }
    html += '</tbody></table></div>';
  }
}
html += '<h2>Galat aplikasi &amp; commit perbaikan</h2><div class="tbl"><table><thead><tr><th>Kasus</th><th>Galat</th><th>Commit</th><th>Perbaikan</th></tr></thead><tbody>';
for (const gg of GALAT_APLIKASI) html += `<tr><td>${gg.kasus}</td><td>${esc(gg.galat)}</td><td><code>${gg.commit}</code></td><td>${esc(gg.perbaikan)}</td></tr>`;
html += '</tbody></table></div></main></body></html>';
writeFileSync(join(AKAR, 'index.html'), html);
console.log(`index.html & tabel.md: ${baris.length} langkah, ${jumlah((b) => !b.ok && !b.koreksi)} gagal`);
for (const b of baris.filter((x) => !x.ok && !x.koreksi)) console.log(`  GAGAL [${b.cabang}] ${b.kasus} · ${b.langkah}: ${b.hasil.slice(0, 160)}`);
