import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { writeFile } from 'node:fs/promises';
config({path:'apps/api/.env'});
const db=new PrismaClient();const users=[];const projects=[];const stamp=Date.now();let checks=0;
const original=await db.setting.findUnique({where:{key:'registrationOpen'}});
async function call(path,method='GET',body,cookie){const r=await fetch(`http://127.0.0.1:3000/api${path}`,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
function status(r,n){assert.equal(r.status,n,JSON.stringify(r.body));checks++;return r.body;}
function check(value,label){assert.ok(value,label);checks++;}
async function account(label,role='STUDENT'){const r=await call('/auth/register','POST',{name:`Chat ${label}`,email:`${label}-${stamp}@chat.local`,password:'ChatTest123!',skills:['React'],role});status(r,201);users.push(r.body.id);return r;}
const projectBody={title:`Chat acceptance ${stamp}`,description:'An isolated startup project verifying private communication before and after contributions.',category:'Web Development',technologies:['React'],requiredSkills:['React'],progress:20,capacity:4};
async function create(body,cookie){const p=status(await call('/projects','POST',body,cookie),201);projects.push(p.id);return p;}
async function start(userId,cookie,projectId){return status(await call('/chats','POST',{userId,...(projectId?{projectId}:{})},cookie),201);}
async function send(id,text,cookie,clientId=randomUUID()){return status(await call(`/chats/${id}/messages`,'POST',{text,clientId},cookie),201);}
const profile={name:'Chat Founder',university:'Test University',bio:'Startup owner',skills:['React']};
try{
 await db.setting.upsert({where:{key:'registrationOpen'},update:{value:'true'},create:{key:'registrationOpen',value:'true'}});
 const founder=await account('founder','FOUNDER'),student=await account('student'),outsider=await account('outsider'),admin=await account('admin');
 await db.user.update({where:{id:admin.body.id},data:{role:'ADMIN'}});
 check(founder.body.role==='FOUNDER');check(student.body.role==='STUDENT');
 status(await call('/auth/register','POST',{name:'Invalid admin',email:`invalid-${stamp}@chat.local`,password:'ChatTest123!',role:'ADMIN'}),400);
 const p=await create(projectBody,founder.cookie);const p2=await create({...projectBody,title:`Second startup ${stamp}`},founder.cookie);
 const privateDraft=await create({...projectBody,title:`Founder draft ${stamp}`,status:'DRAFT'},outsider.cookie);
 check((await call('/auth/me','GET',undefined,outsider.cookie)).body.role==='FOUNDER','A student project creator becomes a founder');
 status(await call('/profile','PATCH',{...profile,role:'STUDENT'},founder.cookie),400);
 status(await call('/profile','PATCH',{...profile,role:'ADMIN'},student.cookie),400);
 status(await call('/admin','GET',undefined,founder.cookie),403);
 check((await call(`/portfolio/${founder.body.id}`,'GET',undefined,student.cookie)).body.user.role==='FOUNDER');
 const chat=await start(founder.body.id,student.cookie,p.id);const reverse=await start(student.body.id,founder.cookie,p.id);check(chat.id===reverse.id,'The same project/pair reuses a conversation');
 const direct=await start(founder.body.id,student.cookie);check(direct.id!==chat.id,'Profile and project contexts remain distinct');
 const second=await start(founder.body.id,student.cookie,p2.id);check(second.id!==chat.id,'Different startups have separate threads');
 check(await db.collaborationRequest.count({where:{projectId:p.id}})===0,'Chat works without applying');
 status(await call('/chats','POST',{userId:student.body.id},student.cookie),400);
 status(await call('/chats','POST',{userId:'not-a-user'},student.cookie),404);
 status(await call('/chats','POST',{userId:outsider.body.id,projectId:p.id},student.cookie),400);
 status(await call('/chats','POST',{userId:outsider.body.id,projectId:privateDraft.id},student.cookie),404);
 status(await call('/chats'),401);
 check((await call('/chats','GET',undefined,outsider.cookie)).body.length===0);
 for(const cookie of [outsider.cookie,admin.cookie]){
  status(await call(`/chats/${chat.id}/messages`,'GET',undefined,cookie),404);
  status(await call(`/chats/${chat.id}/messages`,'POST',{text:'Cannot intrude',clientId:randomUUID()},cookie),404);
  status(await call(`/chats/${chat.id}/block`,'POST',{blocked:true},cookie),404);
 }
 const first=await send(chat.id,'  Can I ask about the startup before applying?  ',student.cookie);check(first.text==='Can I ask about the startup before applying?');
 const requestId=randomUUID();const once=await send(chat.id,'I can contribute to the React interface.',student.cookie,requestId);
 const twice=await send(chat.id,'I can contribute to the React interface.',student.cookie,requestId);check(once.seq===twice.seq,'Retries never duplicate a message');
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'Changed retry body',clientId:requestId},student.cookie),400);
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'  ',clientId:randomUUID()},student.cookie),400);
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'x'.repeat(4001),clientId:randomUUID()},student.cookie),400);
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'No idempotency UUID',clientId:'bad'},student.cookie),400);
 check((await call('/chats/unread','GET',undefined,founder.cookie)).body.unread===2);
 check((await call('/chats/unread','GET',undefined,student.cookie)).body.unread===0);
 const inbox=status(await call('/chats','GET',undefined,founder.cookie),200);check(inbox.find(c=>c.id===chat.id).unread===2);check(inbox.find(c=>c.id===chat.id).projectTitle===p.title);check(inbox.every(c=>c.peer.id===student.body.id));
 status(await call(`/chats/${chat.id}/read`,'POST',{through:once.seq},founder.cookie),201);
 check((await call('/chats/unread','GET',undefined,founder.cookie)).body.unread===0);
 status(await call(`/chats/${chat.id}/read`,'POST',{through:first.seq},founder.cookie),201);
 check((await db.conversation.findUniqueOrThrow({where:{id:chat.id}}))[student.body.id<founder.body.id?'lastReadB':'lastReadA']===once.seq,'A read cursor never moves backward');
 const reply=await send(chat.id,'Yes. Let us discuss the remaining work first.',founder.cookie);
 check((await call('/chats/unread','GET',undefined,student.cookie)).body.unread===1);
 const messages=status(await call(`/chats/${chat.id}/messages`,'GET',undefined,student.cookie),200);check(messages.messages.length===3);check(messages.peerReadThrough===once.seq);
 const forward=status(await call(`/chats/${chat.id}/messages?after=${once.seq}`,'GET',undefined,student.cookie),200);check(forward.messages.length===1&&forward.messages[0].seq===reply.seq);
 const foreign=await send(direct.id,'A separate profile conversation.',founder.cookie);
 status(await call(`/chats/${chat.id}/read`,'POST',{through:foreign.seq},student.cookie),400);
 status(await call(`/chats/${chat.id}/read`,'POST',{through:2147483647},student.cookie),400);
 status(await call(`/chats/${chat.id}/read`,'POST',{through:reply.seq},outsider.cookie),404);
 status(await call(`/chats/${chat.id}/messages?before=-1`,'GET',undefined,student.cookie),400);
 status(await call(`/chats/${chat.id}/messages?before=10&after=0`,'GET',undefined,student.cookie),400);
 status(await call(`/chats/${chat.id}/block`,'POST',{blocked:true},founder.cookie),201);
 check((await call('/chats','GET',undefined,founder.cookie)).body.find(c=>c.id===chat.id).blockedByMe);
 check(!(await call('/chats','GET',undefined,student.cookie)).body.find(c=>c.id===chat.id).canSend);
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'Blocked',clientId:randomUUID()},student.cookie),403);
 status(await call(`/chats/${direct.id}/messages`,'POST',{text:'Cannot bypass via another thread',clientId:randomUUID()},student.cookie),403);
 status(await call('/chats','POST',{userId:founder.body.id},student.cookie),403);
 status(await call(`/chats/${chat.id}/block`,'POST',{blocked:false},student.cookie),201);
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'Still blocked by the other account',clientId:randomUUID()},student.cookie),403);
 status(await call(`/chats/${chat.id}/block`,'POST',{blocked:false},founder.cookie),201);
 await send(chat.id,'Messaging works again after the blocker unblocks.',student.cookie);
 await db.user.update({where:{id:founder.body.id},data:{suspended:true}});
 status(await call(`/chats/${chat.id}/messages`,'POST',{text:'Suspended peer',clientId:randomUUID()},student.cookie),403);
 status(await call('/chats','POST',{userId:founder.body.id},student.cookie),404);
 status(await call('/chats','GET',undefined,founder.cookie),403);
 await db.user.update({where:{id:founder.body.id},data:{suspended:false}});
 const application=status(await call(`/projects/${p.id}/apply`,'POST',{message:'I would like to contribute after discussing the project.'},student.cookie),201);
 status(await call(`/requests/${application.id}`,'PATCH',{status:'ACCEPTED'},founder.cookie),200);
 await send(chat.id,'We can continue the same conversation after joining.',student.cookie);
 status(await call(`/projects/${p.id}/members/${student.body.id}`,'PATCH',{remove:true},founder.cookie),200);
 await send(chat.id,'Private correspondence remains after team removal.',student.cookie);
 status(await call(`/projects/${p.id}/comments`,'POST',{text:'Chat does not grant team permissions.'},student.cookie),403);
 status(await call(`/projects/${p.id}`,'PATCH',{status:'COMPLETED'},founder.cookie),200);
 status(await call(`/projects/${p.id}`,'PATCH',{status:'ARCHIVED'},founder.cookie),200);
 await send(chat.id,'The inbox still works after the project is archived.',founder.cookie);
 status(await call('/chats','POST',{userId:founder.body.id,projectId:p.id},student.cookie),404);
 const parallel=await Promise.all([call(`/chats/${second.id}/messages`,'POST',{text:'Simultaneous founder message',clientId:randomUUID()},founder.cookie),call(`/chats/${second.id}/messages`,'POST',{text:'Simultaneous student message',clientId:randomUUID()},student.cookie)]);
 parallel.forEach(r=>status(r,201));check(parallel[0].body.seq!==parallel[1].body.seq,'Both simultaneous messages persist');
 const concurrentId=randomUUID();const retries=await Promise.all([call(`/chats/${second.id}/messages`,'POST',{text:'Concurrent retry is one message',clientId:concurrentId},founder.cookie),call(`/chats/${second.id}/messages`,'POST',{text:'Concurrent retry is one message',clientId:concurrentId},founder.cookie)]);
 retries.forEach(r=>status(r,201));check(retries[0].body.seq===retries[1].body.seq,'Concurrent retries deduplicate');
 check(await db.directMessage.count({where:{conversationId:second.id}})===3);
 const previous=await db.directMessage.count({where:{conversationId:second.id}});
 await db.directMessage.createMany({data:Array.from({length:65},(_,n)=>({conversationId:second.id,senderId:founder.body.id,clientId:randomUUID(),text:`Earlier message ${n}`,createdAt:new Date(Date.now()-120000+n)}))});
 const recent=status(await call(`/chats/${second.id}/messages`,'GET',undefined,student.cookie),200);check(recent.messages.length===50&&recent.hasMore);check(recent.messages.every((m,i,a)=>!i||m.seq>a[i-1].seq));
 const earlier=status(await call(`/chats/${second.id}/messages?before=${recent.messages[0].seq}`,'GET',undefined,student.cookie),200);check(earlier.messages.length===15+previous&&!earlier.hasMore);check(!earlier.messages.some(m=>recent.messages.some(r=>r.seq===m.seq)));
 const sentRecently=await db.directMessage.count({where:{senderId:student.body.id,createdAt:{gte:new Date(Date.now()-60000)}}});
 for(let n=sentRecently;n<30;n++)await send(direct.id,`Rate check ${n}`,student.cookie);
 status(await call(`/chats/${direct.id}/messages`,'POST',{text:'Rate limited message',clientId:randomUUID()},student.cookie),429);
 check(await db.conversation.count({where:{userAId:{in:users}}})>=3);
 const result={date:new Date().toISOString(),passed:true,assertions:checks,coverage:['Founder registration and automatic creator promotion','owner/admin boundaries','profile/project threads and reuse','private participant authorization including admin exclusion','before/after contribution and archived history','idempotent sends, unread/read cursors and receipts','history pagination','global blocks and suspension','message validation and rate limiting'],existingDataReset:false};
 await writeFile('docs/evidence/chat.json',JSON.stringify(result,null,2)+'\n');console.log(`PASS: ${checks} chat and Founder assertions. Fixtures cleaned; existing projects preserved.`);
}finally{
 if(projects.length)await db.project.deleteMany({where:{id:{in:projects}}});
 if(users.length)await db.user.deleteMany({where:{id:{in:users}}});
 if(original)await db.setting.upsert({where:{key:'registrationOpen'},update:{value:original.value},create:original});else await db.setting.deleteMany({where:{key:'registrationOpen'}});
 await db.$disconnect();
}
