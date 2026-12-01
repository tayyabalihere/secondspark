import { db } from './data';
// Runs while this offline app is open; missed reminders catch up on next start.
let running = false;
export async function refreshReminders() {
  if (running) return;
  running = true;
  try {
    const now = new Date(); const soon = new Date(now.getTime() + 86400000);
    const tasks = await db.task.findMany({ where: { dueAt: { lte: soon }, status: { not: 'DONE' }, assigneeId: { not: null }, project: { status: 'ACTIVE', moderated: false } } });
    for (const t of tasks) {
      const stage = t.dueAt! < now ? 'overdue' : 'due soon';
      const key = `task:${t.id}:${t.dueAt!.toISOString()}:${stage}:${t.assigneeId}`;
      await db.notification.upsert({ where: { dedupeKey: key }, update: {}, create: { userId: t.assigneeId!, dedupeKey: key, message: `Task ${stage}: ${t.title}.` } });
    }
    const milestones = await db.milestone.findMany({ where: { dueAt: { lte: soon }, status: 'TODO', project: { status: 'ACTIVE', moderated: false } }, include: { project: true } });
    for (const m of milestones) {
      const stage = m.dueAt! < now ? 'overdue' : 'due soon';
      const key = `milestone:${m.id}:${m.dueAt!.toISOString()}:${stage}`;
      await db.notification.upsert({ where: { dedupeKey: key }, update: {}, create: { userId: m.project.ownerId, dedupeKey: key, message: `Milestone ${stage}: ${m.title} (${m.project.title}).` } });
    }
  } finally { running = false; }
}
