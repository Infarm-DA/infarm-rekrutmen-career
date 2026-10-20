/**
 * Pengganti hitungan mundur di layar SIMULASI HRD.
 *
 * Di simulasi tidak ada waktu yang berjalan (keputusan HRD, 8 September 2026):
 * layar ini dipakai merekam video instruksi, dan rekaman yang terpotong karena
 * tesnya menutup sendiri harus diulang dari awal.
 *
 * Tempat jamnya **tidak dikosongkan begitu saja**. Dua sebabnya, dan keduanya
 * nyata:
 *
 *  - Yang merekam perlu tahu bahwa yang sedang direkam BUKAN yang dialami
 *    kandidat. Layar tanpa jam yang tidak mengatakan apa-apa terbaca sebagai tes
 *    yang jamnya belum termuat.
 *  - Kalau petaknya hilang, kepala halaman bergeser — dan rekaman simulasi jadi
 *    tidak sebangun dengan layar yang sungguhan, padahal justru itu yang hendak
 *    diperlihatkan.
 *
 * Satu komponen, bukan disalin ke tiap runner: lima salinan cepat atau lambat
 * ada satu yang tertinggal, dan yang tertinggal itu memperlihatkan jam berjalan
 * di tengah simulasi tanpa ada yang menyadarinya.
 */
export function PenandaLatihan() {
  return (
    <div
      className="rounded-lg bg-amber-100 px-3 py-1.5 text-center text-meta font-semibold leading-tight text-amber-800"
      title="Simulasi HRD — waktunya tidak berjalan, dan hasilnya tidak dihitung."
    >
      LATIHAN
      <span className="block font-normal">tanpa batas waktu</span>
    </div>
  );
}
