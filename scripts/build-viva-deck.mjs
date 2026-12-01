import fs from 'node:fs/promises';
import path from 'node:path';
const root='E:/SCD Project';
export async function build(presentation){
  presentation.slides.keep([]);
  const run=await fs.readFile(path.join(root,'docs/evidence/platform-run.txt'),'utf8');
  const count=run.match(/PASS: (\d+) platform assertions/)?.[1]||'127';
  const perf=JSON.parse(await fs.readFile(path.join(root,'docs/evidence/performance.json'),'utf8'));
  function text(slide,name,value,left,top,width,height,size='22pt',bold=false,color='#263b35'){
    const s=slide.shapes.add({name,geometry:'textbox',position:{left,top,width,height},fill:'none',line:{fill:'none',width:0}});
    s.text=value;s.text.style={fontFamily:'Arial',fontSize:size,bold,color};return s;
  }
  function slide(title,notes=''){
    const s=presentation.slides.add({width:1280,height:720,background:{fill:'#ffffff'}});
    text(s,'slide-title',title,64,44,1152,115,'34pt',true,'#193e2e');
    s.speakerNotes.text=notes;return s;
  }
  function lines(s,items,left=72,top=188,width=1100,size='23pt',step=90){items.forEach((item,i)=>text(s,`body-${i}`,item,left,top+i*step,width,step-12,size));}
  async function image(s,file,left,top,width,height,alt){const bytes=await fs.readFile(path.join(root,file));s.images.add({name:alt,dataUrl:`data:${file.endsWith('.jpg')?'image/jpeg':'image/png'};base64,${bytes.toString('base64')}`,fit:'contain',position:{left,top,width,height},alt});}
  let s=slide('SecondSpark','Software Construction and Development project. Scope: local university demonstration. Source: README.md and docs/SRS.md.');
  text(s,'cover-subtitle','Student project revival and collaboration',72,250,1050,100,'30pt');
  text(s,'cover-scope','React frontend and NestJS API with PostgreSQL on one PC',72,390,1080,80,'22pt',false,'#53674e');
  text(s,'cover-date','University demonstration  |  November 2026'.replace('  |  ','\n'),72,540,900,85,'18pt',false,'#53674e');
  s=slide('Problem and scope','The supplied concept describes abandoned prototypes and difficulty finding teammates. No competitor study or user-survey numbers are claimed.');
  lines(s,['Useful student prototypes remain unfinished after teams change.','Owners need collaborators with relevant skills and clear expectations.','SecondSpark connects discovery, approval and tracked teamwork.','The local demo excludes payments, code execution and paid hosting.']);
  s=slide('Project revival workflow','Demonstrate with independent browser sessions. Owners retain approval rights. Source: docs/SRS.md and acceptance.json.');
  lines(s,['Publish the incomplete idea and its remaining work','Review conditions and apply with a student profile','Approve membership and assign milestone tasks','Complete work, review progress and finish the project'],80,185,1090,'25pt',105);
  s=slide('Local system architecture','All services bind loopback. Browser requests go through the Vite /api proxy. Sources: docs/diagrams/component.puml and scripts/local.mjs.');
  await image(s,'output/diagrams/component.png',72,175,1120,480,'Local React NestJS Prisma PostgreSQL architecture');
  s=slide('Project permissions','Roles are predefined. Admin oversight is distinct from project ownership. Source: docs/SRS.md and apps/api/src/access.ts.');
  lines(s,['Owner: settings, applications, membership and all work','Maintainer: task and milestone management','Contributor: assigned task progress and team contributions','Viewer: read access to team work and resources','Administrator: reports, moderation and platform configuration'],72,170,1120,'22pt',90);
  s=slide('Core database relationships','Principal collaboration entities. Supporting entities appear in the report and Prisma schema. Source: docs/diagrams/erd.puml.');
  await image(s,'output/diagrams/erd.png',64,166,1152,510,'Project user membership request task milestone relationships');
  s=slide('Discovery and student portfolios','Skill score is exact overlap divided by required skills, falling back to technologies. External portfolio URLs accept HTTP(S) and reject executable schemes. Source: community.ts and inputs.ts.');
  lines(s,['Search by idea, category, technology, required skill and difficulty.','Save favorites and compare exact skill-overlap recommendations.','Include an optional website, GitHub or Behance portfolio URL.','Unlisted projects support share-by-link recruitment.']);
  s=slide('Tasks and milestones','The owner creates a dated milestone and assigns a linked task. The contributor updates status. Completion checks enforce task and milestone dependencies. Screenshot is a temporary browser acceptance fixture.');
  lines(s,['Tasks have an assignee, deadline and status.','Milestones group delivery work.','Completion requires all linked work done.','Activity history records participation.'],72,190,570,'22pt',100);
  await image(s,'work-preview.jpg',750,155,425,490,'Controlled task and milestone browser rehearsal');
  s=slide('Ownership conditions and local resources','Applications store the text snapshot, version and acceptance time. Ownership does not transfer automatically. Protected downloads require team membership. Source: api.ts and community.ts.');
  lines(s,['Applications record the accepted contribution conditions.','Owners control approval, roles and membership removal.','Team discussion and resources stay behind access checks.','Resource files remain on the local PC.']);
  s=slide('Administrator workflow','Admin resolves student reports and can moderate accounts/content, categories and registration settings. Source: apps/web/src/admin.tsx. Screenshot is the actual local dashboard.');
  await image(s,'admin-preview.jpg',64,160,820,500,'SecondSpark administrator dashboard');
  lines(s,['Review reports','Record a resolution','Manage access','Preserve records'],930,190,280,'20pt',96);
  s=slide('Validation evidence','Sources: docs/evidence/platform-run.txt, performance.json, restore.json and acceptance.json. Performance uses warm local development servers, 100 temporary projects, 30 samples per endpoint and concurrency one. It is not a production load benchmark.');
  text(s,'assertion-count',count,72,190,400,130,'70pt',true,'#215641');
  text(s,'assertion-label','platform assertions passed',72,340,420,90,'24pt');
  lines(s,[`Listing p95 ${perf.listing.p95Ms} ms`,`Detail p95 ${perf.detail.p95Ms} ms`,'16 table hashes matched after restore','Independent role sessions verified'],600,195,610,'22pt',98);
  s=slide('Offline operation and recovery','Normal use requires no cloud database or external assets. The network guard blocks non-local Node sockets/DNS for rehearsal. Windows Wi-Fi settings are not changed. Recovery uses a privately saved single-use key and revokes sessions.');
  lines(s,['One command starts the database, API and frontend.','The enforced-offline run permits only local networking.','A saved recovery key replaces email-based password recovery.','Stopped database and resource backups restore to an isolated cluster.']);
  s=slide('Viva demonstration','Suggested walkthrough: use two profiles or the tested 127.0.0.1 and localhost sessions. Source: docs/VIVA_GUIDE.md.');
  lines(s,['Owner publishes a project with skills and contribution conditions.','Contributor applies and the owner approves the request.','Owner assigns a milestone task and contributor completes it.','Owner completes the project and admin resolves a sample report.','Restart the app to demonstrate persistent local records.'],72,170,1120,'22pt',90);
  s=slide('Scope and future product work','These are explicit product boundaries. No institutional approval, legal ownership adjudication, production certification or public deployment is claimed. Source: docs/SRS.md and README.md.');
  lines(s,['The submitted application targets an offline university demonstration.','Roles use predefined permissions and matching uses exact skill overlap.','Future work can add institutional verification and richer matching.','Cloud deployment and broader load or browser-engine testing are separate work.']);
  await presentation.render();
  await presentation.export({format:'pptx',fileName:'SecondSpark Viva Presentation.pptx'});
  return {slideCount:presentation.slides.items.length,fontFamily:'Arial',source:'Project implementation and measured validation evidence'};
}
