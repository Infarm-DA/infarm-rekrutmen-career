'use client';
import { kelasTombol } from '../../../_ui/Tombol';

/**
 * Memanggil dialog cetak browser. Menyimpan sebagai PDF adalah pilihan di dalam
 * dialog itu, jadi tidak perlu pustaka pembuat PDF di server — yang berarti
 * tidak ada tampilan kedua yang harus dijaga tetap sama dengan tampilan layar.
 */
export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className={kelasTombol('sekunder', 'sedang', 'print:hidden')}
    >
      Cetak / simpan PDF
    </button>
  );
}
