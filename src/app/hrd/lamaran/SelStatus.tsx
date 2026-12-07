// Pecahan dari LamaranList.tsx (30 November 2026) — isi dipindah apa adanya.
import { Fragment } from 'react';
import Link from 'next/link';
import { Pil } from '../_ui/Panel';
import { KELAS_LENCANA, type NadaLencana } from '@/lib/lencana';
import { type LamaranLain } from '@/lib/lamaran-ganda';
import { JARAK, lebarLencana, susunPenanda, type Penanda } from '@/lib/penanda-status';
import { alasanCekNama, perluCekNama } from '@/lib/cek-nama';
import { type KeadaanInterview } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { tambahLebarStatus } from '@/lib/kerangka-tabel';
import { susunKapsul } from '@/lib/kapsul-orang';
import { Lencana } from '../_ui/Lencana';
import { KapsulLebih } from './KapsulLebih';
import { keadaanSesudahTes, statusLabel } from './aturan-baris';
import type { LamaranItem } from './tipe-lamaran';
import { lencanaKeadaan, sebutanUndangan } from './bantu-baris';

/**
 * Lencana & chip tab Interview (9j butir 2). Warna sejak keputusan pemilik
 * 5 November 2026 mengikuti mockup papan 1: Perlu keputusan BIRU (satu-satunya
 * biru di aplikasi — supaya HRD langsung tahu bolanya di tangannya), Tidak hadir
 * BATA, Terjadwal HIJAU DAUN (keterangan "Formulir diisi" bergaris supaya beda),
 * Belum dijadwalkan kuning. Status selalu bertulisan.
 */
export const LABEL_KEADAAN_INTERVIEW: Record<KeadaanInterview, { teks: string; nada: NadaLencana }> = {
  BELUM_DIJADWALKAN: { teks: 'Belum dijadwalkan', nada: 'amber' },
  TERJADWAL: { teks: 'Terjadwal', nada: 'daun' },
  SURAT_TERTAHAN: { teks: 'Surat tertahan · jatah habis', nada: 'amber' },
  PERLU_KEPUTUSAN: { teks: 'Perlu keputusan', nada: 'biru' },
  TIDAK_HADIR: { teks: 'Tidak hadir', nada: 'bata' },
};

/**
 * Tanda di kolom Status SELALU berhuruf awal besar (keputusan pemilik
 * 5 November 2026) — kalimatnya disusun di banyak tempat (label tahap, lencana
 * psikotes, "diam N hari", …), jadi dirapikan di sini, saat digambar.
 */
export function besar(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase('id-ID') + s.slice(1) : s;
}

export function PilStatus({ text, cls }: { text: string; cls: string }) {
  return <Pil text={besar(text)} cls={cls} />;
}

/** Satu lencana kolom Status sebelum dibagi baris. */
export type LencanaSel = { kunci: string; teks: string; kelas: string; titik?: boolean; judul?: string; href?: string };

/** Isi kolom Status satu baris, sudah dibagi dua baris (13 November 2026). */
export type SusunanSel = {
  /** Lencana TETAP baris 1 — lencana keadaan (+ formulir di Interview). */
  tetap1: LencanaSel[];
  /** Lencana TETAP baris 2 — keterangan Interview (undangan, penilai). */
  tetap2: LencanaSel[];
  /** Keterangan kecil baris 2, terpotong "…". */
  sub: { teks: string; judul?: string } | null;
  penanda: ReturnType<typeof susunPenanda>;
};

export const nadaKelas = (n: NadaLencana) => KELAS_LENCANA[n];

/**
 * Kolom Status: lencana keadaan per tab (aturannya tidak berubah), lalu penanda
 * kecil URUT PRIORITAS — Diam (yang perlu ditagih) → Penilaian berubah → data
 * berbeda → Cek nama — dibagi `susunPenanda()`.
 */
export function susunStatus(it: LamaranItem, beda: string[], kini: number, baruTerkirim = false, templateKurang: string | null = null): SusunanSel {
  const tetap1: LencanaSel[] = [];
  const tetap2: LencanaSel[] = [];
  let sub: SusunanSel['sub'] = null;
  const penanda: Penanda[] = [];

  if (it.tab === 'BELUM_SCREENING') {
    // Sebelum link tes ada, status lamaran memang jawabannya.
    const b = statusLabel[it.status];
    tetap1.push({ kunci: 'utama', teks: besar(b.text), kelas: b.cls });
  } else if (it.tab === 'INTERVIEW') {
    // Interview (9j, mockup papan 1): dua baris TEGAS — lencana keadaan (+
    // formulir) di baris 1, keterangan yang relevan untuk keadaan itu di baris 2.
    const k = it.keadaan as KeadaanInterview;
    const lbl = LABEL_KEADAAN_INTERVIEW[k] ?? null;
    const iv = it.interview;
    if (lbl) tetap1.push({ kunci: 'utama', teks: lbl.teks, kelas: nadaKelas(lbl.nada) });
    // Review HRD 1 Desember 2026 (#8, keputusan pemilik): "Formulir belum diisi"
    // dikira formulir data diri SINGKAT di link psikotes, yang sudah diisi. Yang
    // dimaksud formulir yang ikut undangan interview — sebutannya kini menyebut
    // itu, di barisnya sendiri (teks lengkapnya tidak muat di kolom 222 px; lengkap
    // di tooltip). Keterangan undangan turun jadi tulisan kecil di bawahnya;
    // "Undangan belum dikirim" tetap lencana amber supaya peringatannya terlihat.
    if (k === 'TERJADWAL' && it.screening) {
      const belum = it.screening.status === 'MENUNGGU';
      tetap2.push({
        kunci: 'formulir',
        teks: belum ? 'Formulir interview belum diisi' : 'Formulir interview diisi',
        kelas: nadaKelas(belum ? 'amber' : 'hijauGaris'),
        judul: belum ? 'Formulir data diri (interview) belum diisi kandidat' : 'Formulir data diri (interview) sudah diisi kandidat',
      });
    }
    if (k === 'SURAT_TERTAHAN') sub = { teks: 'Kirim dari Surat belum terkirim' };
    if (k === 'TIDAK_HADIR' && iv?.tidakHadirOleh) sub = { teks: `Ditandai ${iv.tidakHadirOleh}` };
    if (k === 'TERJADWAL') {
      const und = sebutanUndangan(iv?.saluran ?? null);
      if (und.nada === 'amber') tetap2.push({ kunci: 'undangan', teks: und.teks, kelas: nadaKelas(und.nada) });
      else sub = { teks: und.teks };
    }
    const p = it.penilaian;
    if (k === 'PERLU_KEPUTUSAN' && p) {
      // Penilai + "berubah" SATU keping — dua keping tidak muat bersama, dan
      // "Penilaian berubah" yang dulu hilang lebih dulu.
      tetap2.push({
        kunci: 'penilai',
        teks: `Penilai ${p.isi}/${p.total}${p.berubah > 0 ? ' · berubah' : ''}`,
        kelas: nadaKelas(p.berubah > 0 ? 'amber' : 'netral'),
        judul: `${p.isi} dari ${p.total} penilai mengisi${p.berubah > 0 ? ` · ${p.berubah} penilaian berubah — tandai sudah dilihat di Tinjau hasil` : ''}`,
      });
    } else if (p && p.berubah > 0) {
      penanda.push({
        kunci: 'berubah',
        teks: 'Penilaian berubah',
        kelas: nadaKelas('amber'),
        judul: `${p.berubah} penilaian berubah — tandai sudah dilihat di Tinjau hasil`,
      });
    }
    // Review lanjutan 2 Desember 2026 (#2): formulir juga di "Perlu keputusan" —
    // interview yang dicatat sudah terjadi tidak pernah Terjadwal. Bunyi PENDEK
    // (keputusan pemilik): di samping "Penilai x/y" bunyi lengkapnya tidak muat.
    if (k === 'PERLU_KEPUTUSAN' && it.screening) {
      const belum = it.screening.status === 'MENUNGGU';
      tetap2.push({
        kunci: 'formulir',
        teks: belum ? 'Formulir belum diisi' : 'Formulir diisi',
        kelas: nadaKelas(belum ? 'amber' : 'hijauGaris'),
        judul: belum ? 'Formulir data diri (interview) belum diisi kandidat' : 'Formulir data diri (interview) sudah diisi kandidat',
      });
    }
    // T101 (18 November 2026): siapa yang mengubah ditulis di baris, bukan cuma tooltip.
    if (p && p.berubah > 0 && !sub && p.olehBerubah.length > 0) {
      sub = { teks: `${p.olehBerubah.join(', ')} mengubah penilaian.` };
    }
  } else if (it.tab === 'LOLOS_CV' || it.tab === 'PSIKOTES' || it.tab === 'TES_TEKNIS') {
    // Keadaan tautannya, dengan kata — bukan warna saja. Titik progres tes ada
    // di kolom khusus "Progres tes" (tabel pakem 9j).
    // T024: baru dikirimi, data tabel belum segar.
    const k =
      baruTerkirim && it.keadaan === 'BELUM_DIKIRIM'
        ? { teks: 'Terkirim', nada: 'netral' as const, sub: null, judul: undefined, penanda: undefined }
        : lencanaKeadaan(it);
    tetap1.push({
      kunci: 'utama',
      teks: besar(k.teks),
      kelas: nadaKelas(k.nada),
      titik: it.keadaan === 'SIAP_DITINJAU',
      judul: k.judul ? besar(k.judul) : undefined,
    });
    if (k.sub) sub = { teks: besar(k.sub), judul: k.judul ? besar(k.judul) : undefined };
    // Lolos CV TANPA kolom "Prescreening" (27 Nov 2026, keputusan pemilik): yang unik dari
    // kolom itu — cara kirim + tanggal & jam dikirim — pindah ke baris kedua Status.
    if (!sub && it.tab === 'LOLOS_CV' && it.khusus.baris1 !== 'Belum dikirim') {
      const cara = it.khusus.baris1.startsWith('Template') ? 'Template WA' : 'Form';
      // #5 (review lanjutan 2 Des 2026): lewat WhatsApp aplikasi hanya tahu jam DIBUKA.
      const kata = cara === 'Template WA' || it.khusus.baris1 === 'Form · WA' ? 'dibuka' : 'dikirim';
      const kapan = it.khusus.baris2 === 'belum dikirim' ? 'belum dikirim' : it.khusus.baris2 ? `${kata} ${it.khusus.baris2}` : null;
      sub = { teks: [cara, kapan].filter(Boolean).join(' · '), judul: it.khusus.sorot ?? undefined };
    }
    for (const x of k.penanda ?? []) penanda.push({ kunci: x.kunci, teks: x.teks, kelas: nadaKelas(x.nada), judul: x.judul });
    if (templateKurang) {
      tetap2.push({
        kunci: 'template',
        teks: 'Template prescreening belum ada',
        kelas: nadaKelas('amber'),
        judul: 'Tulis template prescreening WhatsApp lowongan ini di Template pesan',
        href: templateKurang,
      });
    }
  } else if (it.tab === 'CADANGAN') {
    // Tab tertutup: "di tahap mana, kapan, kenapa" ada di kolom khusus.
    tetap1.push({ kunci: 'utama', teks: 'Cadangan', kelas: nadaKelas('cokelat') });
  } else if (it.tab === 'TIDAK_LOLOS') {
    tetap1.push({ kunci: 'utama', teks: 'Tidak lolos', kelas: nadaKelas('merah') });
  } else if (it.tab === 'MENGUNDURKAN_DIRI') {
    tetap1.push({ kunci: 'utama', teks: 'Mengundurkan diri', kelas: nadaKelas('netral') });
  }

  // Sesudah tes (Offering, Bergabung): apa yang ditunggu.
  const st = keadaanSesudahTes(it);
  if (st) tetap1.push({ kunci: 'sesudah', teks: besar(st.text), kelas: st.cls });

  // ---- penanda kecil, urut prioritas ----
  // Diam hanya di baris yang menunggu kandidat; hari ke-0 tidak ditandai.
  // Sejak 3 Desember 2026 dalam HARI KERJA (melewati akhir pekan & hari libur), batas
  // amber dari Pengaturan → Batas "diam" — sama satuannya dengan kartu di halaman Kandidat.
  if (it.diamHariKerja !== null && it.diamHariKerja >= 1) {
    const n = it.diamHariKerja;
    penanda.unshift({
      kunci: 'diam',
      teks: `Diam ${n} hari kerja`,
      kelas: n >= it.batasDiamHariKerja ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-tinta-redup',
      judul: `Belum ada tanggapan kandidat selama ${n} hari kerja`,
    });
  }
  // Data diri kandidat yang berbeda dari lamarannya — temuan, bukan kesalahan.
  if (beda.length > 0) {
    penanda.push({
      kunci: 'beda',
      teks: besar(`${beda.join(' & ')} berbeda`),
      kelas: 'bg-amber-100 text-amber-800',
      judul: `Data diri yang diisi kandidat: ${beda.join(' & ')} berbeda dari lamarannya`,
    });
  }
  // "Nomor sama dengan …" (T05, 23 November 2026): peringatan saja, tidak memblokir.
  // Lencana TETAP baris 2, bukan penanda: teksnya memuat nama orang lain dan
  // sebagai penanda selalu terlipat ke "+N" — yang justru membuatnya tak terbaca.
  // Lencana tetap boleh mengalah ("…"), teks utuh + keterangan di tooltip.
  if (it.nomorSama) {
    tetap2.push({ kunci: 'nomorsama', teks: it.nomorSama.teks, kelas: 'bg-amber-100 text-amber-800', judul: it.nomorSama.judul });
  }
  // "Cek nama" (26 Oktober 2026): peringatan saja, padam setelah Edit disimpan.
  if (perluCekNama({ nama: it.applicantName, email: it.applicantEmail, namaDicek: it.namaDicek })) {
    penanda.push({
      kunci: 'ceknama',
      teks: 'Cek nama',
      kelas: 'bg-amber-100 text-amber-800',
      judul: `Nama tampak seperti nama akun: ${alasanCekNama(it.applicantName, it.applicantEmail).join(', ')}. Betulkan lewat Detail kandidat → Edit.`,
    });
  }

  const lebarTetap = (d: LencanaSel[]) =>
    d.length === 0 ? 0 : d.reduce((w, x) => w + lebarLencana(x.teks) + (x.titik ? 11 : 0), 0) + JARAK * (d.length - 1);
  return {
    tetap1,
    tetap2,
    sub,
    penanda: susunPenanda({ baris1: lebarTetap(tetap1), baris2: lebarTetap(tetap2), sub: Boolean(sub), penanda, tambahLebar: tambahLebarStatus(it.tab) }),
  };
}

/**
 * Lencana tetap BOLEH mengalah ("…", kalimat utuh di tooltip) — "+N" dan
 * penanda yang sudah dihitung muat tidak pernah. Begitulah "+N" selalu
 * terlihat walau perkiraan lebarnya meleset sedikit.
 */
export function LencanaMengalah({ l }: { l: LencanaSel }) {
  return (
    <Lencana kelas={l.kelas} titik={l.titik} title={l.judul ?? l.teks} className="min-w-0 max-w-full">
      <span className="min-w-0 truncate">{l.teks}</span>
    </Lencana>
  );
}

export function SelStatus({ s }: { s: SusunanSel }) {
  const { baris1, baris2, lebih } = s.penanda;
  const adaBaris2 = s.tetap2.length > 0 || Boolean(s.sub) || baris2.length > 0 || lebih.length > 0;
  return (
    <div
      // Sel utuh saat disorot (tabel pakem 9j) — tetap ada.
      onMouseEnter={(e) => {
        e.currentTarget.title = e.currentTarget.innerText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
          .join(' · ');
      }}
      className="flex max-h-[50px] flex-col gap-1.5 overflow-hidden"
    >
      {(s.tetap1.length > 0 || baris1.length > 0) && (
        <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
          {s.tetap1.map((l) => (
            <LencanaMengalah key={l.kunci} l={l} />
          ))}
          {baris1.map((p) => (
            <Lencana key={p.kunci} kelas={p.kelas} title={p.judul} className="shrink-0">
              {p.teks}
            </Lencana>
          ))}
        </div>
      )}
      {adaBaris2 && (
        <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
          {s.tetap2.map((l) =>
            l.href ? (
              <Link key={l.kunci} href={l.href} className="flex min-w-0 max-w-full">
                <LencanaMengalah l={l} />
              </Link>
            ) : (
              <LencanaMengalah key={l.kunci} l={l} />
            ),
          )}
          {s.sub && (
            <span className="min-w-0 flex-1 truncate text-meta text-tinta-redup" title={s.sub.judul ?? s.sub.teks}>
              {s.sub.teks}
            </span>
          )}
          {baris2.map((p) => (
            <Lencana key={p.kunci} kelas={p.kelas} title={p.judul} className="shrink-0">
              {p.teks}
            </Lencana>
          ))}
          {lebih.length > 0 && (
            <Lencana nada="amber" className="shrink-0" title={lebih.map((p) => p.judul ?? p.teks).join('\n')}>
              +{lebih.length}
            </Lencana>
          )}
        </div>
      )}
    </div>
  );
}

/** "12 Nov" — tanggal pendek WIB. */
export function tanggalPendekWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
}

/** Satu baris ringkas lamaran lain — tooltip kapsul. */
export function sebutLamaranLain(l: LamaranLain): string {
  const tgl = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date(l.receivedAt));
  return `${tgl} · ${l.posisi ?? 'posisi —'} · ${l.ganda ? 'lamaran ganda' : tabLamaranLabel[l.tab].text}`;
}

/**
 * Kapsul orang yang sama (R-01, 27 November 2026) — hanya penanda untuk HRD:
 *  - kuning "Lamaran ganda": lamaran lain di posisi sama masih berjalan. Sejak
 *    28 November 2026 (keputusan pemilik) ada di KEDUA lamaran (`pasanganGanda()`), dan
 *    ditekan MELOMPAT ke lamaran pasangannya — dari yang lebih maju ke yang tertinggal,
 *    dan sebaliknya. Pasangannya lebih dari satu → Detail kandidat (Riwayat lamaran).
 *  - cokelat muda "Pernah melamar … lalu": lamaran sebelumnya di posisi apa pun →
 *    Detail kandidat.
 */
export function KapsulOrang({ it, buka, lompat }: { it: LamaranItem; buka: () => void; lompat: (id: string) => void }) {
  const { pasangan, lebihMaju } = it.ganda;
  const ganda = pasangan.length > 0;
  if (!ganda && !it.pernahMelamar && !it.daftarHitam) return null;
  const kelas = 'inline-flex max-w-full shrink-0 items-center whitespace-nowrap rounded-full px-1.5 py-px text-[11px] font-semibold transition';
  const daftar = pasangan.map((l) => `• ${sebutLamaranLain(l)}`).join('\n');
  const arah = lebihMaju
    ? `Lamaran ini yang lebih maju. Lamaran lain orang ini di posisi yang sama:\n${daftar}\nLamaran itu yang ditandai ganda (menu ⋯ di barisnya).`
    : `Lamaran lain orang ini di posisi yang sama lebih maju${pasangan.length > 1 ? ' (setara)' : ''}:\n${daftar}\nTandai lamaran INI lewat menu ⋯ → Tandai sebagai ganda.`;
  const semua: { kunci: string; sebut: string; isi: React.ReactNode }[] = [];
  // Daftar hitam (putaran 4) — merah, paling depan. Hanya peringatan: tidak ditolak
  // otomatis, kandidat tidak diberi tahu. Daftarnya sendiri hanya untuk admin.
  if (it.daftarHitam) {
    semua.push({
      kunci: 'blacklist',
      sebut: 'BLACKLIST',
      isi: (
        <span
          className={`${kelas} bg-rose-100 text-rose-800`}
          title={`${it.daftarHitam}. Hanya peringatan — tidak ditolak otomatis, dan kandidat tidak diberi tahu.${it.dicekPada ? '' : ' Tandai "Sudah dicek" sesudah diperiksa.'}`}
        >
          {/* Hanya kata ini (7 Desember 2026); cocok lewat apa ada di tooltip & Detail kandidat. */}
          <strong className="font-bold" data-blacklist-kapital>
            BLACKLIST
          </strong>
        </span>
      ),
    });
  }
  if (ganda) {
    semua.push({
      kunci: 'ganda',
      sebut: 'Lamaran ganda',
      isi: (
        <button
          type="button"
          onClick={() => (pasangan.length === 1 ? lompat(pasangan[0].id) : buka())}
          className={`${kelas} bg-amber-100 text-amber-800 hover:bg-amber-200`}
          title={`${arah}${it.pernahMelamar ? `\n${it.pernahMelamar.bunyi}.` : ''}\nKlik untuk ${pasangan.length === 1 ? 'membuka lamaran itu' : 'melihat daftarnya di Detail kandidat'}.`}
        >
          Lamaran ganda
        </button>
      ),
    });
  }
  if (it.pernahMelamar) {
    semua.push({
      kunci: 'pernah',
      sebut: it.pernahMelamar.bunyi,
      isi: (
        <button
          type="button"
          onClick={buka}
          className={`${kelas} bg-soil-100 text-soil-600 hover:bg-soil-100/70`}
          title={`${it.pernahMelamar.bunyi}. Riwayatnya di Detail kandidat.`}
        >
          {it.pernahMelamar.bunyi}
        </button>
      ),
    });
  }
  // Paling banyak dua, sisanya "+N" (7 Desember 2026, keputusan pemilik) — `susunKapsul()`.
  const { tampil, lebih } = susunKapsul(semua);
  return (
    // Barisnya sendiri dan boleh turun (7 Desember 2026, keputusan pemilik): kapsul tidak
    // pernah terpotong di kolom Pelamar 214px. Rapat (dan memakai sedikit jarak kanan sel)
    // supaya "BLACKLIST · Lamaran ganda · +1" muat SATU baris.
    <div className="-mr-2 mt-0.5 flex flex-wrap items-center gap-[3px]" data-kapsul-orang>
      {tampil.map((k) => (
        <Fragment key={k.kunci}>{k.isi}</Fragment>
      ))}
      {lebih.length > 0 && (
        <KapsulLebih jumlah={lebih.length} sebut={lebih.map((k) => k.sebut).join(', ')} kelas={kelas}>
          {lebih.map((k) => (
            <Fragment key={k.kunci}>{k.isi}</Fragment>
          ))}
        </KapsulLebih>
      )}
    </div>
  );
}
