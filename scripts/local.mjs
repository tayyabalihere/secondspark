import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync, copyFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const data = resolve(root, '.local/postgres');
mkdirSync(resolve(root, '.local'), { recursive: true });
if (!existsSync('apps/api/.env')) copyFileSync('apps/api/.env.example', 'apps/api/.env');
// Use PostgreSQL's own shutdown on Windows so buffers are flushed before exit.
class LocalPostgres extends EmbeddedPostgres {
  async stop() {
    if (process.platform !== 'win32') return super.stop();
    if (!this.process || this.process.exitCode !== null) { this.process = undefined; return; }
    const { pg_ctl } = await import('@embedded-postgres/windows-x64');
    await promisify(execFile)(pg_ctl, ['-D', data, '-m', 'fast', '-w', 'stop'], { windowsHide: true });
    this.process = undefined;
  }
}
const pg = new LocalPostgres({
  databaseDir: data, user: 'secondspark', password: 'secondspark_local',
  port: 5433, persistent: true, authMethod: 'scram-sha-256',
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: message => { if (process.env.DEBUG_DATABASE) console.log(String(message).trim()); }, onError: message => console.error(String(message)),
});
function npmRun(script) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [process.env.npm_execpath, 'run', script], { cwd: root, stdio: 'inherit', windowsHide: true });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolvePromise() : reject(new Error(`${script} exited with code ${code}`)));
  });
}
let started = false;
try {
  if (!existsSync(resolve(data, 'PG_VERSION'))) await pg.initialise();
  await pg.start(); started = true;
  const client = pg.getPgClient('postgres', '127.0.0.1');
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', ['secondspark']);
    if (!rowCount) await client.query('CREATE DATABASE secondspark');
  } finally { await client.end(); }
  console.log('Local PostgreSQL ready on 127.0.0.1:5433. Data: .local/postgres');
  if (process.argv[2] === 'setup') {
    await npmRun('db:generate'); await npmRun('db:migrate'); await npmRun('db:seed');
    console.log('Setup complete. Run npm run dev to open SecondSpark.');
  } else {
    const { default: concurrently } = await import('concurrently');
    const stopFile = resolve(root, '.local/stop');
    if (existsSync(stopFile)) unlinkSync(stopFile);
    const { result, commands } = concurrently([
      { command: 'npm run dev -w apps/api', name: 'API', prefixColor: 'green' },
      { command: 'npm run dev -w apps/web', name: 'WEB', prefixColor: 'cyan' },
    ], { killOthers: ['failure', 'success'], cwd: root });
    let stopping = false;
    const monitor = setInterval(() => {
      if (!stopping && existsSync(stopFile)) {
        stopping = true; unlinkSync(stopFile);
        for (const command of commands) command.kill();
      }
    }, 300);
    try { await result; } catch (error) { if (!stopping) throw error; }
    finally { clearInterval(monitor); }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'PostgreSQL could not start. Run with DEBUG_DATABASE=1 to see database logs.');
  console.error('Check that no other SecondSpark instance is running and port 5433 is available.');
  process.exitCode = 1;
} finally {
  if (started) await pg.stop();
}
