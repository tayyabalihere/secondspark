import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

// Avoid serving a stale error screen when an already-open browser reloads
// before the API has finished booting during the local one-command startup.
let ready = false;
for (let attempt = 0; attempt < 100; attempt++) {
  try {
    const response = await fetch('http://127.0.0.1:3000/api/health', { signal: AbortSignal.timeout(1000) });
    if (response.ok) { ready = true; break; }
  } catch { /* API is still booting. */ }
  await delay(300);
}
if (!ready) throw new Error('The API did not start. Check the API terminal before starting the frontend.');
const server = await createServer({ configFile: resolve(process.cwd(), 'vite.config.ts'), server: { host: '127.0.0.1' } });
await server.listen();
server.printUrls();
const close = async () => { await server.close(); process.exit(0); };
process.once('SIGTERM', close); process.once('SIGINT', close);
