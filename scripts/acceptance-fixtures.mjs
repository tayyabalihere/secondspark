import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { mkdir,readFile,writeFile,unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
config({path:'apps/api/.env'});const db=new PrismaClient();
const statePath='.local/qa/acceptance-state.json';
try{
  if(process.argv[2]==='cleanup'){
    const state=JSON.parse(await readFile(statePath,'utf8'));
    const screenshots=await db.projectImage.findMany({where:{projectId:state.projectId,project:{ownerId:state.owner.id}},select:{storedName:true}});
    await db.project.deleteMany({where:{id:state.projectId,ownerId:state.owner.id}});
    for(const image of screenshots)await unlink(new URL('../.local/uploads/'+image.storedName,import.meta.url)).catch(()=>{});
    await db.user.deleteMany({where:{id:{in:[state.owner.id,state.contributor.id]}}});
    await writeFile(statePath,JSON.stringify({...state,cleaned:true},null,2));
    console.log('Isolated rehearsal records removed. Existing projects:',await db.project.count());
  }else{
    if(existsSync(statePath)){const previous=JSON.parse(await readFile(statePath,'utf8'));if(!previous.cleaned)throw Error('Previous rehearsal must be cleaned before preparing another.');}
    const stamp=Date.now();const password='Rehearsal123!';
    async function register(name,label){const email=`${label}-${stamp}@rehearsal.local`;const r=await fetch('http://127.0.0.1:3000/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password,skills:['React'],university:'Rehearsal University'})});const data=await r.json();if(!r.ok)throw Error(JSON.stringify(data));return{user:{id:data.id,name,email},cookie:r.headers.get('set-cookie').split(';')[0]};}
    const owner=await register('Rehearsal Owner','owner');const contributor=await register('Rehearsal Contributor','contributor');
    const r=await fetch('http://127.0.0.1:3000/api/projects',{method:'POST',headers:{'Content-Type':'application/json',Cookie:owner.cookie},body:JSON.stringify({title:`Viva Acceptance ${stamp}`,description:'An isolated project for the final two-browser university demonstration and acceptance checks.',category:'Web Development',technologies:['React','TypeScript'],requiredSkills:['React'],difficulty:'Beginner',completedWork:['Initial prototype'],remainingWork:['Verify collaboration and delivery'],capacity:3,progress:20,agreementText:'Original owner retains the project. Contributors share only work they are allowed to contribute.'})});const p=await r.json();if(!r.ok)throw Error(JSON.stringify(p));
    const state={owner:owner.user,contributor:contributor.user,password,projectId:p.id,projectTitle:p.title,cleaned:false};
    await mkdir('.local/qa',{recursive:true});await writeFile(statePath,JSON.stringify(state,null,2));console.log(JSON.stringify(state,null,2));
  }
}finally{await db.$disconnect();}
