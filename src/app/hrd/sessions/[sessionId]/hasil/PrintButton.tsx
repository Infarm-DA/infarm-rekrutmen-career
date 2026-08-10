'use client';

/**
 * Memanggil dialog cetak browser. Menyimpan sebagai PDF adalah pilihan di dalam
 * dialog itu, jadi tidak perlu pustaka pembuat PDF di server — yang berarti
 * tidak ada tampilan kedua yang harus dijaga tetap sama dengan tampilan layar.
 */
export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 print:hidden"
    >
      Cetak / simpan PDF
    </button>
  );
}
