import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { db } from './data';
export type AuthRequest = Request & { user: { id: string; role: string } };
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const cookie = (req: Request) => (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('secondspark='))?.slice(12);
@Injectable()
export class Auth implements CanActivate {
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = cookie(req);
    const session = token ? await db.session.findUnique({ where: { id: digest(token) }, include: { user: true } }) : null;
    if (!session || session.expiresAt < new Date()) throw new UnauthorizedException('Please log in.');
    if (session.user.suspended) throw new ForbiddenException('This account is suspended or deactivated. Contact the local administrator.');
    req.user = { id: session.user.id, role: session.user.role }; return true;
  }
}
export function admin(req: AuthRequest) { if (req.user.role !== 'ADMIN') throw new ForbiddenException('Administrator access required.'); }
export async function access(projectId: string, req: AuthRequest, mode: 'view' | 'member' | 'manage' | 'owner' = 'view', client: Prisma.TransactionClient = db) {
  const p = await client.project.findUnique({ where: { id: projectId }, include: { members: { include: { user: { select: { id: true, name: true } } } } } });
  if (!p) throw new NotFoundException('Project not found.');
  const membership = p.members.find(m => m.userId === req.user.id);
  const owner = p.ownerId === req.user.id;
  if (mode === 'owner' && !owner) throw new ForbiddenException('Only the project owner can do this.');
  if (mode === 'manage' && !owner && membership?.role !== 'MAINTAINER') throw new ForbiddenException('Owner or maintainer access required.');
  if (mode === 'member' && !membership) throw new ForbiddenException('Team membership required.');
  if (mode === 'view' && !membership && req.user.role !== 'ADMIN' && (p.moderated || ['DRAFT','ARCHIVED'].includes(p.status))) throw new NotFoundException('Project not available.');
  return p;
}
export function editable(status: string) { if (!['ACTIVE','PUBLISHED','DRAFT','ON_HOLD'].includes(status)) throw new BadRequestException('Reopen the project before modifying its work.'); }
export async function activity(projectId: string, userId: string, action: string, client: Prisma.TransactionClient = db) {
  return client.activity.create({ data: { projectId, userId, action } });
}
export async function notifyTeam(projectId: string, message: string, except: string, client: Prisma.TransactionClient = db) {
  const members = await client.membership.findMany({ where: { projectId, userId: { not: except } } });
  if (members.length) await client.notification.createMany({ data: members.map(m => ({ userId: m.userId, message })) });
}
