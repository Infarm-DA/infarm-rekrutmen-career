/**
 * Daftar nama di jendela penegasan aksi massal (keputusan 9g, 30 Oktober
 * 2026): setiap kandidat yang dipilih disebut namanya, dan yang tidak memenuhi
 * syarat ditandai "dilewati" beserta sebabnya — sebelum tombolnya ditekan.
 *
 * Sebabnya dihitung di layar dari aturan yang SAMA dengan server
 * (`tidak-lolos.ts`); server memeriksa ulang saat dikirim, jadi keadaan yang
 * berubah sesudah halaman dimuat tetap tertangkap dan muncul di ringkasan.
 */
export type BarisNamaMassal = {
  id: string;
  nama: string;
  /** Diisi = kandidat ini dilewati, beserta sebabnya. */
  sebab: string | null;
  /** Keterangan tambahan untuk yang dijalankan, mis. tab tujuannya. */
  tujuan?: string | null;
};

export function DaftarNamaMassal({ baris }: { baris: BarisNamaMassal[] }) {
  const dilewati = baris.filter((b) => b.sebab);
  return (
    <div className="flex flex-col gap-2">
      <ul className="m-0 max-h-60 list-none overflow-y-auto rounded-[10px] border border-zinc-200 px-3 py-2.5">
        {baris.map((b) => (
          <li key={b.id} className="py-0.5">
            <span className={b.sebab ? 'text-tinta-redup line-through' : 'font-semibold'}>{b.nama}</span>
            {/* T027: spasi sungguhan, bukan jarak visual saja (teks tersalin & pembaca layar). */}{' '}
            {b.sebab ? (
              <span className="ml-1.5 text-meta text-amber-800">dilewati — {b.sebab}</span>
            ) : (
              b.tujuan && <span className="ml-1.5 text-meta text-tinta-redup">→ {b.tujuan}</span>
            )}
          </li>
        ))}
      </ul>
      {dilewati.length > 0 && (
        <p className="m-0 text-meta font-semibold text-amber-800">
          {dilewati.length === baris.length
            ? 'Semua kandidat akan dilewati.'
            : `${dilewati.length} dari ${baris.length} kandidat akan dilewati. Sisanya tetap diproses.`}
        </p>
      )}
    </div>
  );
}
