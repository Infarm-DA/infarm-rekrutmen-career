import PencatatPengerjaan from '../../PencatatPengerjaan';

/**
 * Pencatat pengerjaan (putaran 4) dipasang di LAYOUT, satu kali untuk semua runner
 * (DISC, PAPI, Belbin, Kraepelin, CFIT) dan tetap hidup saat bagian CFIT berpindah.
 * Server hanya mencatat attempt yang sedang berjalan & bukan simulasi, jadi petunjuk
 * sebelum "Mulai" dan halaman sesudah selesai tidak menghasilkan catatan.
 */
export default async function LayoutPengerjaan(props: { children: React.ReactNode; params: Promise<{ token: string; attemptId: string }> }) {
  const params = await props.params;
  return (
    <>
      <PencatatPengerjaan alamat={`/api/candidate/${params.token}/attempt/${params.attemptId}/catat`} />
      {props.children}
    </>
  );
}
