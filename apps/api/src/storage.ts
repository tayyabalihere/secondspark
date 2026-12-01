import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';

export interface ObjectStorage {
  check(): Promise<void>;
  put(key: string, bytes: Buffer, contentType?: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}
function safeKey(key: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(key) || key.includes('..')) throw new Error('Invalid storage key.');
  return key;
}
export function createStorage(env: Record<string, string | undefined> = process.env, request: typeof fetch = fetch): ObjectStorage {
  const driver = env.STORAGE_DRIVER || (env.NODE_ENV === 'production' ? 'supabase' : 'local');
  if (driver === 'local') {
    if (env.NODE_ENV === 'production') throw new Error('Local storage is disabled in production.');
    const directory = env.LOCAL_UPLOAD_DIR || resolve(__dirname, '../../../.local/uploads');
    return {
      async check() { await mkdir(directory, { recursive: true }); },
      async put(key, bytes) { await mkdir(directory, { recursive: true }); await writeFile(resolve(directory, safeKey(key)), bytes, { flag: 'wx' }); },
      async get(key) { try { return await readFile(resolve(directory, safeKey(key))); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new NotFoundException('File unavailable.'); throw error; } },
      async remove(key) { try { await unlink(resolve(directory, safeKey(key))); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; } },
    };
  }
  if (driver !== 'supabase') throw new Error('Unknown STORAGE_DRIVER.');
  const url = new URL(env.SUPABASE_URL || '');
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('SUPABASE_URL must be an HTTPS project origin.');
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = env.SUPABASE_STORAGE_BUCKET || 'secondspark-private';
  if (!key || key.startsWith('sb_publishable_') || !/^[A-Za-z0-9_-]+$/.test(bucket)) throw new Error('Set a server-only SUPABASE_SECRET_KEY and a valid private bucket name.');
  const base = `${url.origin}/storage/v1`;
  async function call(path: string, init: RequestInit = {}) {
    try {
      // New sb_secret keys belong only in apikey, not the JWT Authorization header.
      const headers = new Headers(init.headers);
      headers.set('apikey', key!);
      if (key!.startsWith('sb_secret_')) headers.delete('Authorization');
      else headers.set('Authorization', `Bearer ${key}`);
      return await request(`${base}${path}`, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000), headers });
    } catch { throw new ServiceUnavailableException('Cloud storage unavailable. Please retry.'); }
  }
  function failure() { return new ServiceUnavailableException('Cloud storage request failed. Check the private bucket configuration.'); }
  return {
    async check() {
      const response = await call(`/bucket/${bucket}`);
      if (!response.ok) throw failure();
      const info = await response.json() as { public?: boolean };
      if (info.public !== false) throw new Error('Supabase bucket must be PRIVATE. Public buckets bypass project permissions.');
    },
    async put(name, bytes, contentType = 'application/octet-stream') {
      const response = await call(`/object/${bucket}/${safeKey(name)}`, { method: 'POST', body: new Uint8Array(bytes), headers: { 'Content-Type': contentType, 'x-upsert': 'false' } });
      if (!response.ok) throw failure();
    },
    async get(name) {
      const response = await call(`/object/authenticated/${bucket}/${safeKey(name)}`);
      if (response.status === 404) throw new NotFoundException('File unavailable.');
      if (!response.ok) throw failure();
      return Buffer.from(await response.arrayBuffer());
    },
    async remove(name) {
      const response = await call(`/object/${bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [safeKey(name)] }) });
      if (!response.ok) throw failure();
    },
  };
}
let instance: ObjectStorage | undefined;
export const storage = () => instance ||= createStorage();
