import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, Prisma } from '@prisma/client';
import { parseRuleExpression } from '../src/lib/scoring/profile-rules';

/**
 * Import (1) 40 rumus penentuan No Profil dan (2) isi rujukan tiap profil.
 *
 *   npm run import:disc-profiles
 *
 * Sumber:
 *   prisma/data/disc-profile-rules.json  — rumus, sudah disalin dari lembar kerja HRD
 *   prisma/data/disc-profiles.txt        — rujukan profil, OPSIONAL
 *
 * File rujukan dibaca apa adanya dari format dokumen HRD:
 *
 *   ==================================================
 *   NO PROFIL : 1
 *   KODE DISC : C
 *   PERSONALITY : LOGICAL THINKER
 *   ==================================================
 *
 *   DETAILS:
 *   - Pendiam
 *   - Anti Kritik
 *
 *   PROFESI YANG SESUAI:
 *   Planner, Engineer, ...
 *
 *   DESKRIPSI KEPRIBADIAN:
 *   Seorang yang praktis, ...
 *
 * Simpan bagian "RUJUKAN" dari dokumen Anda sebagai file itu — tidak perlu
 * diubah formatnya. Kalau filenya belum ada, rumus tetap diimport dan
 * perhitungan tetap menghasilkan No Profil; hanya teks kepribadiannya yang
 * belum muncul di dashboard.
 */

const TEST_CODE = 'DISC';
const RULES_PATH = 'prisma/data/disc-profile-rules.json';
const PROFILES_PATH = 'prisma/data/disc-profiles.txt';

type ProfileEntry = {
  profileNumber: number;
  discCode: string;
  personality: string;
  details: string[];
  professions: string | null;
  description: string | null;
};

function loadRules() {
  const raw = JSON.parse(readFileSync(resolve(RULES_PATH), 'utf8')) as {
    rules?: Array<{ rule: number; signs: unknown; order: unknown }>;
  };
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) {
    throw new Error(`${RULES_PATH}: kunci "rules" kosong atau bukan array.`);
  }

  const seen = new Set<number>();
  const rules = raw.rules.map((r) => {
    if (!Number.isInteger(r.rule)) throw new Error(`${RULES_PATH}: nomor rumus tidak valid.`);
    if (seen.has(r.rule)) throw new Error(`${RULES_PATH}: nomor rumus ${r.rule} duplikat.`);
    seen.add(r.rule);
    // Divalidasi memakai parser yang sama dengan yang dipakai engine.
    parseRuleExpression({ signs: r.signs, order: r.order }, r.rule);
    return { ruleNumber: r.rule, expression: { signs: r.signs, order: r.order } };
  });

  const numbers = [...seen].sort((a, b) => a - b);
  numbers.forEach((n, i) => {
    if (n !== i + 1) throw new Error(`${RULES_PATH}: nomor rumus harus urut 1..N — masalah di ${n}.`);
  });

  return rules;
}

function loadProfiles(): { entries: ProfileEntry[]; issues: string[] } {
  const path = resolve(PROFILES_PATH);
  if (!existsSync(path)) return { entries: [], issues: [] };

  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const issues: string[] = [];
  const entries: ProfileEntry[] = [];

  // Blok dimulai dari "NO PROFIL :" sampai "NO PROFIL :" berikutnya.
  const chunks = text.split(/(?=NO PROFIL\s*:)/i).filter((c) => /NO PROFIL\s*:/i.test(c));

  for (const chunk of chunks) {
    const number = Number(chunk.match(/NO PROFIL\s*:\s*(\d+)/i)?.[1]);
    if (!Number.isInteger(number)) continue;

    const discCode = chunk.match(/KODE DISC\s*:\s*(.+)/i)?.[1]?.trim() ?? '';
    const personality = chunk.match(/PERSONALITY\s*:\s*(.+)/i)?.[1]?.trim() ?? '';

    const details = (section(chunk, 'DETAILS') ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('-'))
      .map((l) => l.replace(/^-\s*/, '').trim())
      .filter(Boolean);

    const professions = clean(section(chunk, 'PROFESI YANG SESUAI'));
    const description = clean(section(chunk, 'DESKRIPSI KEPRIBADIAN'));

    if (!discCode) issues.push(`Profil ${number}: KODE DISC kosong.`);
    if (!personality) issues.push(`Profil ${number}: PERSONALITY kosong.`);
    if (details.length === 0) issues.push(`Profil ${number}: DETAILS kosong.`);
    if (!description) issues.push(`Profil ${number}: DESKRIPSI KEPRIBADIAN kosong.`);

    entries.push({ profileNumber: number, discCode, personality, details, professions, description });
  }

  const numbers = entries.map((e) => e.profileNumber);
  if (new Set(numbers).size !== numbers.length) {
    issues.push('Ada nomor profil yang muncul lebih dari sekali.');
  }

  return { entries, issues };
}

/** Mengambil isi satu bagian sampai judul bagian berikutnya atau akhir blok. */
function section(chunk: string, heading: string): string | null {
  const start = chunk.search(new RegExp(`^${heading}\\s*:`, 'im'));
  if (start === -1) return null;

  const after = chunk.slice(start).replace(new RegExp(`^${heading}\\s*:`, 'i'), '');
  const nextHeading = after.search(/^(DETAILS|PROFESI YANG SESUAI|DESKRIPSI KEPRIBADIAN)\s*:/im);
  const body = nextHeading === -1 ? after : after.slice(0, nextHeading);
  return body.replace(/={5,}/g, '').trim();
}

function clean(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.replace(/\n{3,}/g, '\n\n').trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function main() {
  const rules = loadRules();
  const { entries, issues } = loadProfiles();

  const prisma = new PrismaClient();
  try {
    const def = await prisma.testDefinition.findFirst({
      where: { code: TEST_CODE, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!def) throw new Error(`Definisi test ${TEST_CODE} belum ada. Jalankan npm run db:seed dulu.`);

    // Batas waktu dinaikkan dari default 5 detik karena database berada di
    // server lain (Supabase).
    await prisma.$transaction(
      async (tx) => {
      await tx.profileRule.deleteMany({ where: { testDefinitionId: def.id } });
      await tx.profileRule.createMany({
        data: rules.map((r) => ({
          testDefinitionId: def.id,
          ruleNumber: r.ruleNumber,
          expression: r.expression as Prisma.InputJsonValue,
        })),
      });

      if (entries.length > 0) {
        await tx.profileReference.deleteMany({ where: { testDefinitionId: def.id } });
        await tx.profileReference.createMany({
          data: entries.map((e) => ({
            testDefinitionId: def.id,
            profileNumber: e.profileNumber,
            discCode: e.discCode,
            personality: e.personality,
            details: e.details,
            professions: e.professions,
            description: e.description,
          })),
        });
      }
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`${rules.length} rumus penentuan profil diimport.`);

    if (entries.length === 0) {
      console.log(
        `\nFile ${PROFILES_PATH} belum ada — rujukan kepribadian dilewati.\n` +
          '  Simpan bagian "RUJUKAN" dari dokumen HRD ke path itu, lalu jalankan lagi.\n' +
          '  Tanpa file itu perhitungan tetap menghasilkan No Profil, hanya teks ' +
          'personality dan deskripsinya yang belum muncul.',
      );
    } else {
      console.log(`${entries.length} rujukan profil diimport (nomor ${Math.min(...entries.map((e) => e.profileNumber))}..${Math.max(...entries.map((e) => e.profileNumber))}).`);
      const covered = new Set(entries.map((e) => e.profileNumber));
      const missing = rules.map((r) => r.ruleNumber).filter((n) => !covered.has(n));
      if (missing.length > 0) {
        console.log(`\nPERHATIAN — belum ada rujukan untuk No Profil: ${missing.join(', ')}.`);
      }
    }

    if (issues.length > 0) {
      console.log(`\nPERHATIAN — ${issues.length} bagian rujukan tidak lengkap:`);
      for (const issue of issues) console.log(`  - ${issue}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
