/**
 * Baca saja: pastikan server 127.0.0.1:3200 = staging dan surat DITAHAN,
 * sebelum satu gambar pun diambil. Memakai pengaman bersama uji audit.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/cek-server.ts
 */
import { pastikanStaging } from '../audit/_pengaman';
import { BASE } from '../audit/_server';

pastikanStaging({ server: BASE }).then(
  (mode) => {
    console.log(`OK — mode surat ${mode}`);
    process.exit(0);
  },
  (e) => {
    console.error('BERHENTI:', e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
