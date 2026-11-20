/** BACA saja: asal gambar CFIT berlaku per soal (staging). */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
async function main() {
  const r = await prisma.gambarSoalCfit.findMany({ where: { berlaku: true }, select: { itemNumber: true, asal: true, testDefinition: { select: { code: true } } }, orderBy: { itemNumber: 'asc' } });
  const g: Record<string, number[]> = {};
  for (const x of r) (g[`${x.testDefinition.code}:${x.asal}`] ??= []).push(x.itemNumber);
  console.log(JSON.stringify(g));
  await prisma.$disconnect();
}
void main();
