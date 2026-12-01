import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from './rules';

// Production initializer is separate from the local demo seed: no known passwords or demo projects.
async function initialize() {
  const db = new PrismaClient();
  try {
    const email = process.env.INIT_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.INIT_ADMIN_PASSWORD;
    const existingAdmin = await db.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
    if (!existingAdmin) {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || password.length > 128 || /^(REPLACE_WITH|CHOOSE_|YOUR_)/.test(password)) throw new Error('First deployment requires INIT_ADMIN_EMAIL and a unique INIT_ADMIN_PASSWORD (12-128 characters).');
      if (await db.user.findUnique({ where: { email } })) throw new Error('Initial administrator email already belongs to another account.');
      await db.user.create({ data: { email, name: 'Platform Administrator', role: 'ADMIN', passwordHash: hashPassword(password), skills: [] } });
    }
    for (const name of ['Web Development', 'Mobile App', 'AI & Data', 'Other']) await db.category.upsert({ where: { name }, update: {}, create: { name } });
    await db.setting.upsert({ where: { key: 'registrationOpen' }, update: {}, create: { key: 'registrationOpen', value: 'true' } });
    console.log('Cloud database initialized; existing accounts and passwords preserved.');
  } finally { await db.$disconnect(); }
}
initialize().catch(() => { console.error('Cloud initialization failed. Check database access and initial administrator configuration; no demo seed is run.'); process.exitCode = 1; });
