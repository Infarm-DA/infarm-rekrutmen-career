/**
 * Baca mode surat server :3200 dari lencana STAGING (baca saja).
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/b1/cek-mode-surat.ts
 */
import '../../scripts/_staging-env';
import { request } from '@playwright/test';
import { AKUN_UJI } from '../../scripts/_staging';

async function main() {
  const base = process.env.UJI_BASE_URL || 'http://localhost:3200';
  const req = await request.newContext({ baseURL: base });
  const csrf = (await (await req.get('/api/auth/csrf')).json()) as { csrfToken: string };
  await req.post('/api/auth/callback/credentials', {
    form: { email: AKUN_UJI.admin.email, password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${base}/hrd`, json: 'true' },
  });
  const html = await (await req.get('/hrd')).text();
  const m = /Lingkungan uji[^"<]*/.exec(html);
  console.log('Mode surat server:', m ? m[0] : '(lencana tidak terbaca)');
  await req.dispose();
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
