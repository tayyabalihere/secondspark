import { spawn } from 'node:child_process';
const guard = new URL('./offline-guard.mjs', import.meta.url).href;
const child=spawn(process.execPath,[process.env.npm_execpath,'run','dev'],{stdio:'inherit',windowsHide:true,env:{...process.env,NODE_OPTIONS:`${process.env.NODE_OPTIONS||''} --import=${guard}`.trim()}});
child.on('exit',code=>{process.exitCode=code||0;});
child.on('error',error=>{console.error(error);process.exitCode=1;});
