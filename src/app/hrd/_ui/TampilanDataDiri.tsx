'use client';

import { useMemo, useRef, useState } from 'react';
import {
  adalahJudul,
  kelompokBerulang,
  langkahForm,
  tulisNilaiJawaban,
  type BentukJawaban,
  type NilaiJawaban,
} from '@/lib/screening';
import { tampilBaris, tampilDatar } from '@/lib/syarat-tampil';
import { waktuWib, type BarisJawaban } from '@/lib/screening-tampil';
import { isiBarisRingkas, isiRangkai, type BarisRingkas } from '@/lib/tata-isian';
import { pembacaBaris, pembacaRingkas } from '@/lib/ringkas-jawaban';
import { bacaNomor } from '@/lib/whatsapp';
import { KoreksiNama, KoreksiNomor } from './IsiJawabanScreening';
import { HURUF, TOMBOL_BARIS } from './SkalaHuruf';

/**
 * Formulir data diri sebagaimana dibaca HRD (mockup M-01, 26 Nov 2026; skala huruf
 * S-06/S-07, 27 Nov 2026 — tiap bagian kartu putih di atas latar abu, judul 18px bernomor,
 * sub-judul 14px hitam, pekerjaan sebagai blok abu muda, "Tidak" Latar belakang digabung):
 * SEMUA bagian terbuka (tidak dilipat), satu kolom bacaan, label rapat; bilah
 * alat menempel di atas berisi "✓ Jawaban utuh", Cari, Cetak / PDF, dan deret
 * chip bagian (klik = lompat). Latar belakang ditampilkan lengkap ("Ya" amber),
 * isian opsional yang kosong ditulis "tidak diisi".
 *
 * Susunannya DATA (`tata.hrdBaris`, `hrdJudulBaris`, `labelHrd`, `hrdTanpaSub`),
 * dirujuk lewat KODE TETAP isian — bukan bunyi label. Bagian tanpa `hrdBaris`
 * menampilkan seluruh isiannya satu per satu (formulir lain tetap terbaca).
 *
 * Yang tampil hanya isian yang memang ditanyakan ke kandidat itu ("tampil hanya
 * jika…", aturan yang SAMA dengan halaman kandidat). Dipakai juga halaman user
 * /u sejak 27 Nov 2026 (keputusan pemilik) — di sana TANPA `pakaiNomor`/
 * `pakaiNama`, dan barisnya disusun tanpa kolom sisi HRD.
 */

type P = BarisJawaban['pertanyaan'][number];
/** Satu baris bacaan. `tidak` = jawaban "Tidak" di bagian bertanda Ya (Latar belakang) yang
 *  boleh digabung jadi "N pertanyaan lain: Tidak" (S-07). */
type Baris = {
  jenis: 'baris';
  label: string;
  nilai: string;
  sensitif: boolean;
  ya: boolean;
  redup: boolean;
  tidak?: boolean;
  /** Centang pernyataan (PERSETUJUAN): kalimat utuhnya, ditampilkan selebar kartu — bukan
   *  dijepit di kolom label 220px (27 Nov 2026, permintaan pemilik). */
  pernyataan?: string;
};
type Entri =
  | Baris
  | { jenis: 'sub'; label: string }
  /** Satu baris kelompok berulang ber-`hrdJudulBaris` (mis. satu pekerjaan): blok abu muda (S-07). */
  | { jenis: 'kartu'; judul: string; ket: string | null; baris: Baris[] };

/** Nomor KTP (16 angka berkelompok 4) ditulis huruf mono (S-06). */
const POLA_KTP = /^\d{4} \d{4} \d{4} \d{4}$/;

const KOSONG_OPSIONAL = 'tidak diisi';
const sensitif = (p: { tata?: { sensitif?: boolean } | null }) => p.tata?.sensitif === true;
const labelHrd = (p: P) => p.tata?.labelHrd ?? p.label;

function bacaNilai(jawaban: unknown[], id: string): NilaiJawaban {
  for (const j of jawaban) {
    if (!j || typeof j !== 'object') continue;
    const e = j as { questionId?: unknown; nilai?: unknown };
    if (e.questionId !== id) continue;
    if (typeof e.nilai === 'string') return e.nilai;
    if (Array.isArray(e.nilai)) return e.nilai.filter((x): x is string => typeof x === 'string');
    return null;
  }
  return null;
}
function bacaBaris(jawaban: unknown[], judulId: string): Map<string, NilaiJawaban>[] {
  for (const j of jawaban) {
    if (!j || typeof j !== 'object') continue;
    const e = j as { questionId?: unknown; baris?: unknown };
    if (e.questionId !== judulId || !Array.isArray(e.baris)) continue;
    return e.baris.map((b) => {
      const m = new Map<string, NilaiJawaban>();
      if (Array.isArray(b)) {
        for (const x of b) {
          if (!x || typeof x !== 'object') continue;
          const s = x as { questionId?: unknown; nilai?: unknown };
          if (typeof s.questionId !== 'string') continue;
          m.set(
            s.questionId,
            typeof s.nilai === 'string' ? s.nilai : Array.isArray(s.nilai) ? s.nilai.filter((y): y is string => typeof y === 'string') : null,
          );
        }
      }
      return m;
    });
  }
  return [];
}
const kosong = (n: NilaiJawaban | undefined) =>
  n === null || n === undefined || (Array.isArray(n) ? n.length === 0 : n.trim() === '');
const tulis = (p: P, n: NilaiJawaban | undefined) => tulisNilaiJawaban(p.bentuk as BentukJawaban, n);

export default function TampilanDataDiri({
  baris: b,
  pakaiNomor,
  pakaiNama,
}: {
  baris: BarisJawaban;
  pakaiNomor?: (nomor: string) => void;
  pakaiNama?: (nama: string) => void;
}) {
  const semua = useMemo(() => b.pertanyaan.filter((p) => p.peran === 'FORM'), [b.pertanyaan]);
  const kelompok = useMemo(() => kelompokBerulang(semua), [semua]);
  const anggota = useMemo(() => new Set([...kelompok.values()].flatMap((k) => k.anggota)), [kelompok]);
  const perId = useMemo(() => new Map(semua.map((p) => [p.id, p])), [semua]);
  const perKode = useMemo(() => new Map(semua.filter((p) => p.tata?.kode).map((p) => [p.tata!.kode!, p])), [semua]);
  const datarNilai = useMemo(() => new Map(semua.map((p) => [p.id, bacaNilai(b.jawaban, p.id)])), [semua, b.jawaban]);
  const tampil = useMemo(() => tampilDatar(semua, datarNilai), [semua, datarNilai]);

  /** Pembaca token bersama (kode tetap) — sama dengan Periksa ulang kandidat. */
  const ambilUmum = useMemo(() => {
    const n = b.diisi.telepon ? bacaNomor(b.diisi.telepon) : null;
    return pembacaRingkas({
      pertanyaan: semua,
      nilai: (id) => (tampil.has(id) ? datarNilai.get(id) : undefined),
      baris: (id) => (tampil.has(id) ? bacaBaris(b.jawaban, id) : []),
      baku: {
        nama: b.diisi.nama,
        email: b.diisi.email,
        telepon: n?.ok ? n.tampil : b.diisi.telepon,
        posisi: [b.diisi.jabatan, b.diisi.posisi].filter(Boolean).join(' ') || null,
      },
      pada: b.dijawabPada ? new Date(b.dijawabPada) : undefined,
    });
  }, [semua, tampil, datarNilai, b.jawaban, b.diisi, b.dijawabPada]);

  /** Langkah — pemotong yang sama dengan halaman kandidat; langkah pertama kosong digabung. */
  const langkah = useMemo(() => {
    const l = langkahForm(semua).map((x) => {
      const isi = semua.slice(x.dari, x.sampai);
      const judulP = isi[0] && adalahJudul(isi[0].bentuk) && !isi[0].subBagian ? isi[0] : null;
      return { judul: x.judul, judulP, isi };
    });
    if (l.length > 1 && l[0].isi.length === 0) l.shift();
    return l.map((x, i) => ({ ...x, judul: x.judul ?? (i === 0 ? 'Identitas' : 'Bagian') }));
  }, [semua]);

  const isiLangkah = useMemo(
    () =>
      langkah.map((l) => {
        const daftar: Entri[] = [];
        const tj = l.judulP?.tata;
        const latar = Boolean(tj?.tandaiYa);
        const datar = l.isi.filter((p) => tampil.has(p.id) && !adalahJudul(p.bentuk) && !anggota.has(p.id));
        const yt = datar.filter((p) => p.bentuk === 'YA_TIDAK' && p.tata?.tampil !== 'centang');
        const jumlahYa = latar ? yt.filter((p) => datarNilai.get(p.id) === 'YA').length : 0;
        const ambil = (tok: string) => {
          if (tok === 'ya') return String(yt.filter((p) => datarNilai.get(p.id) === 'YA').length);
          if (tok === 'yt') return String(yt.length);
          if (tok === 'terjawab') return String(datar.filter((p) => !kosong(datarNilai.get(p.id))).length);
          if (tok === 'total') return String(datar.length);
          return ambilUmum(tok);
        };
        const sudahDitempatkan = new Set<string>();

        /** Kartu satu kelompok berulang: tiap baris jadi satu baris bacaan, atau sub-judul + baris (hrdBaris kelompok). */
        const tempatkanKelompok = (judul: P, kosongTeks?: string, labelKosong?: string) => {
          const k = kelompok.get(judul.id);
          if (!k) return;
          sudahDitempatkan.add(judul.id);
          // Tersembunyi syarat (mis. "Saya belum pernah bekerja") = nol baris: teks kosongnya tetap ditulis.
          const rows = tampil.has(judul.id) ? bacaBaris(b.jawaban, judul.id) : [];
          if (rows.length === 0) {
            if (kosongTeks) daftar.push({ jenis: 'baris', label: labelKosong ?? judul.label, nilai: kosongTeks, sensitif: false, ya: false, redup: true });
            return;
          }
          const ang = k.anggota.map((id) => perId.get(id)).filter((x): x is P => Boolean(x));
          const t = judul.tata;
          const kata = t?.namaBaris ?? judul.label.trim().split(/\s+/)[0] ?? 'Baris';
          rows.forEach((r, i) => {
            const vis = tampilBaris(ang, r, tampil);
            const ambilB = pembacaBaris(ang, r, vis, ambil);
            const nama = `${kata} ${i + 1}`;
            if (t?.hrdBaris || t?.hrdJudulBaris) {
              // Judul kartu = bagian pertama hrdJudulBaris (mis. nama perusahaan), keterangan =
              // sisanya (mis. masa kerja). Tanpa judul → "Pekerjaan 1".
              const judulK = t.hrdJudulBaris ? isiRangkai(t.hrdJudulBaris, ambilB) : null;
              const pisah = judulK ? judulK.split(' · ') : [];
              const isiKartu: Baris[] = [];
              for (const rr of t.hrdBaris ?? []) {
                const nilai = isiBarisRingkas(rr, ambilB);
                if (nilai === null) continue;
                isiKartu.push({ jenis: 'baris', label: rr.label, nilai, sensitif: rr.sensitif === true, ya: false, redup: nilai === rr.kosong });
              }
              daftar.push({ jenis: 'kartu', judul: pisah[0] || nama, ket: pisah.slice(1).join(' · ') || null, baris: isiKartu });
            } else {
              const bagian = ang
                .filter((q) => vis.has(q.id) && !kosong(r.get(q.id)))
                .map((q) => (q.bentuk === 'YA_TIDAK' ? `${labelHrd(q).replace(/\?$/, '')}: ${tulis(q, r.get(q.id))}` : tulis(q, r.get(q.id))));
              daftar.push({
                jenis: 'baris',
                label: nama,
                nilai: bagian.join(' · ') || '—',
                sensitif: ang.some((q) => sensitif(q) && vis.has(q.id) && !kosong(r.get(q.id))),
                ya: false,
                redup: false,
              });
            }
          });
        };

        // ---- isian datar ----
        if (tj?.hrdBaris) {
          for (const r of tj.hrdBaris as BarisRingkas[]) {
            if (r.sub) {
              daftar.push({ jenis: 'sub', label: r.label });
              continue;
            }
            if (r.kelompok) {
              const j = perKode.get(r.kelompok);
              if (j) tempatkanKelompok(j, r.kosong, r.label);
              continue;
            }
            const nilai = isiBarisRingkas(r, ambil);
            if (nilai === null) continue;
            daftar.push({ jenis: 'baris', label: r.label, nilai, sensitif: r.sensitif === true, ya: false, redup: nilai === r.kosong });
          }
        } else {
          const digabung = new Set<string>();
          for (const p of l.isi) {
            if (anggota.has(p.id) || !tampil.has(p.id) || digabung.has(p.id)) continue;
            if (adalahJudul(p.bentuk)) {
              if (p.subBagian && !kelompok.has(p.id) && p.tata?.gayaJudul !== 'kosong' && !tj?.hrdTanpaSub) daftar.push({ jenis: 'sub', label: p.label });
              continue;
            }
            const n = datarNilai.get(p.id) ?? null;
            if (kosong(n)) {
              daftar.push({ jenis: 'baris', label: labelHrd(p), nilai: p.wajib ? '— kosong' : KOSONG_OPSIONAL, sensitif: sensitif(p), ya: false, redup: true });
              continue;
            }
            let nilai = tulis(p, n);
            let ya = false;
            if (p.bentuk === 'YA_TIDAK') {
              const ikut = l.isi.filter((q) => q.syarat?.pemicuId === p.id && tampil.has(q.id) && !anggota.has(q.id) && !adalahJudul(q.bentuk));
              for (const q of ikut) digabung.add(q.id);
              const tambahan = ikut.flatMap((q) => {
                const v = datarNilai.get(q.id);
                return kosong(v) ? [] : [tulis(q, v)];
              });
              if (tambahan.length) nilai = `${nilai} — ${tambahan.join(' · ')}`;
              ya = latar && n === 'YA';
            }
            const pernyataan = p.bentuk === 'PERSETUJUAN' ? p.label : undefined;
            if (p.bentuk === 'PERSETUJUAN' && b.dijawabPada) nilai = `✓ Disetujui ${waktuWib(b.dijawabPada)}`;
            // "Tidak" tanpa rincian & tidak sensitif boleh digabung (S-07); yang sensitif tetap sendiri.
            const tidak = latar && p.bentuk === 'YA_TIDAK' && n === 'TIDAK' && nilai === tulis(p, n) && !sensitif(p);
            daftar.push({ jenis: 'baris', label: labelHrd(p), nilai, sensitif: sensitif(p), ya, redup: false, tidak, pernyataan });
          }
        }

        // ---- kelompok berulang yang belum ditempatkan hrdBaris ----
        for (const p of l.isi) if (kelompok.has(p.id) && !sudahDitempatkan.has(p.id)) tempatkanKelompok(p);

        // Ringkasan kecil di kanan kepala bagian (S-06): bunyi dari DATA (`hrdRingkas`), atau "N isian".
        const ringkas = tj?.hrdRingkas ? isiRangkai(tj.hrdRingkas, ambil) : datar.length > 0 ? `${datar.length} isian` : null;
        return { daftar, jumlahYa, latar, ringkas };
      }),
    [langkah, anggota, tampil, kelompok, perId, perKode, b.jawaban, b.dijawabPada, datarNilai, ambilUmum],
  );

  const [cari, setCari] = useState('');
  const [aktif, setAktif] = useState(0);
  const q = cari.trim().toLowerCase();
  const akar = useRef<HTMLDivElement>(null);

  /**
   * Isi satu bagian siap tampil (layar DAN cetak memakai yang sama):
   * - saat mencari: hanya baris yang cocok (kartu tetap kalau ada barisnya yang cocok);
   * - bagian bertanda Ya: jawaban "Tidak" yang boleh digabung dikumpulkan jadi satu
   *   baris "N pertanyaan lain: Tidak" di ekor (S-07). Satu saja → tetap barisnya sendiri.
   */
  function susun(i: number): Entri[] {
    const { daftar, latar } = isiLangkah[i];
    const cocok = (x: Baris) => (x.label + ' ' + x.nilai).toLowerCase().includes(q);
    if (q) {
      return daftar.flatMap((x): Entri[] => {
        if (x.jenis === 'baris') return cocok(x) ? [x] : [];
        if (x.jenis === 'kartu') {
          const br = x.baris.filter(cocok);
          return br.length || (x.judul + ' ' + (x.ket ?? '')).toLowerCase().includes(q) ? [{ ...x, baris: br }] : [];
        }
        return [];
      });
    }
    if (!latar) return daftar;
    const tidak = daftar.filter((x): x is Baris => x.jenis === 'baris' && x.tidak === true);
    if (tidak.length < 2) return daftar;
    return [
      ...daftar.filter((x) => !(x.jenis === 'baris' && x.tidak === true)),
      { jenis: 'baris', label: `${tidak.length} pertanyaan lain`, nilai: 'Tidak', sensitif: false, ya: false, redup: false },
    ];
  }

  function lompat(i: number) {
    setAktif(i);
    akar.current?.querySelector(`#dd-${b.id}-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cetak() {
    const w = window.open('', '_blank');
    if (!w) return;
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const baris = (x: Baris) =>
      x.pernyataan
        ? `<tr><td colspan="2">${x.label !== x.pernyataan ? `<div class="pl">${esc(x.label)}</div>` : ''}<div class="pv">${esc(x.nilai)}</div><div class="pk">${esc(x.pernyataan)}</div></td></tr>`
        : `<tr><td class="l">${esc(x.label)}${x.sensitif ? ' <span class="s">sensitif</span>' : ''}</td><td class="${x.ya ? 'y' : x.redup ? 'r' : ''}${POLA_KTP.test(x.nilai) ? ' m' : ''}">${
        x.ya ? `<b>Ya</b>${esc(x.nilai.slice(2))}` : esc(x.nilai)
      }</td></tr>`;
    const isi = langkah
      .map((l, i) => {
        const r = isiLangkah[i];
        const kanan = r.jumlahYa > 0 ? `<span class="ya">${r.jumlahYa} dijawab Ya</span>` : r.ringkas ? esc(r.ringkas) : '';
        const badan = susun(i)
          .map((x) =>
            x.jenis === 'baris'
              ? `<table>${baris(x)}</table>`
              : x.jenis === 'sub'
                ? `<h4>${esc(x.label)}</h4>`
                : `<div class="kartu"><div class="kj">${esc(x.judul)}${x.ket ? ` <span>${esc(x.ket)}</span>` : ''}</div><table>${x.baris.map(baris).join('')}</table></div>`,
          )
          .join('');
        return `<section><div class="kb"><span class="no">${i + 1}</span><h2>${esc(l.judul)}</h2><span class="rk">${kanan}</span></div>${badan}</section>`;
      })
      .join('');
    w.document.write(
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Formulir data diri — ${esc(b.diisi.nama ?? '')}</title><style>body{font-family:system-ui,sans-serif;font-size:12.5px;color:#18181b;margin:24px;background:#fff}h1{font-size:20px;margin:0}p.k{color:#71717a;margin:2px 0 16px}section{border:1px solid #e4e4e7;border-radius:12px;padding:4px 16px 10px;margin:0 0 12px;break-inside:avoid-page}.kb{display:flex;align-items:center;gap:8px;margin:12px 0 6px}.no{width:22px;height:22px;border-radius:999px;background:#00843b;color:#fff;font-size:11px;font-weight:700;display:inline-grid;place-items:center}h2{font-size:15px;margin:0}.rk{margin-left:auto;color:#71717a;font-size:11.5px}.ya{background:#fef3c7;color:#92400e;border-radius:999px;padding:1px 8px;font-weight:700}h4{font-size:13px;margin:10px 0 2px}table{border-collapse:collapse;width:100%}td{border-top:1px solid #f4f4f5;padding:5px 0;vertical-align:top}td.l{color:#71717a;width:220px;padding-right:12px}td.y b{color:#92400e}td.r{color:#a1a1aa}td.m{font-family:ui-monospace,monospace}.s{font-size:10px;background:#f1ebe6;color:#6b4e3d;border-radius:4px;padding:0 4px}.kartu{background:#fafafa;border-radius:8px;padding:6px 12px 4px;margin-top:6px}.kj{font-size:13.5px;font-weight:600}.kj span{font-size:11.5px;font-weight:400;color:#71717a;margin-left:6px}.pl{color:#71717a}.pv{font-weight:600;color:#00652d}.pk{background:#fafafa;border-radius:6px;padding:6px 10px;margin-top:4px;color:#52525b;line-height:1.5}</style></head><body><h1>Formulir data diri — ${esc(b.diisi.nama ?? '')}</h1><p class="k">Rahasia · dikirim ${esc(waktuWib(b.dijawabPada))}${b.keutuhan === 'UTUH' ? ' · ✓ jawaban utuh sejak dikirim' : b.keutuhan === 'BERUBAH' ? ' · ⚠ SIDIK JAWABAN TIDAK COCOK' : ''}</p>${isi}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  }

  return (
    <div ref={akar}>
      <KoreksiNomor baris={b} pakaiNomor={pakaiNomor} />
      <KoreksiNama baris={b} pakaiNama={pakaiNama} />
      {b.keutuhan === 'BERUBAH' && (
        <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-isi font-semibold text-rose-800" role="alert">
          ⚠ Sidik jawaban TIDAK COCOK — isi jawaban di database berubah sesudah dikirim kandidat. Jangan dipakai sebelum diperiksa admin.
        </p>
      )}

      {/* Bilah alat menempel (S-06): putih selebar jendela di atas latar abu isi — status ·
          cari · cetak, lalu chip bagian. -mx-7 menutup jarak samping wadah gulir (atasnya pt-0). */}
      <div className="sticky top-0 z-10 -mx-7 flex flex-col gap-2.5 border-b border-zinc-100 bg-white px-7 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="m-0 text-[13px]">
            {b.keutuhan === 'UTUH' ? (
              <span className="font-semibold text-brand-800">✓ Jawaban utuh</span>
            ) : (
              <span className="font-semibold text-zinc-900">Formulir data diri</span>
            )}
            <span className="text-zinc-500"> · dikirim {waktuWib(b.dijawabPada)}</span>
          </p>
          <div className="ml-auto flex w-full gap-2 sm:w-auto">
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari di jawaban"
              aria-label="Cari di jawaban"
              className="w-full rounded-[9px] border border-zinc-200 px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-brand-600 sm:w-60"
            />
            <button type="button" onClick={cetak} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
              Cetak / PDF
            </button>
          </div>
        </div>
        <nav className="flex flex-wrap gap-1.5" aria-label="Bagian formulir">
          {langkah.map((l, i) => (
            <button
              key={i}
              type="button"
              onClick={() => lompat(i)}
              className={`rounded-full border px-[11px] py-1 text-[12.5px] ${aktif === i ? 'border-brand-200 bg-brand-25 font-semibold text-brand-800' : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'}`}
            >
              {l.judul}
              {isiLangkah[i].jumlahYa > 0 && (
                <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-800">{isiLangkah[i].jumlahYa} Ya</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Isi (S-06): tiap bagian = kartu putih bersudut 14px di atas latar abu (#fafafa,
          dipasang wadah gulir di TinjauHasilTes). */}
      <div className="mx-auto flex max-w-[920px] flex-col gap-4 pb-6 pt-2">
        {langkah.map((l, i) => {
          const daftar = susun(i);
          if (q && daftar.length === 0) return null;
          const r = isiLangkah[i];
          return (
            <section key={i} id={`dd-${b.id}-${i}`} className="scroll-mt-32 rounded-[14px] border border-zinc-100 bg-white px-[22px] pb-3.5 pt-1.5">
              <div className="mb-2.5 mt-[22px] flex items-center gap-2.5">
                <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-brand-600 text-[13px] font-bold text-white">{i + 1}</span>
                <h3 className="m-0 font-judul text-[18px] font-bold text-zinc-900">{l.judul}</h3>
                {r.jumlahYa > 0 ? (
                  <span className="ml-auto rounded-full bg-amber-100 px-[9px] py-0.5 text-[12px] font-bold text-amber-800">{r.jumlahYa} dijawab Ya</span>
                ) : (
                  r.ringkas && <span className="ml-auto text-right text-[12.5px] text-zinc-500">{r.ringkas}</span>
                )}
              </div>
              {daftar.length === 0 && <p className="m-0 border-t border-zinc-100 py-2.5 text-[13px] text-zinc-500">Tidak ada isian di bagian ini.</p>}
              {daftar.map((x, j) =>
                x.jenis === 'sub' ? (
                  <p key={j} className="m-0 mb-0.5 mt-3.5 text-[14px] font-semibold text-zinc-900">
                    {x.label}
                  </p>
                ) : x.jenis === 'kartu' ? (
                  <div key={j} className="mt-2.5 rounded-[10px] bg-zinc-50 px-4 pb-1.5 pt-2.5">
                    <div className="flex flex-wrap items-baseline gap-x-2.5">
                      <p className="m-0 text-[15px] font-semibold text-zinc-900">{x.judul}</p>
                      {x.ket && <p className={HURUF.keterangan}>{x.ket}</p>}
                    </div>
                    {x.baris.map((y, k) => (
                      <BarisBaca key={k} x={y} />
                    ))}
                  </div>
                ) : (
                  <BarisBaca key={j} x={x} />
                ),
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Satu baris: label 13px abu (kolom 220px) / isi 14px 500, garis tipis di atasnya (S-06). */
function BarisBaca({ x }: { x: Baris }) {
  if (x.pernyataan) {
    // Pernyataan: status persetujuan di atas, kalimatnya utuh selebar kartu di bawah.
    // Label pendek (labelHrd) hanya ditulis kalau berbeda dari kalimatnya.
    const labelPendek = x.label !== x.pernyataan ? x.label : null;
    return (
      <div className="border-t border-zinc-100 py-3">
        {labelPendek && <p className="m-0 mb-1 text-[13px] text-zinc-500">{labelPendek}</p>}
        <p className={`m-0 text-[14px] font-semibold ${x.redup ? 'text-zinc-400' : 'text-brand-800'}`}>{x.nilai}</p>
        <p className="m-0 mt-2 rounded-lg bg-zinc-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-zinc-600">{x.pernyataan}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-x-4 gap-y-0.5 border-t border-zinc-100 py-[9px] sm:grid-cols-[220px_minmax(0,1fr)]">
      <div className="text-[13px] text-zinc-500">
        {x.label}
        {x.sensitif && <span className="ml-1 rounded-[5px] bg-soil-100 px-1.5 py-px text-[11px] text-soil-600">sensitif</span>}
      </div>
      <div className={`min-w-0 break-words text-[14px] ${x.redup ? 'font-normal text-zinc-400' : 'font-medium text-zinc-900'}`}>
        {x.ya ? (
          <>
            <span className="font-bold text-amber-800">Ya</span>
            <span className="text-zinc-700">{x.nilai.slice(2)}</span>
          </>
        ) : POLA_KTP.test(x.nilai) ? (
          <span className="font-mono">{x.nilai}</span>
        ) : (
          x.nilai
        )}
      </div>
    </div>
  );
}
