/**
 * Menyusun DAFTAR.md per folder, LAPORAN.md, dan index.html dari manifest.json +
 * _catatan.jsonl + _data-ditambahkan.jsonl. TANPA database, TANPA server.
 *   npx tsx uji/screenshot/susun-laporan.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BASE } from '../audit/_server';

const AKAR = 'uji/hasil/screenshot';
type Butir = { id: string; folder: string; jenis: string; url?: string; pemicu?: string; keadaan?: string; jangan?: string[]; efek?: string; catatan?: string };
type Catat = { id: string; folder: string; berkas?: string; tampak?: string; keadaan?: string; pemicu?: string; tooltip?: string; tidak?: string; tambahan?: boolean; waktu?: string };

const manifest = JSON.parse(readFileSync(join(AKAR, 'manifest.json'), 'utf8')) as { butir: Butir[] };
const catatan = existsSync(join(AKAR, '_catatan.jsonl'))
  ? readFileSync(join(AKAR, '_catatan.jsonl'), 'utf8').split('\n').filter(Boolean).map((b) => JSON.parse(b) as Catat)
  : [];
// Catatan terakhir per id menang (skrip bisa diulang); gambar menang atas TIDAK TERSEDIA.
const perId = new Map<string, Catat>();
const ada = (c: Catat) => !!c.berkas && existsSync(join(AKAR, c.folder, c.berkas));
for (const c of catatan) {
  const lama = perId.get(c.id);
  if (lama?.berkas && !c.berkas && ada(lama)) continue;
  perId.set(c.id, { ...lama, ...c });
}

// Menu ⋯ & pop-up per baris dipotret per KOMBINASI yang ditemukan saat berjalan;
// butir manifest yang menebak keadaannya ditutup oleh hasil dinamis folder yang sama.
const dinamis = (b: Butir) =>
  [...perId.values()].filter((c) => ada(c) && c.folder.startsWith(b.folder) && c.tambahan && (b.jenis === 'menu' ? /-menu-kombinasi-/.test(c.id) : b.jenis === 'baris' ? /-menu-kombinasi-|-halaman$/.test(c.id) : false));

const md = (s?: string) => (s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const folderSemua = new Set<string>([...manifest.butir.map((b) => b.folder), ...[...perId.values()].map((c) => c.folder)]);

// ── DAFTAR.md per folder ────────────────────────────────────────────────────
for (const f of [...folderSemua].sort()) {
  const isi = [...perId.values()].filter((c) => c.folder === f).sort((a, z) => (a.berkas ?? 'zz').localeCompare(z.berkas ?? 'zz'));
  if (!isi.length) continue;
  const baris = isi.map((c) => {
    const b = manifest.butir.find((x) => x.id === c.id);
    const nama = c.berkas ? (ada(c) ? `\`${c.berkas}\`` : `\`${c.berkas}\` (hilang)`) : '— TIDAK TERSEDIA';
    return `| ${nama} | ${md(c.tampak ?? c.tidak)} | ${md(c.keadaan ?? b?.keadaan)} | ${md(c.pemicu ?? b?.pemicu ?? b?.url)} | ${md(c.tooltip)} |`;
  });
  mkdirSync(join(AKAR, f), { recursive: true });
  writeFileSync(
    join(AKAR, f, 'DAFTAR.md'),
    `# ${f}\n\n| Berkas | Yang tampak | Keadaan data | Tombol / langkah | title / tooltip |\n|---|---|---|---|---|\n${baris.join('\n')}\n`,
  );
}

/**
 * Padanan: butir manifest (nama tebakan sebelum memotret) → id yang benar-benar
 * dipotret pemotret dinamis (nama dari label tombol). Dicari di folder manifest
 * DAN subfoldernya.
 */
const ALIAS: Record<string, RegExp> = {
  'BELUM_SCREENING-kosong': /^belum-screening-kosong$|^BELUM_SCREENING-kosong$/i,
  'psikotes-tidak-lolos-mati': /^PSIKOTES-tooltip-tidak-lolos/,
  'lolos-cv-template-belum-ada': /^LOLOS_CV-halaman$/,
  'u-tab-ujian': /^u-tt-tab-ujian$/,
  'rincian-lamaran': /^BELUM_SCREENING-popup-rincian-lamaran$/,
  'rincian-lamaran-ubah-data': /^BELUM_SCREENING-rincian-ubah-data$/,
  'pindah-lolos-cv-satu': /^BELUM_SCREENING-popup-pindahkan-ke-lolos-cv$/,
  'pindah-lolos-cv-banyak': /^BELUM_SCREENING-massal-pindahkan-ke-lolos-cv$/,
  'tegas-cadangan-massal': /^BELUM_SCREENING-massal-cadangan$/,
  'tidak-lolos-inbox': /^BELUM_SCREENING-popup-tidak-lolos$/,
  'tidak-lolos-kabar-wa': /^BELUM_SCREENING-tidak-lolos-whatsapp$/,
  'tidak-lolos-kabar-tidak': /^BELUM_SCREENING-tidak-lolos-tidak-dikabari$/,
  'tidak-lolos-galat-alasan': /^BELUM_SCREENING-tidak-lolos-galat-kosong$/,
  'tegas-tidak-lolos-email': /^BELUM_SCREENING-tidak-lolos-tegas-email$/,
  cadangan: /^BELUM_SCREENING-popup-cadangan$/,
  'mengundurkan-diri': /^BELUM_SCREENING-popup-mengundurkan-diri$/,
  'kirim-prescreening-aplikasi': /^LOLOS_CV-popup-kirim-prescreening$/,
  'kirim-prescreening-aplikasi-sunting': /^LOLOS_CV-kirim-prescreening-sunting$/,
  'tegas-kirim-prescreening-email': /^LOLOS_CV-(kirim-ulang-tegas|massal-kirim-prescreening-tegas)$/,
  'kirim-prescreening-wa': /^LOLOS_CV-kirim-prescreening-whatsapp$/,
  'catat-keputusan-wa': /^LOLOS_CV-popup-catat-keputusan$/,
  'tegas-catat-keputusan-lanjut': /^LOLOS_CV-catat-keputusan-tegas-lanjut$/,
  'catat-keputusan-tidak-lolos-di-atas': /^LOLOS_CV-catat-keputusan-tidak-lolos-di-atas$/,
  'buka-kembali-tautan-prescreening': /^LOLOS_CV-popup-buka-kembali$/,
  'kirim-link-psikotes': /^PSIKOTES-popup-kirim-link-psikotes$/,
  'kirim-link-psikotes-wa': /^PSIKOTES-kirim-link-psikotes-whatsapp$/,
  'tegas-kirim-link-psikotes': /^PSIKOTES-kirim-link-psikotes-tegas$/,
  'tinjau-hasil-kirim-ke-user': /^PSIKOTES-tinjau-hasil-kirim-ke-user$/,
  'tegas-kirim-hasil-ke-user': /-tinjau-.*-tegas-kirim-ke-user$/,
  'tegas-lolos-lanjut': /^PSIKOTES-tinjau-hasil-tegas-lolos$/,
  'tidak-lolos-dari-tinjau-hasil': /^PSIKOTES-tinjau-hasil-tidak-lolos-di-atas$/,
  'buka-kembali-sesi': /^PSIKOTES-popup-buka-kembali$/,
  'lihat-link-tes': /^PSIKOTES-popup-lihat-link-tes$/,
  'buat-link-baru': /^PSIKOTES-popup-buat-link-baru$/,
  'sesuaikan-tes': /^PSIKOTES-popup-sesuaikan-tes$/,
  'tegas-kirim-ulang-undangan': /^PSIKOTES-popup-kirim-ulang-undangan$/,
  'kirim-link-baru': /^PSIKOTES-popup-kirim-link-baru$/,
  'kirim-hasil-massal': /^PSIKOTES-massal-kirim-hasil-ke-user$/,
  'panel-wa-ujian': /^TES_TEKNIS-popup-kirim-tautan-ujian$/,
  'ujian-massal': /^TES_TEKNIS-massal-kirim-tautan-ujian$/,
  'jadwal-interview-email': /^INTERVIEW-popup-atur-jadwal-kirim$/,
  'jadwal-interview-wa': /^INTERVIEW-atur-jadwal-kirim-whatsapp$/,
  'jadwal-interview-luar': /^INTERVIEW-atur-jadwal-kirim-sudah-dikabari/,
  'tegas-jadwal-interview': /^INTERVIEW-atur-jadwal-kirim-tegas$/,
  'jadwal-interview-tanpa-sesi': /^INTERVIEW-popup-atur-jadwal-kirim$/,
  'panel-wa-interview': /^INTERVIEW-popup-kirim-wa-undangan$/,
  'undangan-massal': /^INTERVIEW-massal-kirim-undangan-interview$/,
  'tinjau-penilaian-tab-penilaian': /^INTERVIEW-tinjau-penilaian-hasil-tab-penilaian-interview$/,
  'tinjau-hasil-tab-ujian-tulis-ringkasan': /^TES_TEKNIS-tinjau-hasil-sebelumnya-tab-ujian-tulis$/,
};
// Bilah & tombol massal: "<folder>-massal-x" / "<folder>-bilah-massal" → "<TAB>-…".
const MASSAL: Record<string, string> = { '01-inbox': 'BELUM_SCREENING', '02-lolos-cv': 'LOLOS_CV', '03-psikotes': 'PSIKOTES', '04-tes-teknis': 'TES_TEKNIS', '05-interview': 'INTERVIEW', '09-cadangan': 'CADANGAN' };
const KATA: Record<string, string> = { 'pindah-lolos-cv': 'pindahkan-ke-lolos-cv' };
function padanan(b: Butir): Catat | undefined {
  let re = ALIAS[b.id];
  const m = /^(\d\d-[a-z-]+?)-(bilah-massal|massal-(.+))$/.exec(b.id);
  if (!re && m && MASSAL[m[1]] && !b.id.endsWith('-galat')) {
    const ekor = m[3] ? `massal-${KATA[m[3]] ?? m[3]}` : 'bilah-massal';
    re = new RegExp(`^${MASSAL[m[1]]}-${ekor}$`);
  }
  if (!re) return undefined;
  return [...perId.values()].find((c) => (ada(c) || !!c.tooltip) && c.folder.startsWith(b.folder.split('/')[0]) && re!.test(c.id));
}
/** Sebab untuk butir yang memang tidak bisa/ tidak ditampilkan (diperiksa saat memotret). */
const SEBAB: Record<string, string> = {
  'kotak-pengiriman-terputus': 'hanya muncul dari catatan peramban sesudah pengiriman massal benar-benar terputus di tengah; tidak direkayasa',
  'tinjau-hasil-prescreening-wa': 'tidak ada kandidat berjejak prescreening WhatsApp yang sudah punya sesi tes di staging',
  'tinjau-hasil-tab-hasil-form-ringkasan': 'tab "Hasil form" tidak muncul walau formulir data diri sudah dikirim (tab itu hanya untuk tautan FORM gaya lama)',
  'norma-bandingkan': 'tombol "Bandingkan dulu" butuh perubahan norma + rentang tanggal yang lolos pemeriksa; otomasi tidak berhasil memicunya',
  'tp-tes-teknis-tambah-versi': 'Tes teknis belum punya versi WhatsApp tersimpan ("bawaan aplikasi", Versi A baru) — tombol tambah versi tidak tampil',
  'tp-tes-teknis-hapus-versi': 'belum ada versi tersimpan — tidak ada yang bisa dihapus',
  'tp-tidak-lolos-tambah-versi': 'Tidak lolos belum punya versi WhatsApp tersimpan — tombol tambah versi tidak tampil',
  'tp-tidak-lolos-hapus-versi': 'belum ada versi tersimpan — tidak ada yang bisa dihapus',
  'tinjau-hasil-cfit-lihat-soal-kunci-ganda': 'tombol "Lihat N soal ini" hanya muncul kalau kandidat menjawab soal berkunci ganda dengan satu huruf; jawaban contoh memilih dua huruf',
  'tinjau-hasil-papi-saring-faktor': 'tombol nama faktor di tabel PAPI tidak berhasil ditemukan otomasi; saringan "penyumbang faktor" tetap terlihat di gambar tab PAPI → Jawaban',
  'buka-kembali-sesi-tidak-bisa': 'butuh sesi yang seluruh tesnya selesai lalu kedaluwarsa — tidak dibuat (contoh kedaluwarsa yang ada belum/sebagian mulai)',
  'catat-keputusan-wa-galat-jam': 'tidak dicoba: isian jam "kandidat menjawab pada" memakai PilihJam; galat jam di masa depan tidak diotomasi',
};

// ── LAPORAN.md ─────────────────────────────────────────────────────────────
const tidak: string[] = [];
const belum: string[] = [];
let tertutup = 0;
for (const b of manifest.butir) {
  const c = perId.get(b.id);
  if (c && ada(c)) {
    tertutup++;
    continue;
  }
  if (c?.tidak) {
    tidak.push(`| \`${b.id}\` | ${b.folder} | ${md(c.tidak)} |`);
    continue;
  }
  if (c?.tooltip) {
    tertutup++;
    continue; // tooltip bawaan peramban: teksnya dicatat, tanpa gambar terpisah
  }
  const d = dinamis(b);
  if (d.length || padanan(b)) {
    tertutup++;
    continue;
  }
  if (SEBAB[b.id]) {
    tidak.push(`| \`${b.id}\` | ${b.folder} | ${md(SEBAB[b.id])} |`);
    continue;
  }
  belum.push(`| \`${b.id}\` | ${b.folder} | ${md(b.keadaan ?? b.pemicu ?? '')} |`);
}
const tambahan = [...perId.values()].filter((c) => ada(c) && !manifest.butir.some((b) => b.id === c.id));
const perFolder = new Map<string, number>();
for (const c of perId.values()) if (ada(c)) perFolder.set(c.folder.split('/')[0], (perFolder.get(c.folder.split('/')[0]) ?? 0) + 1);
const data = existsSync(join(AKAR, '_data-ditambahkan.jsonl')) ? readFileSync(join(AKAR, '_data-ditambahkan.jsonl'), 'utf8').split('\n').filter(Boolean).map((b) => JSON.parse(b) as Record<string, unknown>) : [];
const total = [...perFolder.values()].reduce((a, x) => a + x, 0);
writeFileSync(
  join(AKAR, 'LAPORAN.md'),
  `# Katalog screenshot — laporan cakupan

Disusun ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC dari \`manifest.json\` (${manifest.butir.length} butir) dan catatan pemotretan.
Server: dev:staging ${new URL(BASE).host}, database staging \`urckafwpgzgbvdyyjwjj\`, surat **ditahan**. Viewport 1440×900 (ponsel 390×844).

## Ringkasan

| | Jumlah |
|---|---|
| Gambar | ${total} |
| Butir manifest tertutup (gambar, teks tooltip, atau kombinasi menu dinamis) | ${tertutup} |
| TIDAK TERSEDIA (dengan sebab) | ${tidak.length} |
| Belum dipotret, tanpa sebab | ${belum.length} |
| Gambar tambahan di luar manifest (kombinasi menu ⋯, pop-up per butir, layar gulir) | ${tambahan.length} |

## Gambar per folder

| Folder | Gambar |
|---|---|
${[...perFolder].sort().map(([f, n]) => `| ${f} | ${n} |`).join('\n')}

## TIDAK TERSEDIA

| Butir | Folder | Sebab |
|---|---|---|
${tidak.join('\n') || '| — | | |'}

## Belum dipotret (tanpa sebab — perlu ditindaklanjuti)

| Butir | Folder | Keadaan yang dibutuhkan |
|---|---|---|
${belum.join('\n') || '| — | | |'}

## Data yang ditambahkan ke staging

${data.map((d) => `- **${d.apa}** — ${md(JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => !['apa', 'waktu'].includes(k)))).slice(0, 300))}`).join('\n')}

## Catatan

- Menu ⋯ dipotret **per kombinasi isi menu yang ditemukan** di setiap tab (skrip membuka menu setiap baris), bukan per keadaan tebakan manifest.
- Tooltip \`title\` bawaan peramban tidak tertangkap gambar; teksnya ada di kolom "title / tooltip" pada DAFTAR.md tiap folder.
- Tombol akhir yang menulis/mengirim tidak ditekan, kecuali di sesi simulasi dan tautan kandidat "Contoh SS" (izin pemilik 30 Oktober 2026).
`,
);

// ── index.html ─────────────────────────────────────────────────────────────
const esc = (s?: string) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const bagian = [...folderSemua].sort().map((f) => {
  const isi = [...perId.values()].filter((c) => c.folder === f && ada(c)).sort((a, z) => a.berkas!.localeCompare(z.berkas!));
  if (!isi.length) return '';
  return `<section id="${esc(f)}"><h2>${esc(f)} <small>${isi.length}</small></h2><div class="kisi">${isi
    .map((c) => {
      const src = relative(AKAR, join(AKAR, c.folder, c.berkas!)).replace(/\\/g, '/');
      return `<figure><a href="${esc(src)}" target="_blank"><img loading="lazy" src="${esc(src)}" alt="${esc(c.tampak)}"></a><figcaption><b>${esc(c.berkas)}</b><br>${esc(c.tampak)}${c.tooltip ? `<br><i>title: ${esc(c.tooltip)}</i>` : ''}</figcaption></figure>`;
    })
    .join('')}</div></section>`;
});
const nav = [...folderSemua].sort().filter((f) => [...perId.values()].some((c) => c.folder === f && ada(c))).map((f) => `<a href="#${esc(f)}">${esc(f)}</a>`).join('');
writeFileSync(
  join(AKAR, 'index.html'),
  `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Katalog Screenshot Rekrutmen</title>
<style>:root{--bg:#f5ffef;--fg:#18181b;--muted:#52525b;--kartu:#fff;--garis:#e4e4e7;--hijau:#00843b}
@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--muted:#aaa;--kartu:#1c1c1c;--garis:#333}}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--garis);padding:12px 16px;z-index:1}
h1{margin:0 0 6px;font-size:18px;color:var(--hijau)}nav{display:flex;flex-wrap:wrap;gap:6px}nav a{font-size:12px;color:var(--muted);text-decoration:none;border:1px solid var(--garis);border-radius:99px;padding:2px 8px}
section{padding:16px}h2{font-size:15px;margin:8px 0}h2 small{color:var(--muted);font-weight:400}
.kisi{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
figure{margin:0;background:var(--kartu);border:1px solid var(--garis);border-radius:10px;overflow:hidden}
img{display:block;width:100%;height:200px;object-fit:cover;object-position:top}figcaption{padding:8px;font-size:12px;color:var(--muted);word-break:break-word}figcaption b{color:var(--fg)}</style></head>
<body><header><h1>Katalog screenshot — aplikasi rekrutmen (staging)</h1><nav>${nav}</nav></header>${bagian.join('')}</body></html>`,
);

console.log(`gambar ${total} · manifest tertutup ${tertutup}/${manifest.butir.length} · TIDAK TERSEDIA ${tidak.length} · belum ${belum.length} · tambahan ${tambahan.length}`);
void statSync;
void readdirSync;
