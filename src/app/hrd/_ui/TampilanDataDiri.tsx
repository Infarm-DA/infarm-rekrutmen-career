'use client';

import { useMemo, useState } from 'react';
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
import { isiBarisRingkas, isiRangkai } from '@/lib/tata-isian';
import { pembacaBaris, pembacaRingkas } from '@/lib/ringkas-jawaban';
import { bacaNomor } from '@/lib/whatsapp';
import { KoreksiNama, KoreksiNomor } from './IsiJawabanScreening';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';

/**
 * Formulir data diri sebagaimana dibaca HRD (26 November 2026, mockup F-10):
 * per langkah, bisa dilipat, daftar isi + cari di kiri, BARIS GABUNGAN
 * ("Tinggi / berat", "Status · agama · gol. darah"), ringkasan kecil di kepala
 * tiap bagian, kartu pekerjaan berjudul "PEKERJAAN 1 — PT … (FEB 2022 – OKT 2026)",
 * "Ya" di Latar belakang ditandai amber, isian sensitif berlabel.
 *
 * Susunannya DATA (`tata.hrdBaris`, `hrdRingkas`, `hrdJudulBaris`, `hrdTerbuka`,
 * `labelHrd`), dirujuk lewat KODE TETAP isian — bukan bunyi label. Bagian tanpa
 * `hrdBaris` menampilkan isiannya satu per satu (formulir lama tetap terbaca).
 *
 * Yang tampil hanya isian yang memang ditanyakan ke kandidat itu ("tampil hanya
 * jika…", aturan yang SAMA dengan halaman kandidat). Hanya layar HRD; /u tidak
 * memuat formulir ini (keputusan pemilik 26 Nov 2026).
 */

type P = BarisJawaban['pertanyaan'][number];
type Entri =
  | { jenis: 'baris'; label: string; nilai: string; sensitif: boolean; ya: boolean }
  | { jenis: 'sub'; label: string }
  | { jenis: 'kartu'; label: string };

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
        let jumlahBaris = 0;
        const ambil = (tok: string) => {
          if (tok === 'ya') return String(yt.filter((p) => datarNilai.get(p.id) === 'YA').length);
          if (tok === 'yt') return String(yt.length);
          if (tok === 'terjawab') return String(datar.filter((p) => !kosong(datarNilai.get(p.id))).length);
          if (tok === 'total') return String(datar.length);
          return ambilUmum(tok);
        };

        // ---- isian datar ----
        if (tj?.hrdBaris) {
          for (const r of tj.hrdBaris) {
            const nilai = isiBarisRingkas(r, ambil);
            if (nilai === null) continue;
            daftar.push({ jenis: 'baris', label: r.label, nilai, sensitif: r.sensitif === true, ya: false });
          }
        } else {
          const digabung = new Set<string>();
          const tidakLain: P[] = [];
          for (const p of l.isi) {
            if (anggota.has(p.id) || !tampil.has(p.id) || digabung.has(p.id)) continue;
            if (adalahJudul(p.bentuk)) {
              if (p.subBagian && !kelompok.has(p.id) && p.tata?.gayaJudul !== 'kosong' && !latar) daftar.push({ jenis: 'sub', label: p.label });
              continue;
            }
            const n = datarNilai.get(p.id) ?? null;
            if (kosong(n)) {
              if (p.wajib) daftar.push({ jenis: 'baris', label: labelHrd(p), nilai: '— kosong', sensitif: sensitif(p), ya: false });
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
              // Latar belakang (mockup F-10): "Ya" & isian sensitif satu per satu, sisanya "N pertanyaan lain".
              if (latar && !ya && !sensitif(p) && p.tata?.tampil !== 'centang') {
                tidakLain.push(p);
                continue;
              }
            }
            if (p.bentuk === 'PERSETUJUAN' && b.dijawabPada) nilai = `${nilai} ${waktuWib(b.dijawabPada)}`;
            daftar.push({ jenis: 'baris', label: labelHrd(p), nilai, sensitif: sensitif(p), ya });
          }
          if (tidakLain.length) {
            const semuaTidak = tidakLain.every((p) => datarNilai.get(p.id) === 'TIDAK');
            daftar.push({
              jenis: 'baris',
              label: `${tidakLain.length} pertanyaan lain`,
              nilai: semuaTidak ? 'Tidak' : tidakLain.map((p) => `${labelHrd(p)}: ${tulis(p, datarNilai.get(p.id))}`).join(' · '),
              sensitif: false,
              ya: false,
            });
          }
        }

        // ---- kelompok berulang: satu kartu per baris ----
        for (const p of l.isi) {
          const k = kelompok.get(p.id);
          if (!k || !tampil.has(p.id)) continue;
          const rows = bacaBaris(b.jawaban, p.id);
          jumlahBaris += rows.length;
          if (rows.length === 0) continue;
          const ang = k.anggota.map((id) => perId.get(id)).filter((x): x is P => Boolean(x));
          const t = p.tata;
          const kata = t?.namaBaris ?? p.label.trim().split(/\s+/)[0] ?? 'Baris';
          rows.forEach((r, i) => {
            const vis = tampilBaris(ang, r, tampil);
            const ambilB = pembacaBaris(ang, r, vis, ambil);
            const nama = `${kata} ${i + 1}`;
            if (t?.hrdBaris || t?.hrdJudulBaris) {
              const judulK = t.hrdJudulBaris ? isiRangkai(t.hrdJudulBaris, ambilB) : null;
              daftar.push({ jenis: 'kartu', label: judulK ? `${nama} — ${judulK}` : nama });
              for (const rr of t.hrdBaris ?? []) {
                const nilai = isiBarisRingkas(rr, ambilB);
                if (nilai === null) continue;
                daftar.push({ jenis: 'baris', label: rr.label, nilai, sensitif: rr.sensitif === true, ya: false });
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
              });
            }
          });
        }

        const terisi = datar.filter((p) => !kosong(datarNilai.get(p.id))).length;
        const ringkas = tj?.hrdRingkas ? (isiRangkai(tj.hrdRingkas, ambil) ?? '') : jumlahYa ? '' : `${terisi} isian`;
        return { daftar, jumlahYa, jumlahBaris, ringkas };
      }),
    [langkah, anggota, tampil, kelompok, perId, b.jawaban, b.dijawabPada, datarNilai, ambilUmum],
  );

  const bawaanBuka = (i: number) => {
    const tj = langkah[i].judulP?.tata;
    if (tj && 'hrdTerbuka' in tj) return tj.hrdTerbuka === true;
    return i === 0 || /pekerjaan|latar belakang/i.test(langkah[i].judul);
  };
  const [buka, setBuka] = useState<boolean[]>(() => langkah.map((_, i) => bawaanBuka(i)));
  const [cari, setCari] = useState('');
  const q = cari.trim().toLowerCase();
  const semuaTerbuka = buka.every(Boolean);

  function cetak() {
    const w = window.open('', '_blank');
    if (!w) return;
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const isi = langkah
      .map(
        (l, i) =>
          `<h2>${i + 1}. ${esc(l.judul)}${isiLangkah[i].ringkas ? ` <span class="r">${esc(isiLangkah[i].ringkas)}</span>` : ''}</h2><table>${isiLangkah[i].daftar
            .map((x) =>
              x.jenis === 'baris'
                ? `<tr><td class="l">${esc(x.label)}${x.sensitif ? ' <span class="s">sensitif</span>' : ''}</td><td${x.ya ? ' class="y"' : ''}>${esc(x.nilai)}</td></tr>`
                : `<tr><th colspan="2" class="sub">${esc(x.label)}</th></tr>`,
            )
            .join('')}</table>`,
      )
      .join('');
    w.document.write(
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Formulir data diri — ${esc(b.diisi.nama ?? '')}</title><style>body{font-family:system-ui,sans-serif;font-size:12px;color:#1a1a1a;margin:24px}h1{font-size:18px;margin:0}p.k{color:#6b7280;margin:2px 0 14px}h2{font-size:13px;margin:16px 0 6px;color:#00652d}h2 .r{font-weight:400;font-size:11px;color:#6b7280}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e4e4e7;padding:4px 6px;text-align:left;vertical-align:top}td.l{color:#6b7280;width:240px}td.y{color:#92400e;font-weight:600}.s{font-size:10px;background:#efe7e2;color:#6b4e3d;border-radius:4px;padding:0 4px}th.sub{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6b4e3d;padding-top:8px}</style></head><body><h1>Formulir data diri — ${esc(b.diisi.nama ?? '')}</h1><p class="k">Rahasia · dikirim ${esc(waktuWib(b.dijawabPada))}${b.keutuhan === 'UTUH' ? ' · ✓ jawaban utuh sejak dikirim' : b.keutuhan === 'BERUBAH' ? ' · ⚠ SIDIK JAWABAN TIDAK COCOK' : ''}</p>${isi}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  }

  return (
    <div className="space-y-3">
      <KoreksiNomor baris={b} pakaiNomor={pakaiNomor} />
      <KoreksiNama baris={b} pakaiNama={pakaiNama} />
      {b.keutuhan === 'BERUBAH' && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-isi font-semibold text-rose-800" role="alert">
          ⚠ Sidik jawaban TIDAK COCOK — isi jawaban di database berubah sesudah dikirim kandidat. Jangan dipakai sebelum diperiksa admin.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-meta text-tinta-redup">
          {b.keutuhan === 'UTUH' ? (
            <span className="font-semibold text-brand-700">✓ Jawaban utuh sejak dikirim {waktuWib(b.dijawabPada)}</span>
          ) : (
            <>Formulir dikirim {waktuWib(b.dijawabPada)}</>
          )}{' '}
          · hanya untuk HRD, tidak ikut ke Lembar kandidat user.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setBuka(langkah.map(() => !semuaTerbuka))} className={kelasTombol('sekunder', 'kecil')}>
            {semuaTerbuka ? 'Tutup semua' : 'Buka semua'}
          </button>
          <button type="button" onClick={cetak} className={kelasTombol('sekunder', 'kecil')}>
            Cetak / PDF
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav className="h-fit rounded-[10px] border border-zinc-100 bg-white p-3 text-isi lg:sticky lg:top-0" aria-label="Daftar isi formulir">
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari di jawaban…" className={`${KELAS_ISIAN} mb-2 w-full`} />
          {langkah.map((l, i) => (
            <a
              key={i}
              href={`#dd-${b.id}-${i}`}
              onClick={() => setBuka((x) => x.map((v, j) => (j === i ? true : v)))}
              className={`flex items-center justify-between gap-2 rounded-md px-1.5 py-1 ${buka[i] ? 'bg-brand-50 font-medium text-brand-800' : 'text-zinc-600'} hover:bg-brand-50`}
            >
              <span>
                {i + 1} {l.judul}
              </span>
              {isiLangkah[i].jumlahYa > 0 ? (
                <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800" title='Dijawab "Ya"'>
                  {isiLangkah[i].jumlahYa}
                </span>
              ) : isiLangkah[i].jumlahBaris > 0 ? (
                <span className="text-meta text-tinta-redup">{isiLangkah[i].jumlahBaris}</span>
              ) : null}
            </a>
          ))}
        </nav>

        <div>
          {langkah.map((l, i) => {
            const daftar = q ? isiLangkah[i].daftar.filter((x) => x.jenis === 'baris' && (x.label + ' ' + x.nilai).toLowerCase().includes(q)) : isiLangkah[i].daftar;
            if (q && daftar.length === 0) return null;
            return (
              <details
                key={i}
                id={`dd-${b.id}-${i}`}
                open={q ? true : buka[i]}
                onToggle={(e) => {
                  const t = (e.currentTarget as HTMLDetailsElement).open;
                  if (!q) setBuka((x) => x.map((v, j) => (j === i ? t : v)));
                }}
                className="mb-2.5 rounded-[10px] border border-zinc-200 bg-white"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3.5 py-2.5 font-semibold text-tinta">
                  {i + 1}. {l.judul}
                  {isiLangkah[i].jumlahYa > 0 && (
                    <span className="rounded-full bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-800">
                      {isiLangkah[i].jumlahYa} dijawab &quot;Ya&quot;
                    </span>
                  )}
                  <span className="ml-auto text-meta font-normal text-tinta-redup">{isiLangkah[i].ringkas}</span>
                </summary>
                <dl className="m-0 grid gap-x-4 gap-y-1.5 px-3.5 pb-3.5 pt-1 text-isi sm:grid-cols-[minmax(150px,38%)_1fr]">
                  {daftar.length === 0 && <dd className="col-span-full m-0 text-tinta-redup">Tidak ada isian yang dijawab di bagian ini.</dd>}
                  {daftar.map((x, j) =>
                    x.jenis !== 'baris' ? (
                      <div
                        key={j}
                        className={`col-span-full mt-2 border-t border-zinc-100 pt-2 text-label font-semibold uppercase tracking-label ${x.jenis === 'kartu' ? 'text-soil-700' : 'text-soil'}`}
                      >
                        {x.label}
                      </div>
                    ) : (
                      <div key={j} className="contents">
                        <dt className="text-tinta-redup">
                          {x.label}
                          {x.sensitif && <span className="ml-1.5 rounded-md bg-soil-100 px-1.5 py-px text-[11px] font-medium text-soil-700">sensitif</span>}
                        </dt>
                        <dd className={`m-0 min-w-0 break-words ${x.nilai.startsWith('—') ? 'text-tinta-redup' : 'text-tinta'}`}>
                          {x.ya ? (
                            <>
                              <span className="font-semibold text-amber-800">Ya</span>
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
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}
