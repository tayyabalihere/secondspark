import EmbeddedPostgres from 'embedded-postgres';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdir, cp, writeFile, readdir, readFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
const root=resolve('.local');const runId=Date.now();
const original=resolve(root,'postgres');
const backup=resolve(root,'backups',`acceptance-${runId}`);
const restored=resolve(root,'restore-check',String(runId));
const proofName=`restore-proof-${runId}.txt`;
const proofPath=resolve(root,'uploads',proofName);
if(existsSync(resolve(original,'postmaster.pid')))throw Error('Stop SecondSpark before the restore check.');
for(const path of [backup,restored])if(!path.startsWith(root+'\\')&&!path.startsWith(root+'/'))throw Error('Backup path must stay inside .local.');
class LocalPG extends EmbeddedPostgres {
  constructor(data,port){super({databaseDir:data,user:'secondspark',password:'secondspark_local',port,persistent:true,postgresFlags:['-h','127.0.0.1'],onLog:()=>{}});this.directory=data;}
  async stop(){if(process.platform!=='win32')return super.stop();if(!this.process||this.process.exitCode!==null){this.process=undefined;return;}const {pg_ctl}=await import('@embedded-postgres/windows-x64');await promisify(execFile)(pg_ctl,['-D',this.directory,'-m','fast','-w','stop'],{windowsHide:true});this.process=undefined;}
}
async function snapshot(pg){const client=pg.getPgClient('secondspark','127.0.0.1');await client.connect();try{const {rows:tables}=await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");const result={};for(const {tablename} of tables){const {rows}=await client.query(`SELECT * FROM public."${tablename.replaceAll('"','""')}"`);const serialized=rows.map(row=>JSON.stringify(row)).sort();result[tablename]={count:rows.length,sha256:createHash('sha256').update(JSON.stringify(serialized)).digest('hex')};}return result;}finally{await client.end();}}
async function fileHashes(directory){if(!existsSync(directory))return {};const result={};for(const name of (await readdir(directory)).sort()){const bytes=await readFile(resolve(directory,name));result[name]=createHash('sha256').update(bytes).digest('hex');}return result;}
let production;let clone;
try{
  production=new LocalPG(original,5433);await production.start();const before=await snapshot(production);await production.stop();
  await mkdir(resolve(root,'uploads'),{recursive:true});await writeFile(proofPath,'SecondSpark isolated resource restore proof.',{flag:'wx'});
  const resourceBefore=await fileHashes(resolve(root,'uploads'));
  await mkdir(backup,{recursive:true});await cp(original,resolve(backup,'postgres'),{recursive:true,errorOnExist:true,force:false});
  if(existsSync(resolve(root,'uploads')))await cp(resolve(root,'uploads'),resolve(backup,'uploads'),{recursive:true});
  await mkdir(restored,{recursive:true});await cp(resolve(backup,'postgres'),resolve(restored,'postgres'),{recursive:true,errorOnExist:true,force:false});
  if(existsSync(resolve(backup,'uploads')))await cp(resolve(backup,'uploads'),resolve(restored,'uploads'),{recursive:true});
  clone=new LocalPG(resolve(restored,'postgres'),5434);await clone.start();const after=await snapshot(clone);
  const passed=JSON.stringify(before)===JSON.stringify(after);if(!passed)throw Error('Restored table contents do not match production snapshot.');
  const resourceAfter=await fileHashes(resolve(restored,'uploads'));
  if(JSON.stringify(resourceBefore)!==JSON.stringify(resourceAfter))throw Error('Restored resources do not match the backup.');
  await clone.stop();
  const report={date:new Date().toISOString(),passed:true,method:'Stopped physical backup restored to isolated PostgreSQL cluster on port 5434; all public table row counts, SHA-256 content hashes and uploaded file hashes compared.',backupPath:backup,restoredPath:restored,tables:before,resourceFilesCompared:Object.keys(resourceBefore).length,resourceHashesMatched:true,resourceProofWasTemporary:true,productionDataOverwritten:false};
  await mkdir('docs/evidence',{recursive:true});await writeFile('docs/evidence/restore.json',JSON.stringify(report,null,2));
  console.log(`PASS: backup/restore verified for ${Object.keys(before).length} tables. Production data was not replaced.`);
}finally{await clone?.stop();await production?.stop();for(const file of [proofPath,resolve(backup,'uploads',proofName),resolve(restored,'uploads',proofName)])await unlink(file).catch(()=>{});}
