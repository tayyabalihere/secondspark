import { PrismaClient } from '@prisma/client';
export const db = new PrismaClient();
export const safeUser = { id: true, name: true, email: true, skills: true, university: true, portfolioUrl: true, role: true, bio: true, suspended: true } as const;
export const publicUser = { id: true, name: true, skills: true, university: true, bio: true, portfolioUrl: true, role: true } as const;
