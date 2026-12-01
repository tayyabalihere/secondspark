import { z } from 'zod';
export const portfolioUrlInput = z.string().trim().max(2048).refine(value => {
  if (!value) return true;
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password; }
  catch { return false; }
}, 'Enter a valid http:// or https:// portfolio URL without embedded credentials.').default('');
export const strings = z.array(z.string().trim().min(1).max(60)).max(20).transform(s => [...new Set(s)]);
export const workItems = z.array(z.string().trim().min(1).max(250)).max(50);
export const date = z.string().datetime().nullable();
export const revivalFields = z.object({
  abandonmentReason: z.string().trim().max(1500).default(''),
  blockers: workItems.default([]), revivalGoal: z.string().trim().max(1500).default(''),
  repositoryUrl: portfolioUrlInput, demoUrl: portfolioUrlInput, videoUrl: portfolioUrlInput,
});
export const projectInput = z.object({ title: z.string().trim().min(5).max(100), description: z.string().trim().min(30).max(5000), category: z.string().trim().min(1).max(60), technologies: strings.refine(s => s.length > 0), progress: z.number().int().min(0).max(99), capacity: z.number().int().min(2).max(20), requiredSkills: strings.default([]), completedWork: workItems.default([]), remainingWork: workItems.default([]), difficulty: z.enum(['Beginner','Intermediate','Advanced']).default('Intermediate'), visibility: z.enum(['PUBLIC','PRIVATE','UNLISTED']).default('PUBLIC'), agreementText: z.string().trim().max(4000).default('') }).merge(revivalFields);
export const taskInput = z.object({ title: z.string().trim().min(3).max(200), description: z.string().max(2000).default(''), dueAt: date.optional(), assigneeId: z.string().nullable().optional(), milestoneId: z.string().nullable().optional() });
export const milestoneInput = z.object({ title: z.string().trim().min(3).max(150), description: z.string().max(2000).default(''), dueAt: date.optional() });
