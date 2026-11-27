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
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';

/**
 * Formulir data diri sebagaimana dibaca HRD (mockup M-01, 26 November 2026):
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
type Entri =
  | { jenis: 'baris'; label: string; nilai: string; sensitif: boolean; ya: boolean; redup: boolean }
  | { jenis: 'sub'; label: string };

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
              const judulK = t.hrdJudulBaris ? isiRangkai(t.hrdJudulBaris, ambilB) : null;
              daftar.push({ jenis: 'sub', label: judulK ? `${nama} — ${judulK}` : nama });
              for (const rr of t.hrdBaris ?? []) {
                const nilai = isiBarisRingkas(rr, ambilB);
                if (nilai === null) continue;
                daftar.push({ jenis: 'baris', label: rr.label, nilai, sensitif: rr.sensitif === true, ya: false, redup: nilai === rr.kosong });
              }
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
            if (p.bentuk === 'PERSETUJUAN' && b.dijawabPada) nilai = `✓ Disetujui ${waktuWib(b.dijawabPada)}`;
            daftar.push({ jenis: 'baris', label: labelHrd(p), nilai, sensitif: sensitif(p), ya, redup: false });
          }
        }

        // ---- kelompok berulang yang belum ditempatkan hrdBaris ----
        for (const p of l.isi) if (kelompok.has(p.id) && !sudahDitempatkan.has(p.id)) tempatkanKelompok(p);

        return { daftar, jumlahYa };
      }),
    [langkah, anggota, tampil, kelompok, perId, perKode, b.jawaban, b.dijawabPada, datarNilai, ambilUmum],
  );

  const [cari, setCari] = useState('');
  const [aktif, setAktif] = useState(0);
  const q = cari.trim().toLowerCase();
  const akar = useRef<HTMLDivElement>(null);

  function lompat(i: number) {
    setAktif(i);
    akar.current?.querySelector(`#dd-${b.id}-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cetak() {
    const w = window.open('', '_blank');
    if (!w) return;
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const isi = langkah
      .map(
        (l, i) =>
          `<h2>${i + 1}. ${esc(l.judul)}</h2><table>${isiLangkah[i].daftar
            .map((x) =>
              x.jenis === 'baris'
                ? `<tr><td class="l">${esc(x.label)}${x.sensitif ? ' <span class="s">sensitif</span>' : ''}</td><td class="${x.ya ? 'y' : x.redup ? 'r' : ''}">${esc(x.nilai)}</td></tr>`
                : `<tr><th colspan="2" class="sub">${esc(x.label)}</th></tr>`,
            )
            .join('')}</table>`,
      )
      .join('');
    w.document.write(
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Formulir data diri — ${esc(b.diisi.nama ?? '')}</title><style>body{font-family:system-ui,sans-serif;font-size:12px;color:#1a1a1a;margin:24px}h1{font-size:18px;margin:0}p.k{color:#6b7280;margin:2px 0 14px}h2{font-size:13px;margin:16px 0 6px;color:#00652d}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e4e4e7;padding:4px 6px;text-align:left;vertical-align:top}td.l{color:#6b7280;width:220px}td.y{color:#92400e;font-weight:600}td.r{color:#a1a1aa}.s{font-size:10px;background:#efe7e2;color:#6b4e3d;border-radius:4px;padding:0 4px}th.sub{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6b4e3d;padding-top:8px}</style></head><body><h1>Formulir data diri — ${esc(b.diisi.nama ?? '')}</h1><p class="k">Rahasia · dikirim ${esc(waktuWib(b.dijawabPada))}${b.keutuhan === 'UTUH' ? ' · ✓ jawaban utuh sejak dikirim' : b.keutuhan === 'BERUBAH' ? ' · ⚠ SIDIK JAWABAN TIDAK COCOK' : ''}</p>${isi}</body></html>`,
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

      {/* Bilah alat menempel (mockup M-01): status · cari · cetak, lalu chip bagian. */}
      <div className="sticky top-0 z-10 -mx-1 border-b border-zinc-100 bg-white px-1 pb-2.5 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-isi">
            {b.keutuhan === 'UTUH' ? (
              <span className="font-semibold text-brand-700">✓ Jawaban utuh</span>
            ) : (
              <span className="font-semibold text-tinta">Formulir data diri</span>
            )}
            <span className="text-tinta-redup"> · dikirim {waktuWib(b.dijawabPada)}</span>
          </p>
          <div className="ml-auto flex w-full gap-2 sm:w-auto">
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari di jawaban…" className={`${KELAS_ISIAN} w-full sm:w-56`} />
            <button type="button" onClick={cetak} className={kelasTombol('sekunder', 'kecil')}>
              Cetak / PDF
            </button>
          </div>
        </div>
        <nav className="mt-2 flex flex-wrap gap-1.5" aria-label="Bagian formulir">
          {langkah.map((l, i) => (
            <button
              key={i}
              type="button"
              onClick={() => lompat(i)}
              className={`rounded-full border px-2.5 py-0.5 text-meta ${aktif === i ? 'border-brand-200 bg-brand-25 font-semibold text-brand-800' : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'}`}
            >
              {l.judul}
              {isiLangkah[i].jumlahYa > 0 && (
                <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-800">{isiLangkah[i].jumlahYa} Ya</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="mx-auto max-w-[920px]">
        {langkah.map((l, i) => {
          const daftar = q ? isiLangkah[i].daftar.filter((x) => x.jenis === 'baris' && (x.label + ' ' + x.nilai).toLowerCase().includes(q)) : isiLangkah[i].daftar;
          if (q && daftar.length === 0) return null;
          return (
            <section key={i} id={`dd-${b.id}-${i}`} className="scroll-mt-28 border-b border-zinc-100 pb-2 pt-5 last:border-b-0">
              <h3 className="mb-2 flex items-center gap-2 text-[15px] font-bold text-tinta">
                <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-brand-25 font-sans text-meta text-brand-800">{i + 1}</span>
                {l.judul}
                {isiLangkah[i].jumlahYa > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-800">{isiLangkah[i].jumlahYa} dijawab Ya</span>
                )}
              </h3>
              <dl className="m-0 grid text-isi sm:grid-cols-[210px_1fr]">
                {daftar.length === 0 && <dd className="col-span-full m-0 py-2 text-tinta-redup">Tidak ada isian di bagian ini.</dd>}
                {daftar.map((x, j) =>
                  x.jenis === 'sub' ? (
                    <div key={j} className="col-span-full pb-1 pt-3.5 text-label font-bold uppercase tracking-label text-soil">
                      {x.label}
                    </div>
                  ) : (
                    <div key={j} className="contents">
                      <dt className="border-t border-zinc-50 pr-4 pt-2 text-tinta-redup sm:py-[7px]">
                        {x.label}
                        {x.sensitif && <span className="ml-1.5 rounded bg-soil-100 px-1.5 py-px align-[1px] text-[10.5px] font-medium text-soil-700">sensitif</span>}
                      </dt>
                      <dd className={`m-0 min-w-0 break-words pb-2 sm:border-t sm:border-zinc-50 sm:py-[7px] ${x.redup ? 'text-zinc-400' : 'text-tinta'}`}>
                        {x.ya ? (
                          <>
                            <span className="font-bold text-amber-800">Ya</span>
                            {x.nilai.slice(2)}
                          </>
                        ) : (
                          x.nilai
                        )}
                      </dd>
                    </div>
                  ),
                )}
              </dl>
            </section>
          );
        })}
      </div>
    </div>
  );
}
