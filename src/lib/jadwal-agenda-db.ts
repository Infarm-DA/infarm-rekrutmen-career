import { JenisTautan, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { bacaCorongRingkas, ringkasTabCorong } from './hitung-tab';
import { ringkasSemuaLowongan } from './screening-paket';
import { ringkasPenilaianSesi } from './lembar-kandidat';
import { muatKalender } from './kalender-db';
import { sebutanPosisi, sebutanLowongan } from './lowongan';
import { alamatPenilaiHrd, NAMA_PENILAI_HRD, PERAN_PENILAI_HRD } from './hrd-penilai';
import { awalHariIniWib, type BarisAgenda } from './jadwal-agenda';
import type { BarisLibur } from './hari-libur';

/**
 * Pembaca halaman Jadwal interview & bagian "Interview hari ini" di Kandidat
 * (putaran 3). SATU sumber untuk keduanya. Tanpa migrasi.
 *
 * "Terjadwal & belum dibatalkan" = sesi berjadwal (mulai hari ini WIB atau
 * sesudahnya) yang lamarannya MASIH di tab Interview — tab dihitung aturan yang
 * sama dengan Progress rekrutmen (`ringkasTabCorong()` → `tahapLamaran()`).
 * Kandidat yang keluar dari tab itu (Cadangkan, Tidak lolos, Mengundurkan diri,
 * dipindah ke Offering) jadwalnya dibatalkan/selesai, jadi tidak ikut. Sesi
 * tanpa lamaran (dibuat dari halaman Kandidat) tidak punya tab, jadi tidak ikut.
 */

const SELECT_LAMARAN = {
  id: true,
  applicantName: true,
  applicantEmail: true,
  positionApplied: true,
  positionId: true,
  position: { select: { name: true, jabatan: true, posisi: true } },
  testSession: {
    select: {
      id: true,
      interviewAt: true,
      interviewMinutes: true,
      interviewLocation: true,
      interviewJenis: true,
      interviewGuests: true,
      undanganSaluran: true,
      interviewSentAt: true,
      positionId: true,
    },
  },
  // Formulir data diri yang ikut undangan interview — yang TERAKHIR terbit (pola baris tab Interview).
  screenings: { where: { jenis: JenisTautan.FORM }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
} satisfies Prisma.ApplicationSelect;

export type AgendaInterview = {
  baris: BarisAgenda[];
  libur: BarisLibur[];
  /** Pilihan saringan — dari jadwal yang ada, bukan seluruh daftar user/lowongan. */
  opsiPenilai: string[];
  opsiLowongan: { id: string; nama: string }[];
};

export async function bacaAgendaInterview(sekarang: Date): Promise<AgendaInterview> {
  const awal = awalHariIniWib(sekarang);
  const [ringkas, kal] = await Promise.all([ringkasSemuaLowongan(), muatKalender()]);
  const paket = new Map(ringkas.map((l) => [l.id, l.memakai]));
  const corong = await bacaCorongRingkas({ testSession: { interviewAt: { gte: awal } } });
  const ids = ringkasTabCorong(corong, paket, sekarang).idPerTab.INTERVIEW;
  if (ids.length === 0) return { baris: [], libur: kal.daftar, opsiPenilai: [], opsiLowongan: [] };

  const lamaran = await prisma.application.findMany({ where: { id: { in: ids } }, select: SELECT_LAMARAN });
  const sesi = lamaran.filter((a) => a.testSession?.interviewAt && a.testSession.interviewAt >= awal);
  const sessionIds = sesi.map((a) => a.testSession!.id);
  const positionIds = [...new Set(sesi.map((a) => a.testSession!.positionId ?? a.positionId).filter((x): x is string => !!x))];
  const [penilaian, users] = await Promise.all([
    ringkasPenilaianSesi(sessionIds),
    positionIds.length
      ? prisma.positionUser.findMany({
          where: { positionId: { in: positionIds } },
          select: { positionId: true, nama: true, email: true, peran: true },
        })
      : Promise.resolve([]),
  ]);
  const alamatHrd = alamatPenilaiHrd();

  const baris: BarisAgenda[] = sesi.map((a) => {
    const s = a.testSession!;
    const pid = s.positionId ?? a.positionId;
    const tamu = new Set(s.interviewGuests.map((e) => e.trim().toLowerCase()));
    // Penilai = user lowongan yang alamatnya ada di daftar tamu (yang dicentang di
    // jendela jadwal). Tamu ketikan lain bukan penilai — tidak punya Lembar.
    const penilai = users
      .filter((u) => u.positionId === pid && tamu.has(u.email.trim().toLowerCase()))
      .map((u) => ({
        nama: u.nama,
        timHrd:
          (alamatHrd !== null && u.email.trim().toLowerCase() === alamatHrd) ||
          (u.nama === NAMA_PENILAI_HRD && u.peran === PERAN_PENILAI_HRD),
      }))
      .sort((x, y) => Number(x.timHrd) - Number(y.timHrd) || x.nama.localeCompare(y.nama));
    const p = penilaian.get(s.id);
    const f = a.screenings[0]?.status;
    const jenis = s.interviewJenis === 'ONLINE' || s.interviewJenis === 'OFFLINE' ? s.interviewJenis : null;
    return {
      lamaranId: a.id,
      sessionId: s.id,
      nama: a.applicantName ?? a.applicantEmail,
      lowongan: sebutanPosisi(a.position, a.positionApplied).teks,
      positionId: pid,
      mulai: s.interviewAt!.toISOString(),
      menit: s.interviewMinutes,
      jenis,
      lokasi: s.interviewLocation,
      penilai,
      penilaian: p ? { isi: p.isi, total: p.total } : null,
      formulir: f ? (f === 'MENUNGGU' ? 'BELUM' : 'SUDAH') : null,
      // NULL dengan interviewSentAt terisi dibaca EMAIL (undangan sebelum 9j) — aturan kolomnya.
      saluran: s.undanganSaluran ?? (s.interviewSentAt ? 'EMAIL' : null),
    };
  });

  const opsiPenilai = [...new Set(baris.flatMap((b) => b.penilai.map((p) => p.nama)))].sort((a, b) => a.localeCompare(b));
  const lowonganAda = new Map<string, string>();
  for (const a of sesi) {
    const pid = a.testSession!.positionId ?? a.positionId;
    if (pid && a.position) lowonganAda.set(pid, sebutanLowongan(a.position));
  }
  const opsiLowongan = [...lowonganAda].map(([id, nama]) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama));
  return { baris, libur: kal.daftar, opsiPenilai, opsiLowongan };
}
