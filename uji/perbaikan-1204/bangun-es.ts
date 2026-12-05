/** Build ke .next-es memakai env staging (pola uji:alur), untuk es-check bundel /t /s /u. */
import '../../scripts/_staging-env';
import { spawnSync } from 'node:child_process';
const r = spawnSync('npx next build --webpack', { shell: true, stdio: 'inherit', env: { ...process.env, NEXT_DIST_DIR: '.next-es', NEXT_TELEMETRY_DISABLED: '1' } });
process.exit(r.status ?? 1);
