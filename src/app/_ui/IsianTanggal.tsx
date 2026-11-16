'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Kotak tanggal berurutan tanggal-bulan-tahun, dd/mm/yyyy (12 November 2026, permintaan
 * HRD). `<input type="date">` bawaan menampilkan format menurut BAHASA
 * PERAMBAN, bukan halaman, jadi di peramban berbahasa Inggris muncul
 * "mm/dd/yyyy" dan 03/04 terbaca 3 April atau 4 Maret tergantung siapa yang
 * membacanya.
 *
 * Nilainya tetap `YYYY-MM-DD`, sama dengan kotak bawaan, jadi pemanggil dan
 * server tidak berubah. Kotak bawaan tetap dipakai di balik layar untuk
 * kalendernya (tombol di kanan).
 *
 * Dipakai terkendali (`value` + `onChange`) atau di dalam formulir biasa
 * (`name`, nilainya dikirim lewat isian tersembunyi).
 */
export function IsianTanggal({
  value,
  onChange,
  defaultValue,
  name,
  required,
  id,
  className = '',
  min,
  max,
  disabled,
  'aria-label': ariaLabel,
}: {
  value?: string;
  onChange?: (iso: string) => void;
  defaultValue?: string;
  name?: string;
  required?: boolean;
  id?: string;
  className?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  const terkendali = value !== undefined;
  const [iso, setIso] = useState(value ?? defaultValue ?? '');
  const [teks, setTeks] = useState(keTeks(value ?? defaultValue ?? ''));
  const asli = useRef<HTMLInputElement>(null);
  const kotak = useRef<HTMLInputElement>(null);

  // Nilai dari luar berubah (mis. tombol "kembalikan"): tulis ulang teksnya.
  useEffect(() => {
    if (!terkendali) return;
    if (value !== iso) {
      setIso(value ?? '');
      setTeks(keTeks(value ?? ''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Ketikan sebelum halaman siap (16 November 2026, uji klik di HP lambat): kotak
  // sudah menampilkannya, tapi `onChange` belum terpasang, jadi `iso` tetap
  // kosong dan yang terkirim tanggal kosong. Saat pertama hidup, isi kotak dibaca
  // dan diproses seperti ketikan biasa — termasuk tanggal bawaan yang dihapus.
  useEffect(() => {
    const isiKotak = kotak.current?.value ?? '';
    if (isiKotak !== teks) ketik(isiKotak);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pakai(baru: string) {
    setIso(baru);
    onChange?.(baru);
  }

  function ketik(mentah: string) {
    const angka = mentah.replace(/\D/g, '').slice(0, 8);
    const rapi = [angka.slice(0, 2), angka.slice(2, 4), angka.slice(4, 8)].filter(Boolean).join('/');
    setTeks(rapi);
    const hasil = angka.length === 8 ? dariTeks(rapi) : null;
    kotak.current?.setCustomValidity(angka.length === 8 && !hasil ? 'Tanggal ini tidak ada di kalender.' : '');
    pakai(hasil ?? '');
  }

  const wadah = /\bw-full\b|\bblock\b/.test(className) ? 'relative block w-full' : 'relative inline-block';
  return (
    <span className={wadah}>
      <input
        ref={kotak}
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        aria-label={ariaLabel}
        value={teks}
        onChange={(e) => ketik(e.target.value)}
        required={required}
        pattern="\d{2}/\d{2}/\d{4}"
        title="Format tanggal: dd/mm/yyyy"
        disabled={disabled}
        className={`${className} pr-9 tabular-nums`}
      />
      <input
        ref={asli}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={iso}
        min={min}
        max={max}
        onChange={(e) => {
          setTeks(keTeks(e.target.value));
          kotak.current?.setCustomValidity('');
          pakai(e.target.value);
        }}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
      />
      {name && <input type="hidden" name={name} value={iso} />}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          const el = asli.current;
          if (!el) return;
          try {
            el.showPicker();
          } catch {
            el.focus();
            el.click();
          }
        }}
        aria-label="Pilih dari kalender"
        className="absolute right-2 top-1/2 -translate-y-1/2 text-tinta-redup hover:text-tinta disabled:opacity-40"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      </button>
    </span>
  );
}

/** `YYYY-MM-DD` → `dd/mm/yyyy`. Kosong atau rusak → kosong. */
function keTeks(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** `dd/mm/yyyy` → `YYYY-MM-DD`, atau null kalau tanggalnya tidak ada di kalender. */
function dariTeks(teks: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(teks);
  if (!m) return null;
  const [h, b, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(t, b - 1, h));
  if (d.getUTCFullYear() !== t || d.getUTCMonth() !== b - 1 || d.getUTCDate() !== h) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}
