import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
config({ path: 'apps/api/.env', quiet: true });
const db = new PrismaClient();
const directory = resolve('.local/qa/cloud-smoke');
const users = [], projects = [], objects = new Map();
let checks = 0, child, log = '';
const origin = 'https://secondspark-test.onrender.com';
const port = 3107, base = `http://127.0.0.1:${port}`;
const mock = createServer(async (req, res) => {
  assert.equal(req.headers.apikey, 'fixture-secret');
  assert.equal(req.headers.authorization, 'Bearer fixture-secret');
  const path = new URL(req.url, 'http://fixture').pathname;
  if (path === '/storage/v1/bucket/private') { res.setHeader('Content-Type','application/json'); res.end('{"public":false}'); return; }
  const chunks = []; for await (const chunk of req) chunks.push(chunk);
  if (req.method === 'POST') { const key = path.split('/').pop(); if (objects.has(key)) { res.writeHead(409).end(); return; } objects.set(key,Buffer.concat(chunks)); res.end('{}'); return; }
  if (req.method === 'DELETE') { for (const key of JSON.parse(Buffer.concat(chunks)).prefixes) objects.delete(key); res.end('[]'); return; }
  const value = objects.get(path.split('/').pop()); if (!value) { res.writeHead(404).end(); return; } res.end(value);
});
await new Promise(resolvePromise => mock.listen(0, '127.0.0.1', resolvePromise));
await mkdir(directory, { recursive:true });
const preload = resolve(directory,'storage-fixture.cjs');
await writeFile(preload, `const original = global.fetch;
global.fetch = (url, init) => {
  const parsed = new URL(String(url));
  return original(parsed.origin === 'https://fixture.supabase.invalid' ? process.env.CLOUD_STORAGE_TEST_PROXY + parsed.pathname : url, init);
};\n`);
async function stop() {
  if (!child || child.exitCode !== null) return;
  const done = once(child,'exit'); child.kill(); await done; child = undefined;
}
async function start() {
  child = spawn(process.execPath, ['--require', preload, 'apps/api/dist/main.js'], { env: { ...process.env, NODE_ENV:'production', HOST:'127.0.0.1', PORT:String(port), PUBLIC_ORIGIN:origin, STORAGE_DRIVER:'supabase', SUPABASE_URL:'https://fixture.supabase.invalid', SUPABASE_SERVICE_ROLE_KEY:'fixture-secret', SUPABASE_STORAGE_BUCKET:'private', CLOUD_STORAGE_TEST_PROXY:`http://127.0.0.1:${mock.address().port}` }, windowsHide:true, stdio:['ignore','pipe','pipe'] });
  child.stdout.on('data',chunk=>{ log += chunk; }); child.stderr.on('data',chunk=>{ log += chunk; });
  for (let n=0;n<80;n++) {
    if (child.exitCode !== null) throw new Error('Production fixture server exited before readiness.');
    try { if ((await fetch(`${base}/api/ready`)).ok) return; } catch {}
    await new Promise(resolvePromise=>setTimeout(resolvePromise,250));
  }
  throw new Error('Production fixture readiness timed out.');
}
async function call(path,method='GET',body,cookie,extra={}) {
  const response=await fetch(`${base}/api${path}`,{method,headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {response,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
function check(value,message){assert.ok(value,message);checks++;}
function status(result,value){assert.equal(result.response.status,value,JSON.stringify(result.body));checks++;return result.body;}
async function account(label){const result=await call('/auth/register','POST',{name:`Cloud ${label}`,email:`cloud-${label}-${Date.now()}@fixture.local`,password:'CloudFixture123!',skills:['React']});const user=status(result,201);users.push(user.id);check(/Secure/i.test(result.response.headers.get('set-cookie')));check(/HttpOnly/i.test(result.response.headers.get('set-cookie')));return result;}
const originalSetting=await db.setting.findUnique({where:{key:'registrationOpen'}});
try {
  await db.setting.upsert({where:{key:'registrationOpen'},create:{key:'registrationOpen',value:'true'},update:{value:'true'}});
  await start();
  const home=await fetch(base);check(home.ok);const html=await home.text();check(html.includes('<div id="root">'));
  const asset=html.match(/src="([^"]+\.js)"/)[1];check((await fetch(base+asset)).ok);
  check((await fetch(base+'/workspace')).headers.get('content-type').includes('text/html'));
  check((await fetch(base+'/assets/missing.js')).status===404);
  check((await fetch(base+'/api/not-found')).status===404);
  check(!(await (await fetch(base+'/api/not-found')).text()).includes('<div id="root">'));
  check((await fetch(base+'/apps/api/.env')).status===404);
  const owner=await account('owner'), outsider=await account('outsider');
  status(await call('/auth/logout','POST',{},owner.cookie,{Origin:'https://evil.test'}),403);
  status(await call('/auth/logout','POST',{},owner.cookie,{'Sec-Fetch-Site':'cross-site'}),403);
  check((await fetch(base+'/api/auth/logout',{method:'POST',headers:{Cookie:owner.cookie}})).status===403);
  const project=status(await call('/projects','POST',{title:'Cloud storage fixture',description:'Testing persistent private files and combined cloud serving.',category:'Web Development',technologies:['React'],progress:10,capacity:3},owner.cookie),201);projects.push(project.id);
  const file=status(await call(`/projects/${project.id}/attachments`,'POST',{filename:'private.txt',base64:Buffer.from('private resource').toString('base64')},owner.cookie),201);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ1cAAAAASUVORK5CYII=','base64');
  const image=status(await call(`/projects/${project.id}/images`,'POST',{filename:'pixel.png',base64:png.toString('base64')},owner.cookie),201);
  status(await call(`/attachments/${file.id}`,'GET',undefined,outsider.cookie),403);
  check((await fetch(base+`/api/attachments/${file.id}`)).status===401);
  check((await (await fetch(base+`/api/attachments/${file.id}`,{headers:{Cookie:owner.cookie}})).text())==='private resource');
  check(Buffer.from(await (await fetch(base+`/api/showcase/${image.id}`)).arrayBuffer()).equals(png));
  status(await call(`/projects/${project.id}`,'PATCH',{status:'ARCHIVED'},owner.cookie),400);
  // A draft showcase requires account/project authorization, even though the bucket has all bytes.
  await db.project.update({where:{id:project.id},data:{status:'DRAFT'}});
  check((await fetch(base+`/api/showcase/${image.id}`)).status===404);
  check((await fetch(base+`/api/showcase/${image.id}`,{headers:{Cookie:outsider.cookie}})).status===404);
  await db.project.update({where:{id:project.id},data:{status:'ACTIVE'}});
  await stop(); await start();
  check((await (await fetch(base+`/api/attachments/${file.id}`,{headers:{Cookie:owner.cookie}})).text())==='private resource');
  check(Buffer.from(await (await fetch(base+`/api/showcase/${image.id}`)).arrayBuffer()).equals(png));
  const tables=await db.$queryRaw`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public'`;
  check(tables.filter(t=>['User','Session','Attachment','DirectMessage'].includes(t.tablename)).every(t=>t.rowsecurity));
  await db.$transaction(async tx => {
    // This built-in read-all role has table SELECT rights but does not bypass RLS.
    await tx.$executeRawUnsafe('SET LOCAL ROLE pg_read_all_data');
    const rows=await tx.$queryRaw`SELECT count(*)::int AS count FROM public."User"`;
    check(rows[0].count===0, 'A non-owner database reader must not bypass the Nest API through table SELECT.');
  });
  const imageKey=(await db.projectImage.findUniqueOrThrow({where:{id:image.id}})).storedName;
  status(await call(`/projects/${project.id}/images/${image.id}`,'DELETE',undefined,owner.cookie),200);
  check(!objects.has(imageKey)); check(!(await db.projectImage.findUnique({where:{id:image.id}})));
  status(await call('/auth/logout','POST',{},owner.cookie),201);
  const evidence={date:new Date().toISOString(),passed:true,assertions:checks,provider:'Supabase REST-compatible local fixture, not a live Supabase account',coverage:['built SPA/API same origin','production Secure/HttpOnly cookie','origin/CSRF checks','private storage bytes and access boundaries','object persistence across API restart','RLS enabled','private screenshot access','delete'],actualCloudDeployed:false};
  await writeFile('docs/evidence/cloud.json',JSON.stringify(evidence,null,2)+'\n');
  console.log(`PASS: ${checks} cloud smoke assertions; Supabase REST fixture used, no real cloud deployment.`);
} finally {
  await stop(); mock.closeAllConnections(); await new Promise(resolvePromise=>mock.close(resolvePromise));
  if(projects.length)await db.project.deleteMany({where:{id:{in:projects}}});
  if(users.length)await db.user.deleteMany({where:{id:{in:users}}});
  if(originalSetting)await db.setting.update({where:{key:'registrationOpen'},data:{value:originalSetting.value}});
  await db.$disconnect(); await rm(directory,{recursive:true,force:true});
}
