import BannerVersi, { type JenisHalaman } from './BannerVersi';

/**
 * Pemasang `BannerVersi` untuk server component: menyerahkan versi deployment
 * yang menggambar halaman ini sebagai cadangan, kalau versi yang ditanam ke
 * bundel tidak ada. Dipasang di layout HRD, halaman kandidat /t (BUKAN di
 * runner selama attempt berjalan), formulir /s, dan /u.
 */
export default function PemberitahuanVersi(props: { jenis?: JenisHalaman; className?: string }) {
  return <BannerVersi versi={process.env.VERCEL_GIT_COMMIT_SHA || null} {...props} />;
}
