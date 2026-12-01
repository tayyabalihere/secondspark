import { Body, Controller, Get, Post, Patch, Param, Req, Res, UseGuards, UnauthorizedException, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { db, safeUser, publicUser } from './data';
import { Auth, AuthRequest, access, admin, activity, cookie, digest, editable, notifyTeam } from './access';
import { projectInput, strings, taskInput, milestoneInput, portfolioUrlInput } from './inputs';
import { hashPassword, verifyPassword, canRecruit } from './rules';
import { refreshReminders } from './reminders';
import { sessionCookie } from './config';
import { storage } from './storage';
import { listedProjects, projectPreview, visibleStory } from './discovery';
async function signIn(userId: string, res: Response) {
  const token = randomBytes(32).toString('hex');
  await db.session.create({ data: { id: digest(token), userId, expiresAt: new Date(Date.now() + 86400000) } });
  res.cookie('secondspark', token, sessionCookie());
  return db.user.findUnique({ where: { id: userId }, select: safeUser });
}
const transitions: Record<string, string[]> = {
  DRAFT: ['PUBLISHED','ACTIVE','CANCELLED'], PUBLISHED: ['ACTIVE','ON_HOLD','CANCELLED'],
  ACTIVE: ['ON_HOLD','COMPLETED','CANCELLED'], ON_HOLD: ['ACTIVE','CANCELLED'],
  COMPLETED: ['ARCHIVED'], CANCELLED: ['ON_HOLD','ARCHIVED'], ARCHIVED: ['ON_HOLD'],
};
@Controller('api')
export class Api {
  @Get('health') health() { return { status: 'ok', name: 'SecondSpark API' }; }
  @Get('ready') async ready() { await db.$queryRaw`SELECT 1`; await storage().check(); return { status: 'ready' }; }
  @Get('categories') categories() { return db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' } }); }
  @Post('auth/register') async register(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    if ((await db.setting.findUnique({ where: { key: 'registrationOpen' } }))?.value === 'false') throw new ForbiddenException('Registration is currently closed by the administrator.');
    const input = z.object({ name: z.string().trim().min(2).max(80), email: z.string().email().max(200).transform(s => s.toLowerCase()), password: z.string().min(8).max(128), university: z.string().trim().max(100).default(''), portfolioUrl: portfolioUrlInput, skills: strings.default([]), role:z.enum(['STUDENT','FOUNDER']).default('STUDENT') }).parse(body);
    const { password, ...data } = input;
    const user = await db.user.create({ data: { ...data, passwordHash: hashPassword(password) } });
    return signIn(user.id, res);
  }
  @Post('auth/login') async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const input = z.object({ email: z.string().email().transform(s => s.toLowerCase()), password: z.string().min(1).max(128) }).parse(body);
    const user = await db.user.findUnique({ where: { email: input.email } });
    if (!user || !verifyPassword(input.password, user.passwordHash)) throw new UnauthorizedException('Email or password is incorrect.');
    if (user.suspended) throw new ForbiddenException('This account is suspended or deactivated. Contact the administrator.');
    return signIn(user.id, res);
  }
  @Post('auth/logout') async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = cookie(req); if (token) await db.session.deleteMany({ where: { id: digest(token) } });
    const { maxAge, ...options } = sessionCookie();
    res.clearCookie('secondspark', options); return { success: true };
  }
  @Get('auth/me') @UseGuards(Auth) me(@Req() req: AuthRequest) { return db.user.findUnique({ where: { id: req.user.id }, select: safeUser }); }
  @Patch('profile') @UseGuards(Auth) async profile(@Body() body: unknown, @Req() req: AuthRequest) {
    const data = z.object({ name: z.string().trim().min(2).max(80), university: z.string().trim().max(100), bio: z.string().trim().max(1000), skills: strings, portfolioUrl: portfolioUrlInput.optional(), role:z.enum(['STUDENT','FOUNDER']).optional() }).parse(body);
    return db.$transaction(async tx=>{
      if(data.role && req.user.role==='ADMIN')throw new BadRequestException('Administrator account type cannot be changed here.');
      if(data.role==='STUDENT' && await tx.project.count({where:{ownerId:req.user.id}}))throw new BadRequestException('Project owners use the Startup Founder account type. You can still contribute to other projects.');
      return tx.user.update({ where: { id: req.user.id }, data, select: safeUser });
    },{isolationLevel:'Serializable'});
  }
  @Post('profile/recovery-key') @UseGuards(Auth) async recovery(@Body() body: unknown, @Req() req: AuthRequest) {
    const { password } = z.object({ password: z.string().min(1).max(128) }).parse(body);
    const user = await db.user.findUniqueOrThrow({ where: { id: req.user.id } });
    if (!verifyPassword(password, user.passwordHash)) throw new UnauthorizedException('Current password is incorrect.');
    const key = randomBytes(24).toString('hex');
    await db.user.update({ where: { id: req.user.id }, data: { recoveryHash: digest(key) } });
    return { key };
  }
  @Post('auth/recover') async recover(@Body() body: unknown) {
    const input = z.object({ email: z.string().email().transform(s => s.toLowerCase()), key: z.string().min(20).max(100), password: z.string().min(8).max(128) }).parse(body);
    return db.$transaction(async tx => {
      const user = await tx.user.findUnique({ where: { email: input.email } });
      if (!user || user.suspended || user.recoveryHash !== digest(input.key)) throw new UnauthorizedException('Email or recovery key is invalid.');
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(input.password), recoveryHash: null } });
      await tx.session.deleteMany({ where: { userId: user.id } }); return { success: true };
    }, { isolationLevel: 'Serializable' });
  }
  @Post('profile/password') @UseGuards(Auth) async password(@Body() body: unknown, @Req() req: AuthRequest) {
    const input = z.object({ currentPassword: z.string().min(1).max(128), password: z.string().min(8).max(128) }).parse(body);
    const user = await db.user.findUniqueOrThrow({ where: { id: req.user.id } });
    if (!verifyPassword(input.currentPassword, user.passwordHash)) throw new UnauthorizedException('Current password is incorrect.');
    await db.$transaction([db.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(input.password), recoveryHash: null } }), db.session.deleteMany({ where: { userId: user.id } })]);
    return { success: true };
  }
  @Post('profile/deactivate') @UseGuards(Auth) async deactivate(@Body() body: unknown, @Req() req: AuthRequest) {
    const { password } = z.object({ password: z.string().min(1).max(128), confirmation: z.literal('DEACTIVATE') }).parse(body);
    if (req.user.role === 'ADMIN') throw new BadRequestException('Administrators cannot deactivate their own account.');
    const user = await db.user.findUniqueOrThrow({ where: { id: req.user.id } });
    if (!verifyPassword(password, user.passwordHash)) throw new UnauthorizedException('Current password is incorrect.');
    await db.$transaction([db.user.update({ where: { id: user.id }, data: { suspended: true } }), db.session.deleteMany({ where: { userId: user.id } })]); return { success: true };
  }
  @Get('projects') async projects() {
    return (await db.project.findMany({ where: listedProjects, include: projectPreview, orderBy: { createdAt: 'desc' } })).map(p=>visibleStory(p));
  }
  @Get('workspace') @UseGuards(Auth) async workspace(@Req() req: AuthRequest) { return (await db.membership.findMany({ where: { userId: req.user.id }, select: { projectId: true } })).map(m => m.projectId); }
  @Get('workspace/projects') @UseGuards(Auth) async workspaceProjects(@Req() req: AuthRequest) {
    return (await db.project.findMany({ where: { members: { some: { userId: req.user.id } } }, include: projectPreview, orderBy: { updatedAt: 'desc' } })).map(p=>visibleStory(p,p.ownerId===req.user.id));
  }
  @Get('projects/:id') @UseGuards(Auth) async project(@Param('id') id: string, @Req() req: AuthRequest) {
    const p = await access(id, req);
    const member = p.members.some(m => m.userId === req.user.id);
    const privileged = member || req.user.role === 'ADMIN';
    const [tasks, milestones, requests, activities, comments, attachments, owner] = await Promise.all([
      privileged ? db.task.findMany({ where: { projectId: id }, include: { assignee: { select: { name: true } } }, orderBy: { createdAt: 'asc' } }) : [],
      privileged ? db.milestone.findMany({ where: { projectId: id }, include: { tasks: { select: { id: true, status: true } } }, orderBy: { createdAt: 'asc' } }) : [],
      db.collaborationRequest.findMany({ where: { projectId: id, ...(p.ownerId === req.user.id || req.user.role === 'ADMIN' ? {} : { userId: req.user.id }) }, include: { user: { select: publicUser } }, orderBy: { createdAt: 'desc' } }),
      privileged ? db.activity.findMany({ where: { projectId: id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 50 }) : [],
      privileged ? db.comment.findMany({ where: { projectId: id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: 'asc' }, take: 100 }) : [],
      privileged ? db.attachment.findMany({ where: { projectId: id }, orderBy: { createdAt: 'desc' } }) : [],
      db.user.findUnique({ where: { id: p.ownerId }, select: publicUser }),
    ]);
    const images = await db.projectImage.findMany({ where: { projectId:id }, select: { id:true,caption:true,filename:true }, orderBy:{createdAt:'asc'} });
    return { ...visibleStory(p,p.ownerId===req.user.id), owner, tasks, milestones, requests, activities, comments, attachments, images, isMember: member };
  }
  @Post('projects') @UseGuards(Auth) async create(@Body() body: unknown, @Req() req: AuthRequest) {
    const input = projectInput.extend({ status: z.enum(['DRAFT','PUBLISHED','ACTIVE']).default('ACTIVE') }).parse(body);
    if (!(await db.category.findUnique({ where: { name: input.category } }))?.active) throw new BadRequestException('Choose an active project category.');
    return db.$transaction(async tx=>{
      await tx.user.updateMany({where:{id:req.user.id,role:'STUDENT'},data:{role:'FOUNDER'}});
      return tx.project.create({ data: { ...input, ownerId: req.user.id, recruiting: input.status !== 'DRAFT', members: { create: { userId: req.user.id, role: 'OWNER' } }, activities: { create: { userId: req.user.id, action: 'Created the project' } } } });
    },{isolationLevel:'Serializable'});
  }
  @Patch('projects/:id') @UseGuards(Auth) async update(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const input = projectInput.partial().extend({ status: z.enum(['DRAFT','PUBLISHED','ACTIVE','ON_HOLD','COMPLETED','CANCELLED','ARCHIVED']).optional(), recruiting: z.boolean().optional() }).parse(body);
    return db.$transaction(async tx => {
      const p = await access(id, req, 'owner', tx);
      if (p.moderated) throw new ForbiddenException('The administrator has hidden this project. Resolve its report first.');
      if (input.capacity !== undefined && input.capacity < p.members.length) throw new BadRequestException('Capacity cannot be below current team size.');
      if (input.category && input.category !== p.category && !(await tx.category.findUnique({ where: { name: input.category } }))?.active) throw new BadRequestException('Choose an active category.');
      if (input.status && input.status !== p.status && !transitions[p.status]?.includes(input.status)) throw new BadRequestException(`Cannot move from ${p.status} to ${input.status}.`);
      if (p.status === 'ARCHIVED' && Object.keys(input).some(k => k !== 'status')) throw new BadRequestException('Restore the archived project before editing it.');
      const agreementChanged = input.agreementText !== undefined && input.agreementText !== p.agreementText;
      if (agreementChanged && p.members.length > 1) throw new BadRequestException('Contribution terms cannot change after collaborators join.');
      const target = input.status || p.status;
      if (target === 'COMPLETED') {
        if (await tx.task.count({ where: { projectId: id, status: { not: 'DONE' } } }) || await tx.milestone.count({ where: { projectId: id, status: { not: 'DONE' } } })) throw new BadRequestException('Finish all tasks and milestones before completing the project.');
      }
      if (input.recruiting && !['ACTIVE','PUBLISHED'].includes(target)) throw new BadRequestException('Only published or active projects can recruit.');
      if (agreementChanged) await tx.collaborationRequest.updateMany({ where: { projectId: id, status: 'PENDING' }, data: { status: 'WITHDRAWN' } });
      const updated = await tx.project.update({ where: { id }, data: { ...input, ...(agreementChanged ? { agreementVersion: { increment: 1 } } : {}), ...(!['ACTIVE','PUBLISHED'].includes(target) ? { recruiting: false } : {}), ...(target === 'COMPLETED' ? { progress: 100, completedWork: [...new Set([...(input.completedWork || p.completedWork), ...(input.remainingWork || p.remainingWork)])], remainingWork: [] } : {}) } });
      await activity(id, req.user.id, `Updated project${input.status ? `: ${input.status}` : ''}`, tx);
      await notifyTeam(id, `Project updated: ${p.title}${input.status ? ` (${input.status})` : ''}.`, req.user.id, tx); return updated;
    }, { isolationLevel: 'Serializable' });
  }
  @Post('projects/:id/apply') @UseGuards(Auth) async apply(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const { message, acceptAgreement } = z.object({ message: z.string().trim().min(15).max(1500), acceptAgreement: z.boolean().default(false) }).parse(body);
    return db.$transaction(async tx => {
      const p = await access(projectId, req, 'view', tx);
      if (p.members.some(m => m.userId === req.user.id)) throw new BadRequestException('You are already on this team.');
      if (p.moderated || !canRecruit(p, p.members.length)) throw new BadRequestException('This project is not accepting applications.');
      if (p.agreementText && !acceptAgreement) throw new BadRequestException('Review and accept the contribution conditions first.');
      const previous = await tx.collaborationRequest.findUnique({ where: { projectId_userId: { projectId, userId: req.user.id } } });
      if (previous && !['WITHDRAWN','REMOVED'].includes(previous.status)) throw new BadRequestException('You have already applied to this project.');
      const data = { message, status: 'PENDING', agreementVersion: p.agreementVersion, agreementSnapshot: p.agreementText, agreementAcceptedAt: acceptAgreement ? new Date() : null };
      const request = previous ? await tx.collaborationRequest.update({ where: { id: previous.id }, data }) : await tx.collaborationRequest.create({ data: { ...data, projectId, userId: req.user.id } });
      await tx.notification.create({ data: { userId: p.ownerId, message: `New collaboration request for ${p.title}.` } }); return request;
    }, { isolationLevel: 'Serializable' });
  }
  @Patch('requests/:id') @UseGuards(Auth) async review(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const { status } = z.object({ status: z.enum(['ACCEPTED','REJECTED','WITHDRAWN']) }).parse(body);
    return db.$transaction(async tx => {
      const r = await tx.collaborationRequest.findUnique({ where: { id }, include: { project: { include: { members: true } }, user: { select: { suspended: true } } } });
      if (!r) throw new NotFoundException('Request not found.');
      if (r.status !== 'PENDING') throw new BadRequestException('This request has already been resolved.');
      if (status === 'WITHDRAWN' ? r.userId !== req.user.id : r.project.ownerId !== req.user.id) throw new ForbiddenException('You cannot change this request.');
      if (status === 'ACCEPTED') {
        if (r.project.moderated || r.user.suspended || !canRecruit(r.project, r.project.members.length)) throw new BadRequestException('Project is full, recruitment is closed, or applicant is suspended.');
        if (r.project.agreementText && (!r.agreementAcceptedAt || r.agreementVersion !== r.project.agreementVersion)) throw new BadRequestException('The applicant must accept the current contribution conditions.');
        await tx.membership.create({ data: { projectId: r.projectId, userId: r.userId } });
        await activity(r.projectId, req.user.id, 'Approved a new contributor', tx);
      }
      const result = await tx.collaborationRequest.update({ where: { id }, data: { status } });
      await tx.notification.create({ data: { userId: status === 'WITHDRAWN' ? r.project.ownerId : r.userId, message: `Application for ${r.project.title}: ${status.toLowerCase()}.` } }); return result;
    }, { isolationLevel: 'Serializable' });
  }
  @Post('projects/:id/tasks') @UseGuards(Auth) async task(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const input = taskInput.parse(body);
    return db.$transaction(async tx => {
      const p = await access(projectId, req, 'manage', tx); editable(p.status);
      if (p.moderated) throw new ForbiddenException('Project is hidden by moderation.');
      if (input.assigneeId && !p.members.some(m => m.userId === input.assigneeId && m.role !== 'VIEWER')) throw new BadRequestException('Choose a contributor or maintainer on this team.');
      if (input.milestoneId && !(await tx.milestone.findFirst({ where: { id: input.milestoneId, projectId, status: 'TODO' } }))) throw new BadRequestException('Choose an unfinished milestone in this project.');
      const task = await tx.task.create({ data: { ...input, projectId } });
      if (input.assigneeId) await tx.notification.create({ data: { userId: input.assigneeId, message: `Task assigned in ${p.title}: ${task.title}.` } });
      await activity(projectId, req.user.id, `Created task: ${task.title}`, tx); return task;
    }, { isolationLevel: 'Serializable' });
  }
  @Patch('tasks/:id') @UseGuards(Auth) async taskUpdate(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const input = taskInput.partial().extend({ status: z.enum(['TODO','IN_PROGRESS','DONE']).optional(), deleted: z.boolean().optional() }).parse(body);
    return db.$transaction(async tx => {
      const task = await tx.task.findUnique({ where: { id } }); if (!task) throw new NotFoundException('Task not found.');
      const p = await access(task.projectId, req, 'member', tx); editable(p.status);
      const role = p.members.find(m => m.userId === req.user.id)?.role;
      const manager = ['OWNER','MAINTAINER'].includes(role || '');
      if (p.moderated || role === 'VIEWER' || (!manager && (task.assigneeId !== req.user.id || Object.keys(input).some(k => k !== 'status')))) throw new ForbiddenException('You do not have permission to edit this task.');
      if (input.assigneeId && !p.members.some(m => m.userId === input.assigneeId && m.role !== 'VIEWER')) throw new BadRequestException('Assignee must be a contributor or maintainer in this team.');
      if (input.milestoneId) {
        const linked = await tx.milestone.findFirst({ where: { id: input.milestoneId, projectId: p.id } });
        if (!linked || (linked.status === 'DONE' && (input.status || task.status) !== 'DONE')) throw new BadRequestException('Unfinished tasks need an unfinished milestone in this project.');
      }
      const milestoneId = input.milestoneId === undefined ? task.milestoneId : input.milestoneId;
      if (milestoneId && input.status && input.status !== 'DONE' && (await tx.milestone.findUnique({ where: { id: milestoneId } }))?.status === 'DONE') throw new BadRequestException('Reopen the milestone before reopening its task.');
      const { deleted, ...data } = input;
      const result = deleted ? await tx.task.delete({ where: { id } }) : await tx.task.update({ where: { id }, data });
      await activity(p.id, req.user.id, `${deleted ? 'Deleted' : 'Updated'} task: ${task.title}`, tx);
      if (data.assigneeId && data.assigneeId !== task.assigneeId) await tx.notification.create({ data: { userId: data.assigneeId, message: `Task assigned in ${p.title}: ${result.title}.` } });
      return result;
    }, { isolationLevel: 'Serializable' });
  }
  @Post('projects/:id/milestones') @UseGuards(Auth) async milestone(@Param('id') projectId: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const input = milestoneInput.parse(body);
    const p = await access(projectId, req, 'manage'); editable(p.status);
    if (p.moderated) throw new ForbiddenException('Project is hidden by moderation.');
    return db.$transaction(async tx => { const m = await tx.milestone.create({ data: { ...input, projectId } }); await activity(projectId, req.user.id, `Created milestone: ${m.title}`, tx); return m; });
  }
  @Patch('milestones/:id') @UseGuards(Auth) async milestoneUpdate(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthRequest) {
    const input = milestoneInput.partial().extend({ status: z.enum(['TODO','DONE']).optional(), deleted: z.boolean().optional() }).parse(body);
    return db.$transaction(async tx => {
      const m = await tx.milestone.findUnique({ where: { id } }); if (!m) throw new NotFoundException('Milestone not found.');
      const p = await access(m.projectId, req, 'manage', tx); editable(p.status);
      if (p.moderated) throw new ForbiddenException('Project is hidden by moderation.');
      if (input.status === 'DONE' && await tx.task.count({ where: { milestoneId: id, status: { not: 'DONE' } } })) throw new BadRequestException('Complete the milestone tasks first.');
      const { deleted, ...data } = input;
      const result = deleted ? await tx.milestone.delete({ where: { id } }) : await tx.milestone.update({ where: { id }, data });
      await activity(p.id, req.user.id, `${deleted ? 'Deleted' : 'Updated'} milestone: ${m.title}`, tx);
      await notifyTeam(p.id, `Milestone updated in ${p.title}: ${m.title}.`, req.user.id, tx); return result;
    }, { isolationLevel: 'Serializable' });
  }
  @Get('notifications') @UseGuards(Auth) async notifications(@Req() req: AuthRequest) { await refreshReminders(); return db.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 100 }); }
  @Patch('notifications/read') @UseGuards(Auth) async read(@Body() body: unknown, @Req() req: AuthRequest) {
    const { id } = z.object({ id: z.string().optional() }).parse(body);
    await db.notification.updateMany({ where: { userId: req.user.id, ...(id ? { id } : {}), readAt: null }, data: { readAt: new Date() } }); return { success: true };
  }
}
