import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const cli = process.env.npm_execpath;
if (!cli) throw new Error('Run using npm run cloud:start.');
for (const args of [[cli, 'run', 'db:migrate'], ['apps/api/dist/bootstrap.js']]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env, windowsHide: true });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
const server = spawn(process.execPath, ['apps/api/dist/main.js'], { stdio: 'inherit', env: process.env, windowsHide: true });
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.kill(signal));
server.once('error', () => { console.error('Cloud API could not start.'); process.exit(1); });
server.once('exit', code => process.exit(code || 0));
