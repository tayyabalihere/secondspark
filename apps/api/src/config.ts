import type { CookieOptions } from 'express';

type Environment = Record<string, string | undefined>;
export function runtimeConfig(env: Environment = process.env) {
  const production = env.NODE_ENV === 'production';
  const origins = (env.PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || '').split(',').filter(Boolean).map(value => {
    const url = new URL(value.trim());
    if (url.origin !== value.trim() || (production && url.protocol !== 'https:') || !['http:', 'https:'].includes(url.protocol)) throw new Error('PUBLIC_ORIGIN must contain exact origins (HTTPS in production), without trailing slashes.');
    return url.origin;
  });
  if (production && !origins.length) throw new Error('Set PUBLIC_ORIGIN or RENDER_EXTERNAL_URL for production.');
  if (!production) origins.push('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000', 'http://127.0.0.1:3000');
  const storageDriver = env.STORAGE_DRIVER || (production ? 'supabase' : 'local');
  if (!['local', 'supabase'].includes(storageDriver) || (production && storageDriver !== 'supabase')) throw new Error('Production requires STORAGE_DRIVER=supabase; local uploads are not persistent on Render Free.');
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  return { production, origins: [...new Set(origins)], storageDriver, port, host: env.HOST || (production ? '0.0.0.0' : '127.0.0.1'), serveWeb: production || env.SERVE_WEB === 'true' };
}

export function sessionCookie(env: Environment = process.env): CookieOptions {
  return { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'strict', maxAge: 86400000, path: '/api' };
}
