/**
 * UJI BEBAN — langkah 2: N kandidat mengerjakan psikotes. SEMENTARA, tidak di-commit.
 *
 *   npx tsx scripts/_uji-kandidat.ts --base https://… --folder <folder> [--skala 1] [--hanya 1]
 *
 * Meniru permintaan yang dikirim layar kandidat sungguhan, dengan tempo nyata
 * (skala 1 ≈ 55 menit per kandidat): halaman, isi data diri, mulai, jawaban per
 * klik, tanya sisa waktu tiap 15 detik, gambar CFIT, video ditonton PENUH sekali,
 * kirim. Berkas statis (JS, CSS, font, logo) diambil sekali per kandidat —
 * seperti perangkat yang baru pertama kali membuka.
 *
 * Tidak ada email yang berangkat dari jalur ini. Jawaban diacak: yang diukur
 * pemakaian, bukan skor.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pencatat, minta, tidur, acak, type Jawaban } from './_uji-http';

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const BASE = (arg('base') ?? '').replace(/\/$/, '');
const FOLDER = arg('folder') ?? '';
const SKALA = Number(arg('skala') ?? 1);
const HANYA = arg('hanya') ? Number(arg('hanya')) : undefined;
if (!BASE || !FOLDER) throw new Error('--base dan --folder wajib');

type Item = { id: string; itemNumber: number; bagian: number | null; opsi: string[] };
type Bahan = {
  sesi: { id: string; token: string; email: string; nama: string; attempts: { id: string; code: string }[] }[];
  soal: Record<string, { config: unknown; items: Item[] }>;
};
const bahan: Bahan = JSON.parse(readFileSync(join(FOLDER, 'bahan.json'), 'utf8'));
const log = new Pencatat(join(FOLDER, 'kandidat.jsonl'));

const SYNC_MS = 15_000;
const menit = (m: number) => m * 60_000 * SKALA;
const detik = (s: number) => s * 1000 * SKALA;
/** Lama menonton satu video instruksi — tidak memengaruhi byte video (diunduh penuh), hanya jumlah tanya-waktu di layar CFIT. */
const LAMA_VIDEO_MS = detik(90);

class Kandidat {
  private sudahStatis = new Set<string>();
  constructor(private s: Bahan['sesi'][number]) {}
  private get t() {
    return `${BASE}/t/${this.s.token}`;
  }
  private get api() {
    return `${BASE}/api/candidate/${this.s.token}`;
  }

  private async req(jenis: string, url: string, o: Parameters<typeof minta>[1] = {}, tujuan: 'VERCEL' | 'SUPABASE' | 'LAIN' = 'VERCEL'): Promise<Jawaban> {
    const j = await minta(url, o);
    log.tulis({
      t: new Date().toISOString(),
      siapa: this.s.nama,
      jenis,
      metode: o.metode ?? 'GET',
      url: url.replace(this.s.token, '{token}').replace(/X-Amz[^&]*|token=[^&]*/g, '…'),
      status: j.status,
      byteKabel: j.byteKabel,
      byteIsi: j.body.length,
      ms: Math.round(j.ms),
      vercelCache: (j.headers['x-vercel-cache'] as string) ?? undefined,
      tujuan,
    });
    return j;
  }

  /** Navigasi App Router (Link / router.push / refresh): RSC, bukan HTML penuh. */
  private nav(jenis: string, url: string) {
    return this.req(jenis, url, { headers: { RSC: '1' } });
  }

  private async statis(html: string) {
    const urls = new Set<string>();
    for (const m of html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|png|jpg|svg|ico|woff2))"/g)) urls.add(m[1]);
    for (const u of urls) {
      if (this.sudahStatis.has(u)) continue;
      this.sudahStatis.add(u);
      const j = await this.req('statis', BASE + u);
      if (u.endsWith('.css')) {
        for (const f of j.body.toString('utf8').matchAll(/url\((\/_next\/static\/media\/[^)]+)\)/g)) {
          if (!this.sudahStatis.has(f[1])) {
            this.sudahStatis.add(f[1]);
            await this.req('statis', BASE + f[1]);
          }
        }
      }
    }
  }

  /** Video ditonton penuh sekali: rute aplikasi (307) lalu berkasnya dari Supabase, diunduh utuh. */
  private async video(attemptId: string, kunci: string, isiHalaman: string) {
    if (!isiHalaman.includes(`/video/${kunci}`)) {
      log.tulis({ t: new Date().toISOString(), siapa: this.s.nama, jenis: 'video-tidak-tampil', metode: '-', url: kunci, status: 0, byteKabel: 0, byteIsi: 0, ms: 0, tujuan: 'LAIN' });
      return;
    }
    const r = await this.req('video-rute', `${this.api}/attempt/${attemptId}/video/${kunci}`, { bacaIsi: false });
    const ke = r.headers.location;
    if (r.status >= 300 && r.status < 400 && ke) {
      await this.req(`video-berkas:${kunci}`, ke, { bacaIsi: false, headers: { 'accept-encoding': 'identity' } }, 'SUPABASE');
    }
  }

  private pollingAktif = false;
  private async polling(attemptId: string) {
    this.pollingAktif = true;
    await this.req('time', `${this.api}/attempt/${attemptId}/time`);
    while (this.pollingAktif) {
      await tidur(SYNC_MS * SKALA);
      if (!this.pollingAktif) break;
      await this.req('time', `${this.api}/attempt/${attemptId}/time`);
    }
  }
  private hentikanPolling() {
    this.pollingAktif = false;
  }

  private jawab(attemptId: string, testItemId: string, answer: unknown, ms: number) {
    return this.req('answer', `${this.api}/attempt/${attemptId}/answer`, {
      metode: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ testItemId, answer, timeSpentMs: Math.round(ms) }),
    });
  }

  async jalan() {
    // Halaman pembuka — kunjungan pertama, HTML penuh + berkas statis.
    const pembuka = await this.req('halaman', this.t);
    await this.statis(pembuka.body.toString('utf8'));
    await tidur(detik(20));

    const profil = await this.nav('rsc', `${this.t}/profile`);
    await tidur(detik(60));
    await this.req('profile', `${this.api}/profile`, {
      metode: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fullName: this.s.nama,
        email: this.s.email,
        phone: '081234567890',
        birthDate: '1998-01-01',
        gender: 'FEMALE',
        address: '',
        major: '',
        positionApplied: '',
        lastEducation: 'S1/D4',
        lastEducationLainnya: '',
      }),
    });
    void profil;
    await this.nav('rsc', `${this.t}/profile`); // router.refresh()
    await this.nav('rsc', this.t); // push ke halaman utama

    for (const a of this.s.attempts) {
      await this.kerjakan(a.id, a.code);
      await this.nav('rsc', this.t); // "Kembali ke halaman utama"
      await tidur(detik(20));
    }
  }

  private async mulai(attemptId: string, videoKunci: string | null) {
    const petunjuk = await this.nav('rsc', `${this.t}/test/${attemptId}`);
    if (videoKunci) {
      await this.video(attemptId, videoKunci, petunjuk.body.toString('utf8'));
      await tidur(LAMA_VIDEO_MS);
    } else {
      await tidur(detik(45));
    }
    await this.req('start', `${this.api}/attempt/${attemptId}/start`, { metode: 'POST' });
    return this.nav('rsc', `${this.t}/test/${attemptId}`); // router.refresh() → runner
  }

  private async kirim(attemptId: string, alasan: 'submitted' | 'timeup') {
    this.hentikanPolling();
    await this.req('submit', `${this.api}/attempt/${attemptId}/submit`, { metode: 'POST' });
    await this.nav('rsc', `${this.t}/done?reason=${alasan}`);
  }

  private async kerjakan(attemptId: string, code: string) {
    const items = bahan.soal[code].items;
    if (code === 'PAPI') {
      await this.mulai(attemptId, null);
      const poll = this.polling(attemptId);
      const jeda = menit(12) / items.length;
      for (const it of items) {
        await tidur(jeda);
        await this.jawab(attemptId, it.id, { choice: acak(it.opsi) }, jeda);
      }
      await this.kirim(attemptId, 'submitted');
      await poll;
    } else if (code === 'DISC') {
      await this.mulai(attemptId, null);
      const poll = this.polling(attemptId);
      const jeda = menit(8) / items.length / 2;
      for (const it of items) {
        const [most, least] = [...it.opsi].sort(() => Math.random() - 0.5);
        await tidur(jeda);
        await this.jawab(attemptId, it.id, { most, least: null }, jeda);
        await tidur(jeda);
        await this.jawab(attemptId, it.id, { most, least }, jeda * 2);
      }
      await this.kirim(attemptId, 'submitted');
      await poll;
    } else if (code === 'BELBIN') {
      await this.mulai(attemptId, null);
      const poll = this.polling(attemptId);
      const langkah = [4, 3, 2, 1];
      const jeda = menit(7) / items.length / langkah.length;
      for (const it of items) {
        const pilih = [...it.opsi].sort(() => Math.random() - 0.5).slice(0, langkah.length);
        const alokasi: Record<string, number> = {};
        for (let k = 0; k < langkah.length; k++) {
          alokasi[pilih[k]] = langkah[k];
          await tidur(jeda);
          await this.jawab(attemptId, it.id, { allocations: { ...alokasi } }, jeda);
        }
      }
      await this.kirim(attemptId, 'submitted');
      await poll;
    } else if (code === 'KRAEPELIN_KOTAK') {
      const runner = await this.mulai(attemptId, 'kraepelin');
      await this.statis(runner.body.toString('utf8'));
      await this.req('statis', `${BASE}/suara/pindah.mp3`); // rekaman aba-aba, sekali
      const poll = this.polling(attemptId);
      // 130 slot dalam 480 detik: 99 jawaban + 31 PINDAH berselang-seling.
      const jeda = detik(480) / items.length;
      let pindah = 0;
      for (let k = 0; k < items.length; k++) {
        await tidur(jeda);
        const harusPindah = pindah < 31 && (k + 1) % 4 === 0;
        if (harusPindah) pindah++;
        await this.jawab(attemptId, items[k].id, harusPindah ? { pindah: true } : { angka: Math.floor(Math.random() * 10) }, jeda);
      }
      await this.kirim(attemptId, 'submitted'); // "Kirim jawaban" setelah soal ke-130
      await poll;
    } else if (code === 'CFIT') {
      const cfg = bahan.soal.CFIT.config as { bagian: { nomor: number; detik: number; jumlahJawaban: number }[] };
      const runner = await this.mulai(attemptId, 'cfit-pembuka');
      const isiRunner = runner.body.toString('utf8');
      const poll = this.polling(attemptId); // berjalan juga di layar instruksi antar bagian
      for (const b of cfg.bagian) {
        await this.video(attemptId, `cfit-bagian-${b.nomor}`, isiRunner);
        await tidur(LAMA_VIDEO_MS);
        const mulaiBagian = performance.now();
        await this.req('bagian-mulai', `${this.api}/attempt/${attemptId}/bagian/${b.nomor}`, {
          metode: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ lanjut: false }),
        });
        const soalBagian = items.filter((it) => it.bagian === b.nomor);
        const jatah = detik(b.detik) * 0.85;
        const jeda = jatah / soalBagian.length / b.jumlahJawaban;
        for (let k = 0; k < soalBagian.length; k++) {
          const it = soalBagian[k];
          // Gambar soal ini + pramuat soal berikutnya (yang sebelumnya sudah ada di cache).
          if (k === 0) await this.req('gambar', `${this.api}/attempt/${attemptId}/gambar/${it.itemNumber}`, { bacaIsi: false });
          if (k + 1 < soalBagian.length) await this.req('gambar', `${this.api}/attempt/${attemptId}/gambar/${soalBagian[k + 1].itemNumber}`, { bacaIsi: false });
          const huruf = [...it.opsi].sort(() => Math.random() - 0.5).slice(0, b.jumlahJawaban);
          for (let h = 1; h <= huruf.length; h++) {
            await tidur(jeda);
            await this.jawab(attemptId, it.id, { pilihan: huruf.slice(0, h) }, jeda);
          }
        }
        // Waktu bagian dihabiskan apa adanya — tidak ada perpindahan lebih awal.
        const sisa = detik(b.detik) - (performance.now() - mulaiBagian);
        if (sisa > 0) await tidur(sisa + 1500);
      }
      await this.kirim(attemptId, 'timeup');
      await poll;
    }
  }
}

async function main() {
  const daftar = HANYA ? bahan.sesi.slice(0, HANYA) : bahan.sesi;
  console.log(`Mulai ${daftar.length} kandidat ke ${BASE}, skala ${SKALA}`);
  const hasil = await Promise.allSettled(
    daftar.map(async (s, i) => {
      await tidur(i * 30_000 * SKALA); // datang bergiliran
      await new Kandidat(s).jalan();
      console.log(`  selesai: ${s.nama}`);
    }),
  );
  hasil.forEach((h, i) => h.status === 'rejected' && console.error(`  GAGAL ${daftar[i].nama}:`, h.reason));
  console.log(`Selesai. ${log.catatan.length} permintaan tercatat.`);
}
main();
