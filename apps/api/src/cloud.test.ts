import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtimeConfig, sessionCookie } from './config';
import { createStorage } from './storage';

test('production is same-origin HTTPS, binds the platform port and forbids ephemeral storage', () => {
  const config = runtimeConfig({ NODE_ENV: 'production', RENDER_EXTERNAL_URL: 'https://spark.onrender.com', PORT: '10000' });
  assert.equal(config.host, '0.0.0.0'); assert.equal(config.port, 10000); assert.equal(config.serveWeb, true);
  assert.deepEqual(config.origins, ['https://spark.onrender.com']);
  assert.equal(sessionCookie({ NODE_ENV: 'production' }).secure, true);
  assert.equal(sessionCookie({}).secure, false);
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production' }));
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production', PUBLIC_ORIGIN: 'http://spark.test' }));
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production', PUBLIC_ORIGIN: 'https://spark.test/', STORAGE_DRIVER: 'local' }));
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production', PUBLIC_ORIGIN: 'https://spark.test', STORAGE_DRIVER: 'local' }));
  assert.equal(runtimeConfig({}).host, '127.0.0.1');
});

test('local storage preserves byte contents, rejects traversal and survives a new adapter', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'secondspark-storage-'));
  try {
    const env = { STORAGE_DRIVER: 'local', LOCAL_UPLOAD_DIR: directory };
    const first = createStorage(env); await first.check(); await first.put('sample.txt', Buffer.from('private bytes'));
    assert.equal((await createStorage(env).get('sample.txt')).toString(), 'private bytes');
    await assert.rejects(first.put('sample.txt', Buffer.from('overwrite')));
    await assert.rejects(first.get('../secret'));
    await first.remove('sample.txt'); await first.remove('sample.txt');
    await assert.rejects(first.get('sample.txt'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Supabase private storage authenticates requests, preserves bytes and deletes by exact key', async () => {
  const objects = new Map<string, Buffer>(); const calls: { path: string; init: RequestInit }[] = [];
  const env = { STORAGE_DRIVER: 'supabase', SUPABASE_URL: 'https://project.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'server-test-key', SUPABASE_STORAGE_BUCKET: 'private' };
  const request = (async (url: string | URL | Request, init: RequestInit = {}) => {
    const path = new URL(String(url)).pathname; calls.push({ path, init });
    const headers = new Headers(init.headers); assert.equal(headers.get('apikey'), env.SUPABASE_SERVICE_ROLE_KEY);
    assert.equal(headers.get('authorization'), 'Bearer server-test-key'); assert.equal(init.redirect, 'error');
    if (path === '/storage/v1/bucket/private') return Response.json({ public: false });
    if (init.method === 'POST') { objects.set(path.split('/').pop()!, Buffer.from(init.body as Uint8Array)); return new Response(null, { status: 200 }); }
    if (init.method === 'DELETE') { for (const key of JSON.parse(init.body as string).prefixes) objects.delete(key); return Response.json([]); }
    const data = objects.get(path.split('/').pop()!); return data ? new Response(new Uint8Array(data)) : new Response(null, { status: 404 });
  }) as typeof fetch;
  const first = createStorage(env, request); await first.check();
  const bytes = Buffer.from([0, 255, 12, 8]); await first.put('file.png', bytes, 'image/png');
  assert.deepEqual(await createStorage(env, request).get('file.png'), bytes);
  assert.equal(calls[2].path, '/storage/v1/object/authenticated/private/file.png');
  await first.remove('file.png'); await assert.rejects(first.get('file.png'));
  await assert.rejects(first.get('../secret'));
});

test('cloud storage fails closed for public buckets, bad credentials, redirects and outages', async () => {
  const env = { STORAGE_DRIVER: 'supabase', SUPABASE_URL: 'https://project.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'secret' };
  const fake = (response: () => Promise<Response>) => response as typeof fetch;
  await assert.rejects(createStorage(env, fake(async () => Response.json({ public: true }))).check(), /PRIVATE/);
  await assert.rejects(createStorage(env, fake(async () => new Response(null, { status: 401 }))).check());
  await assert.rejects(createStorage(env, fake(async () => new Response(null, { status: 302 }))).put('file.txt', Buffer.from('x')));
  await assert.rejects(createStorage(env, fake(async () => { throw new Error('secret upstream response'); })).get('file.txt'), error => !String(error).includes('secret upstream'));
  assert.throws(() => createStorage({ ...env, SUPABASE_URL: 'http://unsafe.test' }));
  assert.throws(() => createStorage({ ...env, SUPABASE_SERVICE_ROLE_KEY: '' }));
  assert.throws(() => createStorage({ NODE_ENV: 'production', STORAGE_DRIVER: 'local' }));
});

test('modern Supabase secret keys use apikey without an invalid JWT bearer header', async () => {
  const env = { STORAGE_DRIVER: 'supabase', SUPABASE_URL: 'https://project.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_fixture' };
  const request = (async (_url, init) => {
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('apikey'), 'sb_secret_fixture');
    assert.equal(headers.has('authorization'), false);
    return Response.json({ public: false });
  }) as typeof fetch;
  await createStorage(env, request).check();
  assert.throws(() => createStorage({ ...env, SUPABASE_SECRET_KEY: 'sb_publishable_wrong' }));
});
