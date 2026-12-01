import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

import { X } from 'lucide-react';

import { api, Project, split, User, Run, accountLabel } from './lib';

export function Modal({title,close,children,error}:{title:string;close:()=>void;children:ReactNode;error?:string}) {

  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {

    const previous = document.activeElement as HTMLElement | null;

    const shell = document.querySelector<HTMLElement>('.app-shell');

    const priorInert = shell?.inert || false;

    const overflow = document.body.style.overflow;

    if (shell) shell.inert = true;

    document.body.style.overflow = 'hidden';

    const frame = requestAnimationFrame(() => (dialog.current?.querySelector<HTMLElement>('input:not([disabled]),textarea:not([disabled]),select:not([disabled])') || dialog.current)?.focus());

    return () => { cancelAnimationFrame(frame); if (shell) shell.inert = priorInert; document.body.style.overflow = overflow; previous?.focus(); };

  }, []);

  return createPortal(<div className="modal-backdrop" onKeyDown={e => {

    if(e.key === 'Escape') { e.preventDefault(); close(); }

    if(e.key === 'Tab') {

      const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],[tabindex="0"]') || []).filter(el => el.getClientRects().length > 0);

      const first = controls[0]; const last = controls[controls.length - 1];

      if (!first) { e.preventDefault(); dialog.current?.focus(); }

      else if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last.focus(); }

      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }

    }

  }}><section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="modal wide-modal"><button className="close-modal icon-button" aria-label="Close dialog" onClick={close}><X/></button><h2>{title}</h2>{error && <p role="alert" className="inline-error">{error}</p>}{children}</section></div>,document.body);

}

export function ProjectForm({project,categories,busy,save}:{project?:Project;categories:string[];busy:boolean;save:(body:unknown)=>void}) {

  const submit = (e:FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); save({ title:f.get('title'), description:f.get('description'), category:f.get('category'), technologies:split(f.get('technologies')), requiredSkills:split(f.get('requiredSkills')), completedWork:split(f.get('completedWork'),'\n'), remainingWork:split(f.get('remainingWork'),'\n'), difficulty:f.get('difficulty'), visibility:f.get('visibility'), progress:Number(f.get('progress')), capacity:Number(f.get('capacity')), agreementText:f.get('agreementText'), abandonmentReason:f.get('abandonmentReason'), blockers:split(f.get('blockers'),'\n'), revivalGoal:f.get('revivalGoal'), repositoryUrl:f.get('repositoryUrl'), demoUrl:f.get('demoUrl'), videoUrl:f.get('videoUrl'), ...(!project ? {status:f.get('status')} : {}) }); };

  const options = [...new Set([...categories,...(project ? [project.category] : [])])];

  return <form onSubmit={submit}><label>Project title<input name="title" defaultValue={project?.title} minLength={5} maxLength={100} required/></label><label>The idea<textarea name="description" defaultValue={project?.description} minLength={30} maxLength={5000} required/></label><div className="form-row"><label>Category<select name="category" defaultValue={project?.category}>{options.map(c=><option key={c}>{c}</option>)}</select></label><label>Difficulty<select name="difficulty" defaultValue={project?.difficulty || 'Intermediate'}>{['Beginner','Intermediate','Advanced'].map(d=><option key={d}>{d}</option>)}</select></label></div><label>Technologies (comma separated)<input name="technologies" defaultValue={project?.technologies.join(', ')} required/></label><label>Required skills (comma separated)<input name="requiredSkills" defaultValue={project?.requiredSkills.join(', ')} placeholder="React, UI design, PostgreSQL"/></label><fieldset className="revival-fields"><legend>Help someone restart this project</legend><label>Why did the project stop?<textarea name="abandonmentReason" maxLength={1500} defaultValue={project?.abandonmentReason} placeholder="Time constraints, a missing teammate, or a technical challenge…"/></label><label>Current blockers (one per line)<textarea name="blockers" maxLength={12500} defaultValue={project?.blockers?.join('\n')} placeholder="Describe specific problems a contributor could help solve"/></label><label>What would a successful revival achieve?<textarea name="revivalGoal" maxLength={1500} defaultValue={project?.revivalGoal}/></label></fieldset><fieldset className="revival-fields"><legend>Project links</legend><label>Repository URL (optional)<input name="repositoryUrl" type="url" maxLength={2048} defaultValue={project?.repositoryUrl} placeholder="https://github.com/your/project"/></label><label>Live demo URL (optional)<input name="demoUrl" type="url" maxLength={2048} defaultValue={project?.demoUrl}/></label><label>Demo video URL (optional)<input name="videoUrl" type="url" maxLength={2048} defaultValue={project?.videoUrl}/></label><p className="muted">Links open externally and may require internet. After saving, add screenshots in Showcase; uploaded screenshots are saved with your project.</p></fieldset><div className="form-row"><label>Completed work (one item per line)<textarea name="completedWork" defaultValue={project?.completedWork.join('\n')}/></label><label>Remaining work (one item per line)<textarea name="remainingWork" defaultValue={project?.remainingWork.join('\n')}/></label></div><div className="form-row"><label>Owner-reported completion (%)<input name="progress" type="number" min={0} max={99} defaultValue={Math.min(project?.progress || 0,99)} required/></label><label>Team capacity, including you<input name="capacity" type="number" min={2} max={20} defaultValue={project?.capacity || 4} required/></label></div><label>Listing and portfolio visibility<select name="visibility" defaultValue={project?.visibility || 'PUBLIC'}><option value="PUBLIC">Public portfolio listing</option><option value="PRIVATE">Listed project, excluded from portfolios</option><option value="UNLISTED">Unlisted project, share by link</option></select></label><p className="muted">Unlisted projects stay out of discovery, matching and portfolios. Anyone with the link can request to join after login; team resources still require membership.</p><label>Contribution conditions<textarea name="agreementText" maxLength={4000} defaultValue={project?.agreementText || ''} placeholder="Describe ownership, usage permissions and contribution expectations before members join."/></label><p className="muted">Conditions are recorded with the application. Joining does not transfer ownership. Changing conditions withdraws pending applications; terms are locked once collaborators join.</p>{!project && <label>Initial status<select name="status"><option value="ACTIVE">Publish and start work</option><option value="PUBLISHED">Publish for recruitment</option><option value="DRAFT">Save as private draft</option></select></label>}<button className="primary" disabled={busy}>{busy?'Saving…':project?'Save project':'Create project'}</button></form>;

}

export function Account({user,run,busy,onUser,onLogout}:{user:User;run:Run;busy:boolean;onUser:(u:User)=>void;onLogout:()=>void}) {

  const [key,setKey] = useState('');

  return <><div className="page-heading"><div><span className="eyebrow">YOUR PROFILE</span><h1>Your skills. Your next chapter.</h1></div></div><div className="detail-grid"><section className="panel"><h2>Profile · {accountLabel(user.role)}</h2><form className="stack-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>onUser(await api<User>('/profile','PATCH',{name:f.get('name'),university:f.get('university'),bio:f.get('bio'),portfolioUrl:f.get('portfolioUrl'),skills:split(f.get('skills')),...(user.role!=='ADMIN'?{role:f.get('role')}:{})})));}}><label>Account type<select name="role" defaultValue={user.role} disabled={user.role==='ADMIN'}>{user.role==='ADMIN'?<option value="ADMIN">Administrator</option>:<><option value="STUDENT">Student</option><option value="FOUNDER">Startup Founder</option></>}</select><span className="muted">Project creators are founders/owners. The Founder account type does not grant ownership of anyone else's project.</span></label><label>Name<input name="name" defaultValue={user.name} minLength={2} maxLength={80} required/></label><label>Email<input value={user.email} disabled/></label><label>University<input name="university" defaultValue={user.university} maxLength={100}/></label><label>Skills (comma separated)<input name="skills" defaultValue={user.skills.join(', ')}/></label><label>Portfolio link (optional)<input name="portfolioUrl" type="url" maxLength={2048} defaultValue={user.portfolioUrl} placeholder="https://your-portfolio.com" autoComplete="url"/></label><label>About you<textarea name="bio" defaultValue={user.bio} maxLength={1000}/></label><button className="primary" disabled={busy}>Save profile</button></form></section><section className="panel"><h2>Account recovery</h2><p>Generate a recovery key and save it somewhere private. It is displayed once. A new key replaces the old key.</p><form className="stack-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>setKey((await api<{key:string}>('/profile/recovery-key','POST',{password:f.get('password')})).key));}}><label>Current password<input name="password" type="password" autoComplete="current-password" required/></label><button className="secondary" disabled={busy}>Generate recovery key</button></form>{key&&<div role="status" className="recovery-key"><strong>Save this key now</strong><code>{key}</code></div>}<h3>Change password</h3><form className="stack-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{await api('/profile/password','POST',{currentPassword:f.get('currentPassword'),password:f.get('password')});onLogout();});}}><label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required/></label><label>New password<input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required/></label><button className="secondary" disabled={busy}>Change password & sign out</button></form></section></div>{user.role!=='ADMIN'&&<section className="panel section-gap"><h2>Deactivate account</h2><p>Your records are preserved. An administrator can reactivate your account.</p><form className="task-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{await api('/profile/deactivate','POST',{password:f.get('password'),confirmation:f.get('confirmation')});onLogout();});}}><input aria-label="Password for deactivation" name="password" type="password" placeholder="Current password" required/><input aria-label="Deactivation confirmation" name="confirmation" placeholder="Type DEACTIVATE" pattern="DEACTIVATE" required/><button className="secondary" disabled={busy}>Deactivate account</button></form></section>}</>;

}



