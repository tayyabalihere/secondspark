import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/rules';
const db = new PrismaClient();
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed is disabled in production. Use cloud:start to initialize an administrator.');
  for (const name of ['Web Development','Mobile App','AI & Data','Other']) await db.category.upsert({ where: { name }, update: {}, create: { name } });
  await db.setting.upsert({ where: { key: 'registrationOpen' }, update: {}, create: { key: 'registrationOpen', value: 'true' } });
  await db.user.upsert({ where: { email: 'admin@secondspark.local' }, update: {}, create: { name: 'Platform Administrator', email: 'admin@secondspark.local', passwordHash: hashPassword('Admin123!'), skills: [], role: 'ADMIN' } });
  const owner = await db.user.upsert({ where: { email: 'ali@secondspark.local' }, update: {}, create: { name: 'Ali Hassan', email: 'ali@secondspark.local', passwordHash: hashPassword('Spark123!'), skills: ['React', 'TypeScript'], university: 'Demo University', role:'FOUNDER' } });
  await db.user.upsert({ where: { email: 'ahmed@secondspark.local' }, update: {}, create: { name: 'Ahmed Khan', email: 'ahmed@secondspark.local', passwordHash: hashPassword('Spark123!'), skills: ['Node.js', 'PostgreSQL'], university: 'Demo University' } });
  const examples = [
    { id: 'demo-campus', title: 'CampusConnect', category: 'Web Development', description: 'A central place for university events, societies and student registrations. The event pages are ready; help us finish registration, attendance tracking and the organizer dashboard.', technologies: ['React', 'Node.js', 'PostgreSQL'], progress: 40 },
    { id: 'demo-leaf', title: 'LeafLens', category: 'AI & Data', description: 'Help students and gardeners identify plant health problems from leaf images. The initial dataset is collected; we need contributors for the model evaluation and a friendly web interface.', technologies: ['Python', 'TensorFlow', 'React'], progress: 25 },
    { id: 'demo-study', title: 'StudyCircle', category: 'Mobile App', description: 'A study partner finder for students preparing for the same courses. Continue the prototype by building study groups, session scheduling and accessible mobile screens.', technologies: ['React Native', 'TypeScript'], progress: 65 }
  ];
  for (const p of examples) await db.project.upsert({ where: { id: p.id }, update: {}, create: { ...p, ownerId: owner.id, capacity: 4, members: { create: { userId: owner.id, role: 'OWNER' } } } });
  console.log('Demo data ready. Ali and Ahmed accounts: password Spark123!');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
