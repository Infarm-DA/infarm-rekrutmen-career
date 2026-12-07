/**
 * Tidak ada SAMBUNGAN KEDUA di dalam transaksi (7 Desember 2026) — TANPA database.
 *
 *   npm run cek:transaksi
 *
 * Yang dijaga: kode di dalam `prisma.$transaction(…)` / `denganRiwayat…(…)` tidak boleh
 * membaca atau menulis lewat `prisma` global. Transaksi sudah memegang satu sambungan;
 * `prisma` di dalamnya meminta sambungan kedua. Di Vercel satu server hanya punya ±3
 * sambungan, jadi tiga permintaan massal bersamaan saling menunggu sampai habis waktu —
 * "2 gagal: Server sedang sibuk" (uji pemilik 26). Tidak pernah terlihat di laptop, yang
 * sambungannya jauh lebih banyak.
 *
 * Cara membaca: badan transaksi ditelusuri sampai ke fungsi yang dipanggilnya. Fungsi yang
 * DIBERI client transaksi (`tx`/`db`/`q`) tetap diperiksa; yang diabaikan di dalamnya hanya
 * cabang "tidak diberi transaksi" (`if (!db) …`, `prisma.$transaction(…)`).
 */
import ts from 'typescript';
import { readFileSync } from 'node:fs';

let gagal = 0;
const benar = (n: string, ok: boolean) => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${n}`);
  if (!ok) gagal++;
};

const cfg = ts.getParsedCommandLineOfConfigFile('tsconfig.json', {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic() {} })!;
const program = ts.createProgram(cfg.fileNames.filter((f) => /\/src\/(lib|app\/api)\//.test(f)), cfg.options);
const cek = program.getTypeChecker();
const sumber = program.getSourceFiles().filter((f) => /\/src\//.test(f.fileName));
const letak = (n: ts.Node) => {
  const f = n.getSourceFile();
  return `src/${f.fileName.split('/src/')[1]}:${f.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
};
type Fungsi = ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression;

function fungsiDari(id: ts.Node): Fungsi | undefined {
  let s = cek.getSymbolAtLocation(id);
  if (!s) return undefined;
  if (s.flags & ts.SymbolFlags.Alias) s = cek.getAliasedSymbol(s);
  const d = s.valueDeclaration;
  if (!d) return undefined;
  if (ts.isFunctionDeclaration(d)) return d;
  if (ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) return d.initializer;
  return undefined;
}
const panggilan = (n: ts.CallExpression) => fungsiDari(ts.isPropertyAccessExpression(n.expression) ? n.expression.name : n.expression);
const diberiTx = (n: ts.CallExpression) => n.arguments.some((a) => /^(tx|db|q)\b/.test(a.getText()));
const bukaTx = (n: ts.CallExpression) => /\$transaction$|^denganRiwayat|^tulisProgress$/.test(n.expression.getText());

/** Jejak ke `prisma` global pertama di badan ini, atau null. `tx` = fungsinya diberi client transaksi. */
const ingat = { true: new Map<ts.Node, string | null>(), false: new Map<ts.Node, string | null>() };
function jejak(badan: ts.Node, tx: boolean): string | null {
  const peta = ingat[`${tx}`];
  if (peta.has(badan)) return peta.get(badan)!;
  peta.set(badan, null);
  let hasil: string | null = null;
  const jalan = (n: ts.Node): void => {
    if (hasil) return;
    if (tx && ts.isIfStatement(n) && /^!(db|tx)$/.test(n.expression.getText())) {
      if (n.elseStatement) jalan(n.elseStatement);
      return;
    }
    if (ts.isPropertyAccessExpression(n) && n.expression.getText() === 'prisma') {
      if (tx && n.name.text === '$transaction') return;
      hasil = `${letak(n)} (${n.getText()})`;
      return;
    }
    if (ts.isCallExpression(n)) {
      const f = panggilan(n);
      // Fungsi bersarang di badan ini sendiri (mis. `jalankan` di gabungPosisi) ikut tertelusuri
      // apa adanya, dengan mode yang sama.
      const bersarang = !!f && f.pos >= badan.pos && f.end <= badan.end;
      if (f?.body && f.body !== badan && !bersarang) {
        const j = jejak(f.body, diberiTx(n));
        if (j) {
          hasil = `${letak(n)} → ${j}`;
          return;
        }
      }
    }
    ts.forEachChild(n, jalan);
  };
  jalan(badan);
  peta.set(badan, hasil);
  return hasil;
}

let transaksi = 0;
const temuan = new Set<string>();
for (const f of sumber) {
  const jalan = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && bukaTx(n)) {
      transaksi++;
      for (const a of n.arguments) {
        const badan = ts.isArrowFunction(a) || ts.isFunctionExpression(a) ? a.body : ts.isIdentifier(a) ? fungsiDari(a)?.body : undefined;
        const j = badan ? jejak(badan, true) : null;
        if (j) temuan.add(`${letak(n)} ⇒ ${j}`);
      }
    }
    ts.forEachChild(n, jalan);
  };
  jalan(f);
}

console.log('Sambungan kedua di dalam transaksi');
benar(`${transaksi} transaksi ditelusuri`, transaksi > 50);
benar(`tidak ada yang memakai prisma global di dalamnya${temuan.size ? `:\n      ${[...temuan].join('\n      ')}` : ''}`, temuan.size === 0);

console.log('Tindakan massal & "Server sedang sibuk"');
const list = readFileSync('src/app/hrd/lamaran/useLamaranList.tsx', 'utf8');
benar('massal(): yang sibuk diulang satu per satu sebelum dicatat gagal', /json\.message === PESAN_SERVER_SIBUK\) return false/.test(list) && /for \(const id of sibuk\)/.test(list));
benar('massal(): yang dihentikan tidak ikut dihitung berhasil', /const berhasil = selesai - gagal\.length/.test(list));
benar('jendela kirim / Tidak lolos: yang sibuk ditanya dulu lalu diulang', /r\.status === null \|\| r\.json\.message === PESAN_SERVER_SIBUK/.test(readFileSync('src/app/hrd/_ui/kiriman-berjalan.ts', 'utf8')));

if (gagal) {
  console.error(`\n${gagal} GAGAL`);
  process.exit(1);
}
console.log('\nBERES');
