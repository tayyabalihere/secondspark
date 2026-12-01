import { Body, Controller, Get, Post, Patch, Param, Req, Res, UseGuards, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import { z } from 'zod';
import { basename, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { db, publicUser } from './data';
import { Auth, AuthRequest, access, admin, activity, editable } from './access';
import { storage } from './storage';
@Controller('api')
@UseGuards(Auth)
export class Community {
  @Get('favorites') async favorites(@Req() req: AuthRequest) { return (await db.favorite.findMany({ where: { userId: req.user.id }, select: { projectId: true } })).map(f => f.projectId); }
  @Post('projects/:id/favorite') async favorite(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const { saved } = z.object({ saved: z.boolean() }).parse(body); await access(projectId, req);
    if (saved) await db.favorite.upsert({ where: { userId_projectId: { userId: req.user.id, projectId } }, update: {}, create: { userId: req.user.id, projectId } });
    else await db.favorite.deleteMany({ where: { userId: req.user.id, projectId } }); return { saved };
  }
  @Get('matches') async matches(@Req() req: AuthRequest) {
    const user = await db.user.findUniqueOrThrow({ where: { id: req.user.id } });
    const skills = new Set(user.skills.map(s => s.toLowerCase()));
    const projects = await db.project.findMany({ where: { recruiting: true, moderated: false, visibility: { not: 'UNLISTED' }, status: { in: ['PUBLISHED','ACTIVE'] }, members: { none: { userId: req.user.id } } }, include: { _count: { select: { members: true } } } });
    return projects.filter(p => p._count.members < p.capacity).map(p => {
      const required = p.requiredSkills.length ? p.requiredSkills : p.technologies;
      const matched = required.filter(s => skills.has(s.toLowerCase()));
      return { projectId: p.id, matched, score: required.length ? Math.round(matched.length / required.length * 100) : 0 };
    }).filter(p => p.score > 0).sort((a,b) => b.score - a.score);
  }
  @Get('projects/:id/contributors') async contributors(@Param('id') id: string, @Req() req: AuthRequest) {
    const p = await access(id, req, 'owner');
    const required = p.requiredSkills.length ? p.requiredSkills : p.technologies;
    const users = await db.user.findMany({ where: { role: {in:['STUDENT','FOUNDER']}, suspended: false, memberships: { none: { projectId: id } } }, select: publicUser });
    return users.map(user => { const matched = required.filter(s => user.skills.some(v => v.toLowerCase() === s.toLowerCase())); return { ...user, matched, score: required.length ? Math.round(matched.length / required.length * 100) : 0 }; }).filter(u => u.score > 0).sort((a,b) => b.score - a.score).slice(0,10);
  }
  @Get('portfolio/:id') async portfolio(@Param('id') id: string) {
    const user = await db.user.findUnique({ where: { id }, select: publicUser }); if (!user) throw new NotFoundException('Student not found.');
    const memberships = await db.membership.findMany({ where: { userId: id, project: { visibility: 'PUBLIC', moderated: false, status: { notIn: ['DRAFT','ARCHIVED'] } } }, include: { project: { select: { id: true, title: true, status: true, technologies: true, tasks: { where: { assigneeId: id, status: 'DONE' }, select: { id: true } } } } } });
    return { user, projects: memberships.map(m => ({ id: m.project.id, title: m.project.title, role: m.role, status: m.project.status, technologies: m.project.technologies, completedTasks: m.project.tasks.length })) };
  }
  @Patch('projects/:id/members/:userId') async member(@Param('id') id: string, @Param('userId') userId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const { role, remove } = z.object({ role: z.enum(['CONTRIBUTOR','MAINTAINER','VIEWER']).optional(), remove: z.boolean().optional() }).parse(body);
    return db.$transaction(async tx => {
      const p = await access(id, req, 'owner', tx); editable(p.status);
      if (userId === p.ownerId) throw new BadRequestException('The original owner cannot be removed or reassigned.');
      if (!p.members.some(m => m.userId === userId)) throw new NotFoundException('Team member not found.');
      if (remove || role === 'VIEWER') await tx.task.updateMany({ where: { projectId: id, assigneeId: userId }, data: { assigneeId: null } });
      if (remove) {
        await tx.membership.delete({ where: { projectId_userId: { projectId: id, userId } } });
        await tx.collaborationRequest.updateMany({ where: { projectId: id, userId, status: 'ACCEPTED' }, data: { status: 'REMOVED' } });
      } else if (role) await tx.membership.update({ where: { projectId_userId: { projectId: id, userId } }, data: { role } });
      else throw new BadRequestException('Choose a role or remove the member.');
      await activity(id, req.user.id, remove ? 'Removed a team member; their tasks are now unassigned' : `Changed a member role to ${role}`, tx);
      await tx.notification.create({ data: { userId, message: remove ? `You were removed from ${p.title}.` : `Your role in ${p.title} is now ${role}.` } }); return { success: true };
    }, { isolationLevel: 'Serializable' });
  }
  @Post('projects/:id/comments') async comment(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const { text } = z.object({ text: z.string().trim().min(1).max(2000) }).parse(body);
    const p = await access(projectId, req, 'member'); editable(p.status);
    if (p.moderated || p.members.find(m => m.userId === req.user.id)?.role === 'VIEWER') throw new ForbiddenException('Only contributing team members can post messages.');
    return db.comment.create({ data: { projectId, userId: req.user.id, text } });
  }
  @Post('projects/:id/attachments') async upload(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const p = await access(projectId, req, 'member'); editable(p.status);
    if (p.moderated || p.members.find(m => m.userId === req.user.id)?.role === 'VIEWER') throw new ForbiddenException('Upload permission required.');
    const input = z.object({ filename: z.string().min(1).max(180), base64: z.string().max(2800000).regex(/^[A-Za-z0-9+/]*={0,2}$/) }).parse(body);
    const filename = basename(input.filename.replace(/\\/g, '/')); const ext = extname(filename).toLowerCase();
    if (!['.txt','.md','.pdf','.png','.jpg','.jpeg','.zip'].includes(ext)) throw new BadRequestException('Allowed files: TXT, MD, PDF, PNG, JPG and ZIP (up to 2 MB).');
    const bytes = Buffer.from(input.base64, 'base64');
    if (!bytes.length || bytes.length > 2 * 1024 * 1024 || bytes.toString('base64') !== input.base64) throw new BadRequestException('Invalid file or file exceeds 2 MB.');
    const storedName = `${randomUUID()}${ext}`;
    await storage().put(storedName, bytes);
    try { return await db.$transaction(async tx => { const attachment = await tx.attachment.create({ data: { projectId, uploadedBy: req.user.id, filename, storedName, size: bytes.length } }); await activity(projectId, req.user.id, `Uploaded resource: ${filename}`, tx); return attachment; }); }
    catch (error) { await storage().remove(storedName).catch(() => {}); throw error; }
  }
  @Get('attachments/:id') async download(@Param('id') id: string, @Req() req: AuthRequest, @Res() res: Response) {
    const file = await db.attachment.findUnique({ where: { id } }); if (!file) throw new NotFoundException('File not found.');
    await access(file.projectId, req, req.user.role === 'ADMIN' ? 'view' : 'member');
    res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
    res.send(await storage().get(file.storedName));
  }
  @Post('projects/:id/reports') async report(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const { reason } = z.object({ reason: z.string().trim().min(15).max(2000) }).parse(body); await access(projectId, req);
    if (await db.projectReport.findFirst({ where: { projectId, userId: req.user.id, status: 'OPEN' } })) throw new BadRequestException('You already have an open report for this project.');
    return db.projectReport.create({ data: { projectId, userId: req.user.id, reason } });
  }
  @Get('reports/mine') reports(@Req() req: AuthRequest) { return db.projectReport.findMany({ where: { userId: req.user.id }, include: { project: { select: { title: true } } }, orderBy: { createdAt: 'desc' } }); }
  @Get('admin') async dashboard(@Req() req: AuthRequest) {
    admin(req);
    const [users, projects, reports, categories, settings, activities] = await Promise.all([
      db.user.findMany({ select: { ...publicUser, email: true, role: true, suspended: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      db.project.findMany({ select: { id: true, title: true, status: true, moderated: true, owner: { select: { name: true } } }, orderBy: { createdAt: 'desc' } }),
      db.projectReport.findMany({ include: { project: { select: { title: true } }, user: { select: { name: true } } }, orderBy: { createdAt: 'desc' } }),
      db.category.findMany({ orderBy: { name: 'asc' } }), db.setting.findMany(),
      db.activity.findMany({ include: { user: { select: { name: true } }, project: { select: { title: true } } }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]); return { users, projects, reports, categories, settings, activities };
  }
  @Patch('admin/users/:id') async suspend(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    admin(req); const { suspended } = z.object({ suspended: z.boolean() }).parse(body);
    const user = await db.user.findUnique({ where: { id } }); if (!user) throw new NotFoundException('User not found.');
    if (user.role === 'ADMIN') throw new BadRequestException('Administrator accounts cannot be suspended here.');
    await db.$transaction([db.user.update({ where: { id }, data: { suspended } }), db.session.deleteMany({ where: { userId: id } })]); return { success: true };
  }
  @Patch('admin/projects/:id') async moderate(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    admin(req); const { moderated } = z.object({ moderated: z.boolean() }).parse(body);
    const p = await access(id, req);
    return db.$transaction(async tx => { const project = await tx.project.update({ where: { id }, data: { moderated, ...(moderated ? { recruiting: false } : {}) } }); await activity(id, req.user.id, moderated ? 'Administrator hid this project' : 'Administrator restored this project', tx); await tx.notification.create({ data: { userId: p.ownerId, message: `Administrator ${moderated ? 'hid' : 'restored'} your project: ${p.title}.` } }); return project; });
  }
  @Patch('admin/reports/:id') async resolveReport(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    admin(req); const input = z.object({ status: z.enum(['RESOLVED','DISMISSED']), resolution: z.string().trim().min(5).max(1000) }).parse(body);
    const report = await db.projectReport.findUnique({ where: { id } }); if (!report) throw new NotFoundException('Report not found.');
    return db.$transaction(async tx => { const r = await tx.projectReport.update({ where: { id }, data: input }); await tx.notification.create({ data: { userId: r.userId, message: `Your report was ${input.status.toLowerCase()}: ${input.resolution}` } }); return r; });
  }
  @Post('admin/categories') async category(@Body() body: unknown, @Req() req: AuthRequest) {
    admin(req); const { name, active } = z.object({ name: z.string().trim().min(2).max(60), active: z.boolean().default(true) }).parse(body);
    return db.category.upsert({ where: { name }, update: { active }, create: { name, active } });
  }
  @Patch('admin/settings') async settings(@Body() body: unknown, @Req() req: AuthRequest) {
    admin(req); const { registrationOpen } = z.object({ registrationOpen: z.boolean() }).parse(body);
    return db.setting.upsert({ where: { key: 'registrationOpen' }, update: { value: String(registrationOpen) }, create: { key: 'registrationOpen', value: String(registrationOpen) } });
  }
}
