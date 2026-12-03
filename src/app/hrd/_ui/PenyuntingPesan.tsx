'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { susunFormat, uraiFormat, type Ruas } from '@/lib/format-pesan';

/**
 * Penyunting teks pesan dengan TEBAL & MIRING seperti di Word (26 Oktober
 * 2026, permintaan HRD). HRD melihat teksnya langsung tebal/miring — tanda `*`
 * dan `_` tidak tampil — tapi yang DISIMPAN tetap teks berpenanda gaya
 * WhatsApp (`*tebal*`, `_miring_`): WhatsApp mengirimnya apa adanya, email
 * mengubahnya jadi `<strong>/<em>` lewat pengurai yang sama (`format-pesan.ts`).
 *
 * Sengaja TANPA pustaka penyunting: `contentEditable` yang dibatasi hanya dua
 * gaya. Yang dijaga:
 *  - **Satu-satunya gaya: tebal & miring.** Tombol B/I, Ctrl/Cmd+B/I. Ctrl+U
 *    ditahan (garis bawah tidak ada di WhatsApp).
 *  - **Tempel = teks + tebal/miring saja.** Isi papan klip dibaca, gaya lain
 *    (warna, ukuran, tabel, gambar) dibuang, lalu disusun ulang dari teks.
 *  - **`{{penanda}}` tampil sebagai chip** yang tidak bisa disunting hurufnya
 *    — salah ketik di dalam penanda membuat pesan berangkat tanpa isinya.
 *  - **Enter = baris baru biasa**, bukan paragraf HTML.
 *  - **Saat kursor keluar, isi digambar ulang dari teks tersimpan**, jadi yang
 *    terlihat persis yang akan terbaca kandidat — termasuk kasus WhatsApp yang
 *    tidak mengenali gaya (mis. tebal yang menempel langsung pada huruf).
 *
 * Batasan diketahui: `*`/`_` yang diketik sebagai huruf biasa dan kebetulan
 * berpasangan akan terbaca sebagai penanda — sama seperti di WhatsApp.
 */

export type PenyuntingPesanRef = {
  /** Menyisipkan `{{kunci}}` di posisi kursor terakhir (atau di akhir). */
  sisipkanPenanda: (kunci: string) => void;
};

const AMAN: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const lolos = (t: string) => t.replace(/[&<>"]/g, (c) => AMAN[c]);

const KELAS_CHIP =
  'mx-px inline-block rounded border border-dashed border-brand-600 bg-brand-50 px-1 font-mono text-[0.92em] font-normal not-italic text-brand-800';

/** `{{kunci}}` → chip yang tidak bisa disunting. */
function chip(kunci: string): string {
  return `<span contenteditable="false" data-penanda="${lolos(kunci)}" class="${KELAS_CHIP}">{{${lolos(kunci)}}}</span>`;
}

/** Ruas teks → HTML penyunting (teks diloloskan; penanda jadi chip). */
function ruasKeHtml(r: Ruas): string {
  let h = r.teks
    .split(/(\{\{\s*[^{}]*?\s*\}\})/)
    .map((x) => {
      const m = /^\{\{\s*([^{}]*?)\s*\}\}$/.exec(x);
      return m ? chip(m[1]) : lolos(x);
    })
    .join('');
  if (r.miring) h = `<i>${h}</i>`;
  if (r.tebal) h = `<b>${h}</b>`;
  return h;
}

/** Teks berpenanda → HTML penyunting. Baris dipisah `<br>`. */
export function teksKeHtml(teks: string): string {
  const html = uraiFormat(teks)
    .map((b) => b.map(ruasKeHtml).join(''))
    .join('<br>');
  // Peramban tidak menggambar baris kosong terakhir tanpa <br> cadangan.
  return teks.endsWith('\n') ? `${html}<br>` : html;
}

const BLOK = new Set(['DIV', 'P', 'LI', 'TR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE']);

/**
 * DOM (penyunting atau HTML tempelan) → baris ruas. Gaya selain tebal/miring
 * dibuang. `tempelan`: `\n` di teks HTML hanyalah spasi (HTML dari Word penuh
 * pindah baris), sedangkan di penyunting ia memang baris baru.
 */
export function domKeRuas(akar: Node, tempelan = false): Ruas[][] {
  const baris: Ruas[][] = [[]];
  const barisBaru = () => baris.push([]);
  const awalBaris = () => baris[baris.length - 1].length === 0;

  function jalan(n: Node, tebal: boolean, miring: boolean) {
    if (n.nodeType === Node.TEXT_NODE) {
      // Spasi nol-lebar = penyangga kursor sesudah chip, bukan isi.
      const mentah = (n.textContent ?? '').replace(/ /g, ' ').replace(/​/g, '');
      if (tempelan) {
        const t = mentah.replace(/\s+/g, ' ');
        if (t) baris[baris.length - 1].push({ teks: t, tebal, miring });
        return;
      }
      mentah.split(/\r?\n/).forEach((t, k) => {
        if (k > 0) barisBaru();
        if (t) baris[baris.length - 1].push({ teks: t, tebal, miring });
      });
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as HTMLElement;
    const tag = el.tagName;
    if (tag === 'BR') {
      barisBaru();
      return;
    }
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IMG' || tag === 'META') return;
    if (el.dataset?.penanda !== undefined) {
      baris[baris.length - 1].push({ teks: `{{${el.dataset.penanda}}}`, tebal, miring });
      return;
    }
    const gaya = el.style;
    const b =
      tebal ||
      tag === 'B' ||
      tag === 'STRONG' ||
      (gaya && (gaya.fontWeight === 'bold' || Number(gaya.fontWeight) >= 600));
    const i = miring || tag === 'I' || tag === 'EM' || (gaya && gaya.fontStyle === 'italic');
    const blok = BLOK.has(tag);
    if (blok && !awalBaris()) barisBaru();
    el.childNodes.forEach((c) => jalan(c, Boolean(b), Boolean(i)));
    if (blok && !awalBaris()) barisBaru();
  }

  akar.childNodes.forEach((c) => jalan(c, false, false));
  // <br> penutup = cadangan peramban, bukan baris.
  if (baris.length > 1 && baris[baris.length - 1].length === 0 && akar.lastChild?.nodeName === 'BR') baris.pop();
  return baris;
}

export const PenyuntingPesan = forwardRef<
  PenyuntingPesanRef,
  {
    nilai: string;
    ubah: (teks: string) => void;
    label: string;
    /** Tinggi minimal dalam baris. */
    baris?: number;
    className?: string;
    /** Kalimat di bilah gaya — surat internal hanya email (putaran 4). */
    keteranganGaya?: string;
  }
>(function PenyuntingPesan({ nilai, ubah, label, baris = 10, className = '', keteranganGaya = 'Tebal & miring ikut terkirim di WhatsApp dan email.' }, ref) {
  const kotak = useRef<HTMLDivElement>(null);
  /** Teks terakhir yang KITA kirim — pembeda suntingan sendiri dari nilai baru dari luar. */
  const terakhir = useRef<string | null>(null);
  /**
   * Seluruh teks yang pernah kita kirim. Saat mengetik cepat, induk bisa
   * merender dengan nilai yang SATU KETUKAN lebih lama dari `terakhir`; kalau
   * itu dianggap "nilai dari luar", isi kotak digambar ulang dengan teks basi
   * dan kursornya meloncat (ditemukan uji regresi 26 Oktober 2026). Nilai yang
   * pernah kita kirim sendiri tidak pernah memicu gambar ulang.
   */
  const terkirim = useRef<Set<string>>(new Set());
  const rentang = useRef<Range | null>(null);
  const [aktif, setAktif] = useState({ tebal: false, miring: false });

  const gambar = useCallback((teks: string) => {
    if (kotak.current) kotak.current.innerHTML = teksKeHtml(teks);
  }, []);

  useEffect(() => {
    if (nilai === terakhir.current || terkirim.current.has(nilai)) return;
    gambar(nilai);
    terakhir.current = nilai;
    terkirim.current = new Set();
  }, [nilai, gambar]);

  const kirim = useCallback(() => {
    if (!kotak.current) return;
    const teks = susunFormat(domKeRuas(kotak.current));
    terakhir.current = teks;
    terkirim.current.add(teks);
    ubah(teks);
  }, [ubah]);

  const bacaAktif = useCallback(() => {
    const sel = document.getSelection();
    if (!sel || !kotak.current || !sel.anchorNode || !kotak.current.contains(sel.anchorNode)) return;
    rentang.current = sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    setAktif({ tebal: document.queryCommandState('bold'), miring: document.queryCommandState('italic') });
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', bacaAktif);
    return () => document.removeEventListener('selectionchange', bacaAktif);
  }, [bacaAktif]);

  /**
   * Mengembalikan kursor terakhir sebelum perintah. Rentang dari DOM yang sudah
   * digambar ulang (saat kursor keluar) tidak dipakai lagi — kursor ke akhir.
   */
  function pulihkanKursor() {
    const el = kotak.current;
    const sel = document.getSelection();
    if (!el || !sel) return;
    // Kursor yang SUDAH di dalam kotak dipakai apa adanya — rentang tersimpan
    // bisa tertinggal satu ketukan (selectionchange datang belakangan).
    if (sel.anchorNode && el.contains(sel.anchorNode)) {
      if (document.activeElement !== el) el.focus();
      return;
    }
    el.focus();
    const r = rentang.current;
    if (r && r.startContainer.isConnected && el.contains(r.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(r);
    } else if (!sel.anchorNode || !el.contains(sel.anchorNode)) {
      sel.selectAllChildren(el);
      sel.collapseToEnd();
    }
  }

  function perintah(nama: 'bold' | 'italic') {
    pulihkanKursor();
    document.execCommand(nama);
    kirim();
    bacaAktif();
  }

  function sisipHtml(html: string) {
    pulihkanKursor();
    document.execCommand('insertHTML', false, html);
    kirim();
  }

  useImperativeHandle(ref, () => ({
    sisipkanPenanda: (kunci: string) => sisipHtml(chip(kunci) + '&#8203;'),
  }));

  function tekanTombol(e: React.KeyboardEvent<HTMLDivElement>) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      perintah('bold');
    } else if (mod && (e.key === 'i' || e.key === 'I')) {
      e.preventDefault();
      perintah('italic');
    } else if (mod && (e.key === 'u' || e.key === 'U')) {
      e.preventDefault();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      document.execCommand('insertLineBreak');
      kirim();
    }
  }

  function tempel(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    let teks: string;
    if (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      teks = susunFormat(domKeRuas(doc.body, true));
    } else {
      teks = e.clipboardData.getData('text/plain');
    }
    document.execCommand('insertHTML', false, teksKeHtml(teks.replace(/\r\n/g, '\n').replace(/\n+$/, '')));
    kirim();
  }

  const kelasTombolGaya = (nyala: boolean) =>
    `inline-flex h-8 w-8 items-center justify-center rounded-md border text-isi transition ${
      nyala ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-zinc-200 bg-white text-tinta hover:bg-zinc-50'
    }`;

  return (
    <div className={className}>
      <div className="flex items-center gap-1 rounded-t-lg border border-b-0 border-zinc-300 bg-zinc-50 px-1.5 py-1" role="toolbar" aria-label={`Gaya teks — ${label}`}>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => perintah('bold')}
          aria-pressed={aktif.tebal}
          title="Tebal (Ctrl+B)"
          className={`${kelasTombolGaya(aktif.tebal)} font-bold`}
        >
          B
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => perintah('italic')}
          aria-pressed={aktif.miring}
          title="Miring (Ctrl+I)"
          className={`${kelasTombolGaya(aktif.miring)} font-serif italic`}
        >
          I
        </button>
        <span className="ml-2 text-meta text-tinta-redup">{keteranganGaya}</span>
      </div>
      <div
        ref={kotak}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        onInput={kirim}
        onKeyDown={tekanTombol}
        onPaste={tempel}
        onBlur={() => {
          // Gambar ulang dari teks tersimpan — yang terlihat = yang terkirim.
          if (terakhir.current !== null) gambar(terakhir.current);
        }}
        style={{ minHeight: `${baris * 1.25 + 1.2}rem` }}
        className="w-full whitespace-pre-wrap break-words rounded-b-lg border border-zinc-300 bg-white px-2.5 py-2 text-isi leading-5 text-tinta outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
      />
    </div>
  );
});
