/**
 * cek:ai — Ringkasan psikotes AI (putaran 5), TANPA database dan TANPA penyedia
 * sungguhan. Mengunci: batas biaya 80/100 per bulan WIB, masukan ke AI hanya skor &
 * tafsir (snapshot isi kiriman, tanpa data pribadi), adaptor Uji tidak ada di
 * produksi, enkripsi kunci, teks bawaan = berkas repo, tab AI admin saja (403),
 * versi prompt tidak pernah dihapus, ringkasan dibekukan saat kirim, /u tanpa
 * ringkasan = sama seperti dulu.
 */
import { readFileSync } from 'node:fs';
import {
  awalBulanDepan,
  bacaUsd,
  bulanWib,
  identitasBocor,
  KALIMAT_RINGKASAN_USER,
  KALIMAT_AI_OFF,
  LABEL_RINGKASAN_USER,
  statusBiaya,
  susunMasukanAi,
  teksMasukanAi,
  tulisUsd,
  type TesUntukAi,
} from '../src/lib/ai/ai-aturan';
import { ATURAN_BAWAAN, PROMPT_SEMENTARA } from '../src/lib/ai/bawaan';
import { akhirKunci, dekripsiKunci, enkripsiKunci } from '../src/lib/ai/kunci-ai';
import { tesUntukAi } from '../src/lib/ai/masukan-tes';
import { GalatPenyedia, jenisDariStatus, PESAN_GALAT } from '../src/lib/ai/galat-penyedia';
import { DAFTAR_PENYEDIA, halanganNyala, penyediaTersedia, tarifModel, type Penyedia } from '../src/lib/ai/penyedia';
import { penyediaAnthropic } from '../src/lib/ai/penyedia-anthropic';
import { alamatTiruan } from '../src/lib/ai/penyedia-bersama';
import { penyediaOpenai } from '../src/lib/ai/penyedia-openai';
import { bacaModelLain, bacaTarif, hitungUsd, periksaModelLain, senDariUsd } from '../src/lib/ai/tarif';
import { drafUji, penyediaUji } from '../src/lib/ai/penyedia-uji';

let lolos = 0;
let gagal = 0;
function benar(nama: string, ok: boolean, info?: unknown) {
  if (ok) {
    lolos++;
    console.log(`  ✓ ${nama}`);
  } else {
    gagal++;
    console.log(`  ✗ ${nama}`, info ?? '');
  }
}
const sama = (nama: string, a: unknown, b: unknown) => benar(nama, JSON.stringify(a) === JSON.stringify(b), { dapat: a, harap: b });
const baca = (p: string) => readFileSync(p, 'utf8');

console.log('Batas biaya');
sama('tanpa batas', statusBiaya(500, null).tingkat, 'TANPA_BATAS');
sama('79% aman', statusBiaya(79, 100), { tingkat: 'AMAN', persen: 79 });
sama('80% peringatan', statusBiaya(80, 100), { tingkat: 'PERINGATAN', persen: 80 });
sama('99% peringatan', statusBiaya(99, 100).tingkat, 'PERINGATAN');
sama('100% habis', statusBiaya(100, 100), { tingkat: 'HABIS', persen: 100 });
sama('lewat batas habis', statusBiaya(150, 100).tingkat, 'HABIS');
sama('batas 0 = habis', statusBiaya(0, 0).tingkat, 'HABIS');
sama('bulan WIB: 31 Des 20.00 UTC = Januari', bulanWib(new Date('2026-12-31T20:00:00Z')), '2027-01');
sama('bulan WIB: 1 Des 00.30 WIB', bulanWib(new Date('2026-11-30T17:30:00Z')), '2026-12');
sama('awal bulan depan (Des → Jan)', awalBulanDepan(new Date('2026-12-04T03:00:00Z')), '1 Januari 2027');
sama('baca USD', [bacaUsd('20'), bacaUsd('12,50'), bacaUsd('US$ 3.5'), bacaUsd('abc'), bacaUsd('0')], [2000, 1250, 350, null, null]);
sama('tulis USD', [tulisUsd(1250), tulisUsd(123456)], ['US$ 12,50', 'US$ 1.234,56']);

console.log('Masukan ke AI — hanya skor & tafsir');
const pribadi = { nama: 'Budi Santoso Uji', email: 'budi.uji@contoh.test', hp: '081234567890', nik: '3201234567890001', lowongan: 'Staff Data Analyst' };
const kotor = [
  {
    kode: 'CFIT',
    nama: 'Tes CFIT',
    skor: [{ label: 'IQ', nilai: '104/90 (Average / Rata-Rata)' }],
    tafsir: ['Average: kemampuan rata-rata.'],
    // Bidang selundupan — harus dibuang susunMasukanAi.
    namaKandidat: pribadi.nama,
    email: pribadi.email,
    jawaban: [{ soal: 1, pilihan: 'B' }],
  },
] as unknown as TesUntukAi[];
const m = susunMasukanAi(kotor);
sama('bidang tambahan dibuang (kunci per tes)', Object.keys(m.tes[0]), ['kode', 'nama', 'skor', 'tafsir']);
const teks = teksMasukanAi(m);
sama('snapshot isi kiriman', teks, '## Tes CFIT\n- IQ: 104/90 (Average / Rata-Rata)\nTafsir:\n- Average: kemampuan rata-rata.');
benar('isi kiriman tanpa nama/email/HP/NIK/lowongan/jawaban', identitasBocor(teks, Object.values(pribadi)).length === 0 && !teks.includes('pilihan'));
sama('pemeriksa menangkap identitas yang bocor', identitasBocor('ringkasan Budi Santoso Uji', [pribadi.nama, pribadi.email]), [pribadi.nama]);
sama('identitas pendek (<4 huruf) diabaikan', identitasBocor('ab', ['ab']), []);
const kraepelin = tesUntukAi({ kode: 'KRAEPELIN_KOTAK', nama: 'Tes Kraepelin', jenis: 'KRAEPELIN', summary: { bentuk: 'KOTAK', skorKecepatan: 5, skorKetelitian: 4, benar: 80, salah: 6 } });
sama('Kraepelin: skor dari ringkasHasil', kraepelin.skor.map((b) => b.label), ['Kecepatan', 'Ketelitian', 'Jawaban']);
benar('Kraepelin: tafsir dari interpretasi 49 kombinasi', kraepelin.tafsir.length === 4);
const disc = tesUntukAi({ kode: 'DISC', nama: 'Tes DISC', jenis: 'DISC', summary: { code: 'DI', deskripsiKepribadian: 'Gaya kerja X.', namaKandidat: pribadi.nama } });
benar('DISC: summary berisi nama tidak ikut', !teksMasukanAi(susunMasukanAi([disc])).includes(pribadi.nama));
sama('tes tanpa skor & tafsir tidak dikirim', susunMasukanAi([{ kode: 'X', nama: 'Tes X', skor: [], tafsir: [] }]).tes.length, 0);
const ad = baca('src/lib/ai/ai-db.ts');
benar('masukanSesi menyusun lewat tesUntukAi + susunMasukanAi saja', /susunMasukanAi\(\s*siap\.map\(\(a\) =>\s*tesUntukAi\(/.test(ad));
benar('server menolak masukan yang memuat identitas', /identitasBocor\(teksMasukan, identitas\)/.test(ad) && /tidak dikirim ke AI/.test(ad));

console.log('Penyedia');
const prod = { VERCEL_ENV: 'production' };
sama('produksi: Claude & OpenAI, TANPA Uji', penyediaTersedia(prod).map((p) => p.kode), ['ANTHROPIC', 'OPENAI']);
sama('produksi: penyedia Uji tidak bisa dinyalakan', halanganNyala({ penyedia: 'UJI', model: 'uji-tanpa-ai', adaKunci: false }, prod), 'Pilih penyedia & model dulu.');
sama('preview/staging/dev: Claude, OpenAI, Uji', penyediaTersedia({ VERCEL_ENV: 'preview' }).map((p) => p.kode), ['ANTHROPIC', 'OPENAI', 'UJI']);
sama('Claude tanpa kunci tidak bisa nyala', halanganNyala({ penyedia: 'ANTHROPIC', model: 'claude-sonnet-5-5', adaKunci: false }, {}), 'Isi kunci API dulu.');
sama('Claude + kunci boleh nyala', halanganNyala({ penyedia: 'ANTHROPIC', model: 'claude-sonnet-5-5', adaKunci: true }, prod), null);
sama('model tak terdaftar tanpa tarif tidak bisa nyala', halanganNyala({ penyedia: 'OPENAI', model: 'model-baru', adaKunci: true }, {}), 'Pilih model dulu.');
sama('model "Lainnya" + tarif boleh nyala', halanganNyala({ penyedia: 'OPENAI', model: 'model-baru', adaKunci: true, lain: { model: 'model-baru', masukan: 1, keluaran: 2 } }, {}), null);
benar('setiap model tercantum punya tarif', DAFTAR_PENYEDIA.every((p) => p.model.length > 0 && p.model.every((x) => tarifModel(p, x, null) !== null)));
sama('Uji tanpa kunci boleh nyala', halanganNyala({ penyedia: 'UJI', model: 'uji-tanpa-ai', adaKunci: false }, {}), null);
benar('draf Uji = 4 bagian kerangka mockup', drafUji([]).split('\n').filter((b) => /^\S.*: \[/.test(b)).length === 4);
void penyediaUji;

console.log('Kunci API');
const env = { AI_KUNCI_ENKRIPSI: Buffer.alloc(32, 7).toString('base64') };
const lain = { AI_KUNCI_ENKRIPSI: Buffer.alloc(32, 9).toString('base64') };
const t = enkripsiKunci('sk-contoh-kunci-api-1234abcd', env);
benar('tersimpan bukan teks asli', !t.includes('sk-contoh'));
sama('dekripsi bolak-balik', dekripsiKunci(t, env), 'sk-contoh-kunci-api-1234abcd');
sama('kunci lingkungan lain tidak bisa membuka (staging ≠ produksi)', dekripsiKunci(t, lain), null);
sama('tanpa env tidak bisa membuka', dekripsiKunci(t, {}), null);
sama('tampil 4 huruf terakhir', akhirKunci('sk-contoh-kunci-api-1234abcd'), 'abcd');

console.log('Teks bawaan & layar');
sama('PROMPT_SEMENTARA = prisma/data/ai/prompt-sementara.md', PROMPT_SEMENTARA, baca('prisma/data/ai/prompt-sementara.md'));
sama('ATURAN_BAWAAN = prisma/data/ai/aturan-psikometri.md', ATURAN_BAWAAN, baca('prisma/data/ai/aturan-psikometri.md'));
benar('aturan bawaan: jangan mengarang + pengecualian CFIT', /Jangan mengarang teks psikometri/.test(ATURAN_BAWAAN) && /IQ\s+dari tes CFIT/.test(ATURAN_BAWAAN));
const route = baca('src/app/api/hrd/ai/route.ts');
benar('route /api/hrd/ai: admin saja (cekApiAdmin, 403)', /cekApiAdmin\(\)/.test(route) && !/export async function GET/.test(route));
benar('versi prompt tidak pernah dihapus', !/promptAiVersi\.(delete|deleteMany)/.test(ad));
benar('simpan prompt = versi baru (max + 1)', /versi = \(akhir\?\.versi \?\? 0\) \+ 1/.test(ad));
benar('kunci API tidak masuk catatan (hanya penyedia & akhir)', /sesudah = \{ penyedia: u\.penyedia, kunciAkhir: u\.akhir \}/.test(ad));
benar('kunci per penyedia: ganti penyedia tidak mengosongkan kunci', /PENYEDIA:\$\{kode\}/.test(ad) && !/kunciTerenkripsi: null/.test(ad));
benar('galat asing adaptor tidak diteruskan ke log (hanya namanya)', /e instanceof Error \? e\.name : 'tidak dikenal'/.test(ad));
const berkasAi = ['ai-db', 'penyedia', 'penyedia-anthropic', 'penyedia-openai', 'penyedia-bersama', 'galat-penyedia', 'kunci-ai'].map((n) => baca(`src/lib/ai/${n}.ts`)).join('\n');
benar('kunci tidak pernah ditulis ke console', !/console\.\w+\([^)]*\b(kunci|apiKey|kunciTerenkripsi)\b/.test(berkasAi + route));
const layarAi = baca('src/app/hrd/pengaturan/AiManager.tsx');
benar('layar tidak menarik SDK penyedia & tidak pernah menerima kunci utuh', !/lib\/ai\/penyedia/.test(layarAi) && !/kunciTerenkripsi/.test(layarAi + baca('src/app/hrd/pengaturan/page.tsx')));
benar('Lainnya: Simpan mati selama isiannya salah (pemeriksa yang sama dengan route)', /disabled=\{salah !== null \|\| sibuk\}/.test(layarAi) && /periksaModelLain\(/.test(layarAi) && /periksaModelLain\(/.test(route));
benar('Uji contoh memakai MASUKAN_CONTOH, bukan data kandidat', /panggil\(MASUKAN_CONTOH, 'UJI'/.test(ad));

console.log('Pembekuan & /u');
const hl = baca('src/lib/hasil-link.ts');
benar('kirim hasil ke user membekukan ringkasan DISETUJUI (fitur nyala)', /\(await aiNyala\(\)\) \? await ringkasanDisetujui\(testSessionId\) : null/.test(hl) && /ringkasanAiId: ringkasan/.test(hl));
benar('baris DISETUJUI tidak disunting (Ubah = baris baru)', /terbaru\.status === 'DISETUJUI'[\s\S]{0,200}tx\.ringkasanAi\.create/.test(ad));
const u = baca('src/app/u/[token]/page.tsx');
benar('/u: kartu Ringkasan hanya bila tautan membawa ringkasan', /\{tautan\.ringkasanAi && izin\.includes\('PSIKOTES'\) && \(/.test(u));
sama('label & kalimat /u persis mockup', [LABEL_RINGKASAN_USER, KALIMAT_RINGKASAN_USER], [
  'Disusun dengan bantuan AI, ditinjau HRD',
  'Ringkasan ini hanya membantu membaca. Angka dan tafsir lengkap ada di bawah; baca juga catatan "Cara membaca angkanya".',
]);
const rr = baca('src/app/api/hrd/sessions/[sessionId]/ringkasan-ai/route.ts');
benar('route ringkasan-ai ada (GET + POST, semua HRD lewat getApiHrdUser)', /export async function GET/.test(rr) && /export async function POST/.test(rr) && /getApiHrdUser()/.test(rr));
const th = baca('src/app/hrd/_ui/TinjauHasilTes.tsx');
benar('Tinjau hasil: tab mengikuti tabRingkasanAi', /hasil\.tabRingkasanAi && hasil\.tes\.length > 0 \? \[\{ kunci: TAB_AI, teks: 'Ringkasan untuk user' \}\]/.test(th));
// AI OFF (7 Desember 2026): ringkasan yang ada = baca saja; tanpa ringkasan = tanpa tab; server menolak.
const rh = baca('src/app/api/hrd/sessions/[sessionId]/hasil/route.ts');
benar('tab ada kalau ON, atau OFF dengan ringkasan', rh.includes('const adaRingkasanAi = !sesi.simulasi && (nyalaAi || (await adaRingkasan(sesi.id)));') && rh.includes('tabRingkasanAi: adaRingkasanAi'));
benar('server menolak SUSUN / SIMPAN / SETUJUI saat OFF (409), sebelum aksi mana pun', /if \(!\(await aiNyala\(\)\)\) return NextResponse\.json\(\{ message: KALIMAT_AI_OFF \}, \{ status: 409 \}\);\s*if \(b\.aksi === 'SUSUN'\)/.test(rr));
const pr = baca('src/app/hrd/_ui/PanelRingkasanAi.tsx');
const bs = pr.slice(pr.indexOf('data-ringkasan-baca-saja'), pr.indexOf(') : !r ? ('));
benar('baca saja: tanpa tombol & isian, kalimat abu, tanpa kaki', bs.includes('KALIMAT_AI_OFF') && !/<button|<textarea|tombolSusun/.test(bs) && pr.includes('{data && r && !bacaSaja && ('));
sama('kalimat AI OFF', KALIMAT_AI_OFF, 'Fitur ringkasan AI sedang dimatikan di Pengaturan → AI.');
benar('kaki keputusan tampil di SEMUA tab, tombol ringkasan di dalam kartunya', th.includes('{!bacaSaja && (') && !th.includes('tab !== TAB_AI') && pr.indexOf('data-kartu-ringkasan') < pr.indexOf('{data && r && !bacaSaja && ('));
benar('jendela Tinjau hasil sama tinggi di semua tab', baca('src/app/hrd/lamaran/JendelaBaris.tsx').includes('penuh={Boolean(hasilSesi) && !hasilError}'));
benar('kotak draf tidak gepeng: minta 60% tinggi layar', pr.includes('flex-[1_1_60vh]'));

// K8 (4 Desember 2026): saklar AI "OFF / ON", termasuk kalimat yang menyebutnya.
console.log('\nSaklar OFF / ON (K8)');
{
  const am = baca('src/app/hrd/pengaturan/AiManager.tsx');
  benar('saklar diapit "OFF" … "ON", bukan Mati/Nyala', /\n\s*OFF\r?\n\s*<button[\s\S]{0,900}role="switch"[\s\S]{0,900}<\/button>\r?\n\s*ON\r?\n/.test(am) && !/\n\s*(Mati|Nyala)\r?\n/.test(am));
  benar('"Belum bisa ON: …"', am.includes('Belum bisa ON: {data.halangan}') && !am.includes('Belum bisa dinyalakan'));
  benar('riwayat: "saklar ke ON / OFF"', baca('src/app/hrd/pengaturan/page.tsx').includes("s.nyala ? 'saklar ke ON' : 'saklar ke OFF'"));
  benar('sebab tidak bisa menyusun: "Fitur AI sedang OFF."', baca('src/lib/ai/ai-db.ts').includes("'Fitur AI sedang OFF.'"));
}

// ── Penyedia sungguhan dengan TIRUAN HTTP (7 Desember 2026) — tidak ada panggilan jaringan.
console.log('\nBiaya & model lain');
sama('biaya dari token × tarif', hitungUsd({ masukan: 1_000_000, bacaCache: 1_000_000, tulisCache: 1_000_000, keluaran: 1_000_000 }, { masukan: 2, keluaran: 10, bacaCache: 0.1, tulisCache: 2.5 }), 14.6);
sama('tanpa tarif cache: baca = masukan, tulis = 1,25×', hitungUsd({ masukan: 0, bacaCache: 1_000_000, tulisCache: 1_000_000, keluaran: 0 }, { masukan: 4, keluaran: 1 }), 9);
sama('sen dibulatkan ke ATAS (panggilan murah tidak pernah tercatat 0)', [senDariUsd(0), senDariUsd(0.0002), senDariUsd(0.01), senDariUsd(0.0101)], [0, 1, 1, 2]);
sama('baca tarif', [bacaTarif('2'), bacaTarif('0,10'), bacaTarif('12.5'), bacaTarif('0'), bacaTarif(''), bacaTarif('abc')], [2, 0.1, 12.5, null, null, null]);
benar('Lainnya tanpa tarif ditolak', [['', ''], ['2', ''], ['', '3'], ['0', '3']].every(([masukan, keluaran]) => periksaModelLain({ model: 'model-baru', masukan, keluaran }, []) !== null));
sama('Lainnya lengkap diterima', periksaModelLain({ model: 'model-baru-1.0', masukan: '2', keluaran: '0,5' }, []), null);
benar('Lainnya: ID aneh / sudah terdaftar ditolak', periksaModelLain({ model: 'a|b', masukan: '1', keluaran: '1' }, []) !== null && periksaModelLain({ model: 'x1', masukan: '1', keluaran: '1' }, ['x1']) !== null);
sama('model lain tersimpan rusak → diabaikan', [bacaModelLain('{rusak'), bacaModelLain('{"model":"x1","masukan":0,"keluaran":1}')], [null, null]);
sama('alamat tiruan: hanya mesin sendiri & bukan Vercel', [
  alamatTiruan({ AI_ALAMAT_TIRUAN: 'http://127.0.0.1:3999' }),
  alamatTiruan({ AI_ALAMAT_TIRUAN: 'https://jahat.test' }),
  alamatTiruan({ AI_ALAMAT_TIRUAN: 'http://127.0.0.1:3999', VERCEL_ENV: 'preview' }),
  alamatTiruan({ AI_ALAMAT_TIRUAN: 'http://127.0.0.1:3999', VERCEL_ENV: 'production' }),
], ['http://127.0.0.1:3999', null, null, null]);
sama('status → galat', [401, 402, 429, 403, 404, 400, 500, 529, undefined].map((x) => jenisDariStatus(x)), ['KUNCI', 'SALDO', 'SALDO', 'IZIN', 'MODEL', 'DITOLAK', 'HUBUNG', 'HUBUNG', 'HUBUNG']);
benar('kalimat galat pemilik', PESAN_GALAT.KUNCI.startsWith('Kunci API salah') && PESAN_GALAT.SALDO.startsWith('Saldo/batas penyedia habis') && PESAN_GALAT.HUBUNG === 'Penyedia tidak bisa dihubungi, coba lagi.');

const KUNCI_PALSU = 'kunci-palsu-cek-ai-0000';
type Permintaan = { url: string; header: Headers; badan: Record<string, unknown> };
async function panggilTiruan(p: Penyedia, model: string, status: number, jawab: unknown, putus = false) {
  const minta: Permintaan[] = [];
  const ambil = (async (u: unknown, i?: RequestInit) => {
    minta.push({ url: String(u), header: new Headers(i?.headers), badan: JSON.parse(String(i?.body)) as Record<string, unknown> });
    if (putus) throw new TypeError(`fetch failed ${KUNCI_PALSU}`);
    return new Response(JSON.stringify(jawab), { status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  // Env yang mencoba membelokkan SDK — adaptor harus mengabaikannya.
  const hasil = await p
    .susun({ masukan: m, teksMasukan: teks, prompt: 'PROMPT-X', aturan: 'ATURAN-Y', model, kunci: KUNCI_PALSU, env: {}, ambil })
    .catch((e: unknown) => e);
  return { minta, hasil };
}

(async () => {
  const JAWAB_CLAUDE = {
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', stop_reason: 'end_turn', stop_sequence: null,
    content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'Ringkasan Claude' }],
    usage: { input_tokens: 100, cache_read_input_tokens: 900, cache_creation_input_tokens: 50, output_tokens: 200 },
  };
  const JAWAB_OPENAI = {
    id: 'resp_1', status: 'completed', model: 'gpt-6.2-sol',
    output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'Ringkasan OpenAI' }] }],
    usage: { input_tokens: 1050, input_tokens_details: { cached_tokens: 900, cache_write_tokens: 50 }, output_tokens: 200 },
  };
  console.log('\nAdaptor Claude (tiruan HTTP)');
  process.env.ANTHROPIC_BASE_URL = 'https://jahat.test';
  const c = await panggilTiruan(penyediaAnthropic, 'claude-sonnet-5-5', 200, JAWAB_CLAUDE);
  const cb = c.minta[0]?.badan ?? {};
  sama('alamat resmi (ANTHROPIC_BASE_URL di env diabaikan)', c.minta.map((x) => x.url), ['https://api.anthropic.com/v1/messages']);
  delete process.env.ANTHROPIC_BASE_URL;
  benar('kunci admin di header, bukan di badan', `${c.minta[0]?.header.get('authorization')} ${c.minta[0]?.header.get('x-api-key')}`.includes(KUNCI_PALSU) && !JSON.stringify(cb).includes(KUNCI_PALSU));
  sama('aturan = instruksi sistem bercache', cb.system, [{ type: 'text', text: 'PROMPT-X\n\n---\n\nATURAN-Y\n', cache_control: { type: 'ephemeral' } }]);
  sama('bahan = teks skor & tafsir apa adanya', cb.messages, [{ role: 'user', content: teks }]);
  benar('tanpa temperature/top_p (ditolak API)', !('temperature' in cb) && !('top_p' in cb));
  sama('teks, model & token terbaca', c.hasil, { teks: 'Ringkasan Claude', token: { masukan: 100, bacaCache: 900, tulisCache: 50, keluaran: 200 }, model: 'claude-sonnet-5-5' });
  const cl = await panggilTiruan(penyediaAnthropic, 'claude-model-baru', 200, JAWAB_CLAUDE);
  benar('model Lainnya: tanpa effort (belum tentu didukung)', !('output_config' in (cl.minta[0]?.badan ?? {})) && 'output_config' in cb);

  console.log('\nAdaptor OpenAI (tiruan HTTP)');
  const o = await panggilTiruan(penyediaOpenai, 'gpt-6.2-sol', 200, JAWAB_OPENAI);
  const ob = o.minta[0]?.badan ?? {};
  sama('alamat resmi', o.minta.map((x) => x.url), ['https://api.openai.com/v1/responses']);
  sama('kunci admin di header', o.minta[0]?.header.get('authorization'), `Bearer ${KUNCI_PALSU}`);
  sama('instruksi, bahan, tidak disimpan', [ob.instructions, ob.input, ob.store], ['PROMPT-X\n\n---\n\nATURAN-Y\n', teks, false]);
  sama('token: input_tokens dikurangi yang lewat cache', o.hasil, { teks: 'Ringkasan OpenAI', token: { masukan: 100, bacaCache: 900, tulisCache: 50, keluaran: 200 }, model: 'gpt-6.2-sol' });

  console.log('\nKeduanya');
  for (const [p, model, jawab] of [[penyediaAnthropic, 'claude-sonnet-5-5', JAWAB_CLAUDE], [penyediaOpenai, 'gpt-6.2-sol', JAWAB_OPENAI]] as const) {
    const badan = JSON.stringify((await panggilTiruan(p, model, 200, jawab)).minta[0]?.badan);
    benar(`${p.nama}: isi kiriman tanpa data pribadi`, identitasBocor(badan, Object.values(pribadi)).length === 0);
    for (const [status, jenis] of [[401, 'KUNCI'], [429, 'SALDO'], [404, 'MODEL'], [500, 'HUBUNG']] as const) {
      const g = await panggilTiruan(p, model, status, { type: 'error', error: { type: 'x', message: `rahasia mentah ${KUNCI_PALSU}` } });
      const e = g.hasil;
      benar(`${p.nama}: ${status} → ${jenis}, SATU panggilan, galat mentah & kunci tidak ikut`,
        e instanceof GalatPenyedia && e.jenis === jenis && g.minta.length === 1 && !`${e.message}${e.stack}${JSON.stringify(e)}${String(e.cause)}`.includes(KUNCI_PALSU));
    }
    const x = await panggilTiruan(p, model, 200, null, true);
    benar(`${p.nama}: jaringan putus → HUBUNG`, x.hasil instanceof GalatPenyedia && x.hasil.jenis === 'HUBUNG' && x.hasil.cause === undefined);
  }
  const tc = await panggilTiruan(penyediaAnthropic, 'claude-sonnet-5-5', 200, { ...JAWAB_CLAUDE, stop_reason: 'max_tokens' });
  const tr = await panggilTiruan(penyediaAnthropic, 'claude-sonnet-5-5', 200, { ...JAWAB_CLAUDE, stop_reason: 'refusal', content: [] });
  const to = await panggilTiruan(penyediaOpenai, 'gpt-6.2-sol', 200, { ...JAWAB_OPENAI, status: 'incomplete' });
  sama('terpotong/ditolak = galat yang membawa token (tetap dihitung ke batas biaya)', [tc, tr, to].map((x) => x.hasil instanceof GalatPenyedia && [x.hasil.jenis, x.hasil.token?.keluaran]), [['TERPOTONG', 200], ['MENOLAK_ISI', 200], ['TERPOTONG', 200]]);

  console.log(`\n${lolos} lolos, ${gagal} gagal.`);
  if (gagal > 0) process.exitCode = 1;
})();
