import { Body, Controller, Delete, Get, Post, Patch, Param, Req, Res, UseGuards, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { db } from './data';
import { Auth, AuthRequest, access, activity, cookie, digest } from './access';
import { storage } from './storage';
export const listedProjects = { moderated: false, visibility: { not: 'UNLISTED' }, status: { notIn: ['DRAFT', 'ARCHIVED'] } };
export const projectPreview = { owner: { select: { id: true, name: true } }, _count: { select: { members: true } }, images: { orderBy: { createdAt: 'asc' as const }, take: 1, select: { id: true, caption: true } } };
export function visibleStory<T extends { storyPublished:boolean;status:string;visibility:string;moderated:boolean;storyBefore:string;storySolution:string;storyOutcome:string;storyLessons:string;storyPublishedAt:Date|null }>(p:T,owner=false):T {
  return owner || (p.storyPublished&&p.status==='COMPLETED'&&p.visibility==='PUBLIC'&&!p.moderated) ? p : {...p,storyBefore:'',storySolution:'',storyOutcome:'',storyLessons:'',storyPublished:false,storyPublishedAt:null};
}
const storyInput = z.object({ before: z.string().trim().max(4000), solution: z.string().trim().max(4000), outcome: z.string().trim().max(4000), lessons: z.string().trim().max(4000), published: z.boolean() });

@Controller('api')
export class Discovery {
  @Get('insights') async insights() {
    const projects = await db.project.findMany({ where: listedProjects, select: { category: true, technologies: true, status: true, capacity: true, recruiting: true, _count: { select: { members: true } } } });
    const openPlaces = (p: typeof projects[number]) => p.recruiting && ['ACTIVE', 'PUBLISHED'].includes(p.status) ? Math.max(0, p.capacity - p._count.members) : 0;
    const groups = (kind: 'category' | 'technologies') => [...new Set(projects.flatMap(p => kind === 'category' ? [p.category] : p.technologies))].map(name => {
      const group = projects.filter(p => kind === 'category' ? p.category === name : p.technologies.includes(name));
      return { name, projects:group.length, opportunities:group.filter(p=>openPlaces(p)>0).length, openPlaces:group.reduce((n,p)=>n+openPlaces(p),0) };
    }).sort((a,b)=>b.projects-a.projects||a.name.localeCompare(b.name));
    return { totalProjects: projects.length, completedProjects: projects.filter(p => p.status === 'COMPLETED').length, recruitingProjects: projects.filter(p=>openPlaces(p)>0).length, openPlaces: projects.reduce((n,p)=>n+openPlaces(p),0), categories: groups('category'), technologies: groups('technologies') };
  }
  @Get('stories') stories() {
    return db.project.findMany({ where: { moderated: false, visibility: 'PUBLIC', status: 'COMPLETED', storyPublished: true }, select: { id:true, title:true, category:true, technologies:true, storyBefore:true, storySolution:true, storyOutcome:true, storyLessons:true, storyPublishedAt:true, owner:{select:{id:true,name:true}}, members:{select:{role:true,user:{select:{id:true,name:true}}}} }, orderBy: { storyPublishedAt:'desc' } });
  }
  @Patch('projects/:id/story') @UseGuards(Auth) async story(@Param('id') id:string, @Body() body:unknown, @Req() req:AuthRequest) {
    const input=storyInput.parse(body);
    return db.$transaction(async tx=>{
      const p=await access(id,req,'owner',tx);
      if(p.status!=='COMPLETED'||p.moderated) throw new BadRequestException('Revival stories can be edited only on completed, visible projects.');
      if(input.published && (p.visibility!=='PUBLIC'||[input.before,input.solution,input.outcome].some(s=>s.length<20))) throw new BadRequestException('Public stories need a public project and at least 20 characters each for the starting point, solution and outcome.');
      await tx.project.update({where:{id},data:{storyBefore:input.before,storySolution:input.solution,storyOutcome:input.outcome,storyLessons:input.lessons,storyPublished:input.published,storyPublishedAt:input.published?(p.storyPublishedAt||new Date()):null}});
      await activity(id,req.user.id,input.published?'Published the revival story':'Saved or unpublished the revival story',tx);
      return {success:true};
    },{isolationLevel:'Serializable'});
  }
  @Get('projects/:id/similar') @UseGuards(Auth) async similar(@Param('id') id:string, @Req() req:AuthRequest) {
    const current=await access(id,req);
    const projects=await db.project.findMany({where:{...listedProjects,id:{not:id}},include:projectPreview});
    const normalize=(s:string)=>s.toLowerCase();
    const skills=new Set([...current.technologies,...current.requiredSkills].map(normalize));
    return projects.map(p=>{
      const shared=[...new Set([...p.technologies,...p.requiredSkills].filter(s=>skills.has(normalize(s))))];
      return {...visibleStory(p),shared,similarity:shared.length*2+(p.category===current.category?1:0)};
    }).filter(p=>p.similarity>0).sort((a,b)=>b.similarity-a.similarity||b.updatedAt.getTime()-a.updatedAt.getTime()).slice(0,4);
  }
  @Post('projects/:id/view') @UseGuards(Auth) async view(@Param('id') projectId:string, @Req() req:AuthRequest) {
    const p=await access(projectId,req);
    if(p.ownerId===req.user.id||req.user.role==='ADMIN'||p.moderated||['DRAFT','ARCHIVED'].includes(p.status))return {recorded:false};
    await db.projectView.upsert({where:{projectId_userId:{projectId,userId:req.user.id}},create:{projectId,userId:req.user.id},update:{}});
    return {recorded:true};
  }
  @Get('projects/:id/analytics') @UseGuards(Auth) async analytics(@Param('id') projectId:string, @Req() req:AuthRequest) {
    await access(projectId,req,'owner');
    const [viewers,newViewers,saves,requests]=await Promise.all([
      db.projectView.count({where:{projectId}}),db.projectView.count({where:{projectId,firstViewedAt:{gte:new Date(Date.now()-30*86400000)}}}),
      db.favorite.count({where:{projectId}}),db.collaborationRequest.groupBy({by:['status'],where:{projectId},_count:{_all:true}}),
    ]);
    return {viewers,newViewers,saves,applications:requests.reduce((n,r)=>n+r._count._all,0),statuses:requests.map(r=>({status:r.status,count:r._count._all}))};
  }
  @Post('projects/:id/images') @UseGuards(Auth) async upload(@Param('id') projectId:string,@Body() body:unknown,@Req() req:AuthRequest) {
    const input=z.object({filename:z.string().trim().min(1).max(180),caption:z.string().trim().max(200).default(''),base64:z.string().max(2800000).regex(/^[A-Za-z0-9+/]*={0,2}$/)}).parse(body);
    const bytes=Buffer.from(input.base64,'base64');
    const mimeType=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'?'image/webp':null;
    if(!mimeType||bytes.length<12||bytes.length>2*1024*1024)throw new BadRequestException('Choose a PNG, JPEG or WebP image up to 2 MB.');
    const storedName=`showcase-${randomUUID()}.${mimeType==='image/png'?'png':mimeType==='image/jpeg'?'jpg':'webp'}`;
    let written=false;
    try {
      return await db.$transaction(async tx=>{
        const p=await access(projectId,req,'owner',tx);
        if(p.moderated||p.status==='ARCHIVED')throw new ForbiddenException('Restore or resolve moderation before updating the showcase.');
        if(await tx.projectImage.count({where:{projectId}})>=6)throw new BadRequestException('Keep up to 6 screenshots per project.');
        await storage().put(storedName,bytes,mimeType);written=true;
        const image=await tx.projectImage.create({data:{projectId,filename:input.filename,caption:input.caption,mimeType,storedName}});
        await activity(projectId,req.user.id,'Added a project screenshot',tx);
        return {id:image.id,caption:image.caption};
      },{isolationLevel:'Serializable',timeout:20000});
    }catch(e){if(written)await storage().remove(storedName).catch(()=>{});throw e;}
  }
  @Get('showcase/:id') async image(@Param('id') id:string,@Req() req:AuthRequest,@Res() res:Response) {
    const image=await db.projectImage.findUnique({where:{id},include:{project:true}});
    if(!image)throw new NotFoundException('Screenshot not found.');
    const p=image.project;
    if(p.visibility==='UNLISTED'||p.moderated||['DRAFT','ARCHIVED'].includes(p.status)) {
      const token=cookie(req);const session=token?await db.session.findUnique({where:{id:digest(token)},include:{user:true}}):null;
      if(!session||session.expiresAt<new Date()||session.user.suspended)throw new NotFoundException('Screenshot not available.');
      await access(p.id,{...req,user:{id:session.user.id,role:session.user.role}} as AuthRequest);
    }
    res.setHeader('Content-Type',image.mimeType);res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
    res.send(await storage().get(image.storedName));
  }
  @Delete('projects/:id/images/:imageId') @UseGuards(Auth) async removeImage(@Param('id') projectId:string,@Param('imageId') id:string,@Req() req:AuthRequest) {
    const p=await access(projectId,req,'owner');
    if(p.moderated||p.status==='ARCHIVED')throw new ForbiddenException('Restore or resolve moderation before updating the showcase.');
    const image=await db.projectImage.findFirst({where:{id,projectId}});if(!image)throw new NotFoundException('Screenshot not found.');
    await storage().remove(image.storedName);await db.projectImage.delete({where:{id}});
    return {success:true};
  }
}
