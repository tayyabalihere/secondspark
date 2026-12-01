import 'reflect-metadata';
import 'dotenv/config';
import { Module, Catch, ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { Request, Response, json, static as staticFiles } from 'express';
import { existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { ZodError } from 'zod';
import { Api } from './api';
import { Community } from './community';
import { Discovery } from './discovery';
import { Chat } from './chat';
import { Auth } from './access';
import { db } from './data';
import { refreshReminders } from './reminders';
import { runtimeConfig } from './config';
import { storage } from './storage';
@Catch()
class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;
    if (error instanceof ZodError) return res.status(400).json({ message: error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') });
    if (error instanceof HttpException) return res.status(error.getStatus()).json({ message: error.message });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (['P2002','P2034'].includes(error.code)) return res.status(409).json({ message: 'Conflicting record or simultaneous update. Refresh and try again.' });
      if (error.code === 'P2025') return res.status(404).json({ message: 'Record not found.' });
    }
    console.error(error instanceof Error ? error.message : error);
    return res.status(503).json({ message: 'Service unavailable. Check the database and API terminal.' });
  }
}
@Module({ controllers: [Api, Community, Discovery, Chat], providers: [Auth] })
class AppModule {}
async function bootstrap() {
  const config = runtimeConfig();
  if (config.production && !process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  await storage().check();
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  // Trust only Render's immediate proxy; never trust arbitrary X-Forwarded-For chains.
  if (config.production) app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.use(json({ limit: '3mb' }));
  app.useGlobalFilters(new Errors());
  const attempts = new Map<string, { count: number; expires: number }>();
  app.use((req: Request, res: Response, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
      if ((req.headers.origin && !config.origins.includes(req.headers.origin)) || req.headers['sec-fetch-site'] === 'cross-site') return res.status(403).json({ message: 'Origin not allowed.' });
      if (config.production && req.headers.cookie && !req.headers.origin) return res.status(403).json({ message: 'Origin required for session changes.' });
    }
    if (req.path.startsWith('/api/auth/') && req.method === 'POST') {
      const key = req.ip || 'local'; const now = Date.now();
      for (const [ip, value] of attempts) if (value.expires < now) attempts.delete(ip);
      let entry = attempts.get(key);
      if (!entry || entry.expires < now) { entry = { count: 0, expires: now + 60000 }; attempts.set(key, entry); }
      if (++entry.count > 60) return res.status(429).json({ message: 'Too many authentication attempts. Wait one minute.' });
    }
    next();
  });
  if (config.serveWeb) {
    const directory = resolve(__dirname, '../../web/dist');
    if (!existsSync(resolve(directory, 'index.html'))) throw new Error('Frontend build missing. Run npm run build.');
    const serve = staticFiles(directory, { index: false, dotfiles: 'deny' });
    app.use((req: Request, res: Response, next: () => void) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) return next();
      if (!['GET', 'HEAD'].includes(req.method)) return res.status(404).end();
      if (req.path.split('/').some(part => part.startsWith('.') || /%2e/i.test(part))) return res.status(404).end();
      serve(req, res, () => {
        if (extname(req.path) || req.path.startsWith('/assets/')) return res.status(404).end();
        res.sendFile(resolve(directory, 'index.html'));
      });
    });
  }
  await app.listen(config.port, config.host);
  refreshReminders().catch(e => console.error('Reminder check failed:', e.message));
  const reminders = setInterval(() => refreshReminders().catch(e => console.error('Reminder check failed:', e.message)), 60000);
  reminders.unref();
  const close = async () => { clearInterval(reminders); await app.close(); await db.$disconnect(); process.exit(0); };
  process.once('SIGTERM', close); process.once('SIGINT', close);
}
bootstrap().catch(error => { console.error(error); process.exit(1); });
