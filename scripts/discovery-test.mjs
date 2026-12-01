import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { writeFile,unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
config({path:'apps/api/.env'});
const db=new PrismaClient();const users=[];const projects=[];const files=[];const stamp=Date.now();let checks=0;
const original=await db.setting.findUnique({where:{key:'registrationOpen'}});
async function call(path,method='GET',body,cookie){const r=await fetch(`http://127.0.0.1:3000/api${path}`,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
function status(r,n){assert.equal(r.status,n,JSON.stringify(r.body));checks++;return r.body;}
function check(value){assert.ok(value);checks++;}
async function account(label){const r=await call('/auth/register','POST',{name:`Discovery ${label}`,email:`${label}-${stamp}@discovery.local`,password:'Discovery123!',skills:['React']});status(r,201);users.push(r.body.id);return r;}
const input={title:`Discovery fixture ${stamp}`,description:'An isolated fixture verifying project revival discovery features and permissions.',category:'Web Development',technologies:['React','TypeScript'],requiredSkills:['UI design'],progress:25,capacity:3,abandonmentReason:'The original team ran out of time during exams.',blockers:['Fix keyboard navigation','Finish responsive layout'],revivalGoal:'Complete the collaboration interface for student teams.',repositoryUrl:'https://example.com/repository',demoUrl:'https://example.com/demo',videoUrl:'https://example.com/video'};
async function create(body,cookie){const p=status(await call('/projects','POST',body,cookie),201);projects.push(p.id);return p;}
try{
 await db.setting.upsert({where:{key:'registrationOpen'},update:{value:'true'},create:{key:'registrationOpen',value:'true'}});
 const owner=await account('owner'),reader=await account('reader'),outsider=await account('outsider'),admin=await account('admin');
 await db.user.update({where:{id:admin.body.id},data:{role:'ADMIN'}});
 const initialInsights=status(await call('/insights'),200);
 const p=await create(input,owner.cookie);
 check(p.abandonmentReason===input.abandonmentReason);check(p.blockers.length===2);check(p.repositoryUrl===input.repositoryUrl);
 status(await call('/projects','POST',{...input,demoUrl:'javascript:alert(1)'},owner.cookie),400);
 status(await call(`/projects/${p.id}`,'PATCH',{repositoryUrl:'https://name:secret@example.com'},owner.cookie),400);
 status(await call(`/projects/${p.id}`,'PATCH',{blockers:Array(51).fill('Too many')},owner.cookie),400);
 status(await call(`/projects/${p.id}`,'PATCH',{abandonmentReason:'Another user cannot edit this.'},reader.cookie),403);
 const hidden=await create({...input,title:`Unlisted fixture ${stamp}`,visibility:'UNLISTED'},owner.cookie);
 const draft=await create({...input,title:`Draft fixture ${stamp}`,status:'DRAFT'},owner.cookie);
 const related=await create({...input,title:`Related fixture ${stamp}`,technologies:['React']},owner.cookie);
 const similar=status(await call(`/projects/${p.id}/similar`,'GET',undefined,reader.cookie),200);
 check(similar.some(x=>x.id===related.id&&x.shared.includes('React')));check(!similar.some(x=>[hidden.id,draft.id].includes(x.id)));
 const stats=status(await call('/insights'),200);check(stats.totalProjects===initialInsights.totalProjects+2);check(stats.openPlaces===initialInsights.openPlaces+4);
 check(stats.technologies.find(x=>x.name==='React').projects>=2);
 for(const cookie of [owner.cookie,admin.cookie,reader.cookie,reader.cookie])status(await call(`/projects/${p.id}/view`,'POST',undefined,cookie),201);
 const analytics=status(await call(`/projects/${p.id}/analytics`,'GET',undefined,owner.cookie),200);check(analytics.viewers===1&&analytics.newViewers===1);
 status(await call(`/projects/${p.id}/analytics`,'GET',undefined,reader.cookie),403);status(await call(`/projects/${p.id}/analytics`),401);
 status(await call(`/projects/${draft.id}/view`,'POST',undefined,reader.cookie),404);
 status(await call(`/projects/${p.id}/favorite`,'POST',{saved:true},reader.cookie),201);
 const application=status(await call(`/projects/${p.id}/apply`,'POST',{message:'I can finish the keyboard navigation and responsive interface.'},reader.cookie),201);
 const saved=status(await call(`/projects/${p.id}/analytics`,'GET',undefined,owner.cookie),200);check(saved.saves===1&&saved.applications===1);check(saved.statuses.some(s=>s.status==='PENDING'&&s.count===1));
 status(await call(`/requests/${application.id}`,'PATCH',{status:'ACCEPTED'},owner.cookie),200);
 status(await call(`/projects/${p.id}/images`,'POST',{filename:'bad.svg',base64:Buffer.from('<svg></svg>').toString('base64')},owner.cookie),400);
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 status(await call(`/projects/${p.id}/images`,'POST',{filename:'one.png',base64:png},reader.cookie),403);
 const image=status(await call(`/projects/${p.id}/images`,'POST',{filename:'one.png',caption:'Local screenshot acceptance proof',base64:png},owner.cookie),201);
 files.push((await db.projectImage.findUniqueOrThrow({where:{id:image.id}})).storedName);
 const imageResponse=await fetch(`http://127.0.0.1:3000/api/showcase/${image.id}`);assert.equal(imageResponse.status,200,await imageResponse.clone().text());checks++;check(imageResponse.headers.get('content-type').includes('image/png')); check(Buffer.from(await imageResponse.arrayBuffer()).equals(Buffer.from(png,'base64')));
 check((await call('/projects')).body.find(x=>x.id===p.id).images[0].id===image.id);
 const secretImage=status(await call(`/projects/${draft.id}/images`,'POST',{filename:'draft.png',base64:png},owner.cookie),201);
 files.push((await db.projectImage.findUniqueOrThrow({where:{id:secretImage.id}})).storedName);
 check((await fetch(`http://127.0.0.1:3000/api/showcase/${secretImage.id}`)).status===404);
 check((await fetch(`http://127.0.0.1:3000/api/showcase/${secretImage.id}`,{headers:{Cookie:reader.cookie}})).status===404);
 check((await fetch(`http://127.0.0.1:3000/api/showcase/${secretImage.id}`,{headers:{Cookie:owner.cookie}})).status===200);
 const story={before:'The project had an unfinished and inaccessible interface.',solution:'The team rebuilt navigation and completed the responsive layouts.',outcome:'Students can now complete the entire collaboration workflow locally.',lessons:'Smaller milestones made collaboration easier.',published:true};
 status(await call(`/projects/${p.id}/story`,'PATCH',story,owner.cookie),400);
 status(await call(`/projects/${p.id}`,'PATCH',{status:'COMPLETED'},owner.cookie),200);
 status(await call(`/projects/${p.id}/story`,'PATCH',story,reader.cookie),403);
 status(await call(`/projects/${p.id}/story`,'PATCH',{...story,before:'Short'},owner.cookie),400);
 status(await call(`/projects/${p.id}/story`,'PATCH',{...story,published:false},owner.cookie),200);
 check(!(await call('/stories')).body.some(x=>x.id===p.id));
 check((await call('/projects')).body.find(x=>x.id===p.id).storyBefore==='');
 check((await call(`/projects/${p.id}`,'GET',undefined,reader.cookie)).body.storyBefore==='');
 check((await call(`/projects/${p.id}`,'GET',undefined,owner.cookie)).body.storyBefore===story.before);
 check((await call(`/projects/${p.id}/similar`,'GET',undefined,reader.cookie)).body.every(x=>x.id!==p.id));
 status(await call(`/projects/${p.id}/story`,'PATCH',story,owner.cookie),200);
 const published=status(await call('/stories'),200).find(x=>x.id===p.id);check(published.storyOutcome===story.outcome);check(published.members.some(m=>m.user.id===reader.body.id));
 status(await call(`/projects/${p.id}/images/${image.id}`,'DELETE',undefined,reader.cookie),403);
 status(await call(`/projects/${p.id}/images/${image.id}`,'DELETE',undefined,owner.cookie),200);
 check((await fetch(`http://127.0.0.1:3000/api/showcase/${image.id}`)).status===404);
 await db.project.update({where:{id:p.id},data:{moderated:true}});
 check(!(await call('/stories')).body.some(x=>x.id===p.id));
 check(!(await call(`/projects/${related.id}/similar`,'GET',undefined,reader.cookie)).body.some(x=>x.id===p.id));
 await db.project.update({where:{id:p.id},data:{moderated:false,visibility:'PRIVATE'}});
 check(!(await call('/stories')).body.some(x=>x.id===p.id));
 status(await call(`/projects/${p.id}/story`,'PATCH',story,owner.cookie),400);
 await db.project.update({where:{id:p.id},data:{visibility:'PUBLIC'}});
 status(await call(`/projects/${p.id}/story`,'PATCH',{...story,published:false},owner.cookie),200);
 check(!(await call('/stories')).body.some(x=>x.id===p.id));
 for(let n=0;n<5;n++){const image=status(await call(`/projects/${draft.id}/images`,'POST',{filename:`limit-${n}.png`,base64:png},owner.cookie),201);files.push((await db.projectImage.findUniqueOrThrow({where:{id:image.id}})).storedName);}
 status(await call(`/projects/${draft.id}/images`,'POST',{filename:'seventh.png',base64:png},owner.cookie),400);
 status(await call(`/projects/${related.id}/images/${secretImage.id}`,'DELETE',undefined,owner.cookie),404);
 const result={date:new Date().toISOString(),passed:true,assertions:checks,coverage:['revival fields and URL validation','permissions','similarity and listing exclusions','insights counts','deduplicated visitors and owner-only analytics','screenshots, signatures, local bytes, limits and access','completed public stories, drafts, publication, privacy and moderation'],existingDataReset:false};
 await writeFile('docs/evidence/discovery.json',JSON.stringify(result,null,2)+'\n');
 console.log(`PASS: ${checks} discovery assertions. Fixtures cleaned; existing data preserved.`);
}finally{
 if(projects.length)await db.project.deleteMany({where:{id:{in:projects}}});
 if(users.length)await db.user.deleteMany({where:{id:{in:users}}});
 if(original)await db.setting.upsert({where:{key:'registrationOpen'},update:{value:original.value},create:original});else await db.setting.deleteMany({where:{key:'registrationOpen'}});
 for(const name of files)await unlink(resolve('.local/uploads',name)).catch(()=>{});
 await db.$disconnect();
}
