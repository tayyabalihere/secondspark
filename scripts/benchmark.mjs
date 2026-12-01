import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { randomBytes,scryptSync } from 'node:crypto';
import { mkdir,writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
config({path:'apps/api/.env'});const db=new PrismaClient();let user;const ids=[];
const stamp=Date.now();const salt=randomBytes(16).toString('hex');
try{
  user=await db.user.create({data:{name:'Benchmark fixture',email:`benchmark-${stamp}@test.local`,passwordHash:`${salt}:${scryptSync('Benchmark123!',salt,64).toString('hex')}`,skills:['React']}});
  for(let i=0;i<100;i++)ids.push(`benchmark-${stamp}-${i}`);
  await db.project.createMany({data:ids.map((id,i)=>({id,title:`Benchmark project ${i}`,description:'Temporary benchmark project for measuring local discovery and project detail performance.',category:'Web Development',technologies:['React'],requiredSkills:['React'],ownerId:user.id,capacity:4,progress:20}))});
  await db.membership.createMany({data:ids.map(projectId=>({projectId,userId:user.id,role:'OWNER'}))});
  const login=await fetch('http://127.0.0.1:3000/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:user.email,password:'Benchmark123!'})});if(!login.ok)throw Error('Benchmark fixture login failed.');const cookie=login.headers.get('set-cookie').split(';')[0];
  async function measure(path){for(let i=0;i<3;i++)await (await fetch(path,{headers:{Cookie:cookie}})).arrayBuffer();const times=[];for(let i=0;i<30;i++){const start=performance.now();const response=await fetch(path,{headers:{Cookie:cookie}});if(!response.ok)throw Error(`Benchmark HTTP ${response.status}`);await response.arrayBuffer();times.push(performance.now()-start);}times.sort((a,b)=>a-b);return {samples:30,p50Ms:+times[14].toFixed(2),p95Ms:+times[28].toFixed(2),maxMs:+times[29].toFixed(2),targetP95Ms:2000,passed:times[28]<2000};}
  const listing=await measure('http://127.0.0.1:5173/api/projects');const detail=await measure(`http://127.0.0.1:5173/api/projects/${ids[0]}`);
  const report={date:new Date().toISOString(),fixtureProjects:100,totalProjectsDuringTest:await db.project.count(),concurrency:1,warmupsPerEndpoint:3,listing,detail,scope:'Local development servers and warm database on this PC; not a production load benchmark.'};
  await mkdir('docs/evidence',{recursive:true});await writeFile('docs/evidence/performance.json',JSON.stringify(report,null,2));
  if(!listing.passed||!detail.passed)throw Error('Measured p95 exceeds the 2-second coursework target.');
  console.log(`PASS: listing p95 ${listing.p95Ms} ms; detail p95 ${detail.p95Ms} ms with 100 fixture projects.`);
}finally{if(ids.length)await db.project.deleteMany({where:{id:{in:ids}}});if(user)await db.user.delete({where:{id:user.id}});await db.$disconnect();}
