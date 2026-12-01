/// <reference types="vite/client" />
import React, { useEffect, useRef, useState } from 'react';

import { createRoot } from 'react-dom/client';

import { Compass, Layers3, Bell, LogOut, Flame, UserRound, Heart, Sparkles, Shield, Flag, Plus, Search, FolderOpen, MessageCircle, Menu, SlidersHorizontal, Code2, Sprout, Smartphone, CheckCircle2 } from 'lucide-react';

import { api, Project, User, Detail, Notification, Match, Report, Run, Insights, accountLabel, initials, split } from './lib';

import { Modal, ProjectForm, Account } from './forms';

import { ProjectDetail } from './detail';

import { Admin } from './admin';

import { Chats } from './chat';

import './chat.css';

import { CommunityInsights, Metrics, RevivalStories, GettingStarted } from './discovery';

import './style.css';

import './expanded.css';

import './discovery.css';
import './theme.css';
import './motion.css';
import './creative.css';
import { useWorkspaceMotion } from './motion';

import { discoveryOrder, openPlaces } from './discovery-list';

function App(){

  const [user,setUser]=useState<User|null>(null);
  const currentUserId=useRef(user?.id);currentUserId.current=user?.id;

  const [projects,setProjects]=useState<Project[]>([]);

  const [workspace,setWorkspace]=useState<Project[]>([]);

  const [categories,setCategories]=useState<string[]>([]);

  const [favorites,setFavorites]=useState<string[]>([]);

  const [matches,setMatches]=useState<Match[]>([]);

  const [page,setPage]=useState('explore');
  const [mobileMenu,setMobileMenu]=useState(false);

  const [chatId,setChatId]=useState<string|null>(null); const [unreadChats,setUnreadChats]=useState(0);

  const [collection,setCollection]=useState('all'); const [sort,setSort]=useState('newest');

  const [insights,setInsights]=useState<Insights|null>(null); const [refreshKey,setRefreshKey]=useState(0);

  const [detail,setDetail]=useState<Detail|null>(null);
  const motionRoot=useWorkspaceMotion(`${page}:${page==='detail'?detail?.id||'':''}`);

  const [query,setQuery]=useState(''); const [category,setCategory]=useState('All projects');

  const [technology,setTechnology]=useState(''); const [skill,setSkill]=useState(''); const [difficulty,setDifficulty]=useState('');

  const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(true);

  const [notice,setNotice]=useState('');

  const [auth,setAuth]=useState<'login'|'register'|'recover'|null>(null);

  const [editor,setEditor]=useState<Project|'new'|null>(null);

  const [notifications,setNotifications]=useState<Notification[]>([]);

  const [reports,setReports]=useState<Report[]>([]);

  const [portfolio,setPortfolio]=useState<{user:User;projects:{id:string;title:string;role:string;status:string;technologies:string[];completedTasks:number}[]}|null>(null);

  const run:Run=async(fn)=>{if(busy)return false;setBusy(true);setError('');try{await fn();return true;}catch(e){setError(e instanceof Error?e.message:'Something went wrong.');return false;}finally{setBusy(false);}};

  useEffect(()=>{if(!mobileMenu)return;const previous=document.activeElement as HTMLElement|null;const frame=requestAnimationFrame(()=>document.querySelector<HTMLElement>('#workspace-navigation nav button')?.focus());const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMobileMenu(false);};document.addEventListener('keydown',key);return()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',key);previous?.focus();};},[mobileMenu]);
  const refreshCategories=async()=>setCategories((await api<{name:string}[]>('/categories')).map(c=>c.name));

  async function refresh(){const [list,stats]=await Promise.all([api<Project[]>('/projects'),api<Insights>('/insights')]);setProjects(list);setInsights(stats);setRefreshKey(k=>k+1);if(user){const [w,f,m,n]=await Promise.all([api<Project[]>('/workspace/projects'),api<string[]>('/favorites'),api<Match[]>('/matches'),api<Notification[]>('/notifications')]);setWorkspace(w);setFavorites(f);setMatches(m);setNotifications(n);}}

  useEffect(()=>{Promise.all([api<Project[]>('/projects').then(setProjects),api<Insights>('/insights').then(setInsights),refreshCategories(),api<User>('/auth/me').then(setUser).catch(()=>{})]).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);

  useEffect(()=>{if(user)refresh().catch(e=>setError(e.message));else{setWorkspace([]);setFavorites([]);setMatches([]);setNotifications([]);}},[user]);

  useEffect(()=>{if(!user)return;const timer=setInterval(()=>api<Notification[]>('/notifications').then(setNotifications).catch(()=>{}),30000);return()=>clearInterval(timer);},[user]);

  useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),4500);return()=>clearTimeout(t);},[notice]);

  function signedOut(){setMobileMenu(false);setChatId(null);setUnreadChats(0);setPortfolio(null);history.replaceState(null,'',location.pathname+location.search);setUser(null);setDetail(null);setPage('explore');setNotice('You are signed out.');}

  function navigate(target:string){setMobileMenu(false);history.replaceState(null,'',location.pathname+location.search);if(!['explore','insights','stories'].includes(target)&&!user){setAuth('login');return;}setPage(target);setDetail(null);setError('');if(user&&target!=='admin')run(async()=>{await refresh();if(target==='reports')setReports(await api<Report[]>('/reports/mine'));});}

  async function openProject(id:string){setMobileMenu(false);history.replaceState(null,'',location.pathname+location.search+'#project/'+id);if(!user){setAuth('login');return;}await run(async()=>{setDetail(await api<Detail>(`/projects/${id}`));setPage('detail');await api(`/projects/${id}/view`,'POST');});}

  async function reloadDetail(){if(detail)setDetail(await api<Detail>(`/projects/${detail.id}`));await refresh();}

  useEffect(()=>{if(loading)return;const id=location.hash.match(/^#project\/([A-Za-z0-9_-]+)$/)?.[1];if(!id)return;if(!user){setAuth('login');return;}api<Detail>(`/projects/${id}`).then(async p=>{setDetail(p);setPage('detail');await api(`/projects/${id}/view`,'POST');}).catch(e=>setError(e.message));},[user,loading]);

  const showPortfolio=(id:string)=>{run(async()=>setPortfolio(await api(`/portfolio/${id}`)));};

  const refreshUnread=()=>{const id=user?.id;if(id)api<{unread:number}>('/chats/unread').then(data=>{if(currentUserId.current===id)setUnreadChats(data.unread);}).catch(()=>{});};

  useEffect(()=>{if(!user){setUnreadChats(0);return;}let active=true;const load=()=>api<{unread:number}>('/chats/unread').then(data=>{if(active)setUnreadChats(data.unread);}).catch(()=>{});load();const timer=setInterval(load,5000);return()=>{active=false;clearInterval(timer);};},[user?.id]);

  const openChat=(userId:string,projectId?:string)=>{if(!user){setAuth('login');return;}run(async()=>{const conversation=await api<{id:string}>('/chats','POST',{userId,...(projectId?{projectId}:{})});setPortfolio(null);setDetail(null);setChatId(conversation.id);setPage('chats');history.replaceState(null,'',location.pathname+location.search);refreshUnread();});};

  const base=page==='workspace'?workspace:projects;

  const filtered=base.filter(p=>(collection!=='open'||openPlaces(p)>0)&&(collection!=='revived'||p.status==='COMPLETED')&&(category==='All projects'||category===p.category)&&(!technology||p.technologies.includes(technology))&&(!skill||p.requiredSkills.includes(skill))&&(!difficulty||p.difficulty===difficulty)&&`${p.title} ${p.description} ${p.technologies.join(' ')} ${p.requiredSkills.join(' ')}`.toLowerCase().includes(query.toLowerCase())&&(page!=='favorites'||favorites.includes(p.id))&&(page!=='matches'||matches.some(m=>m.projectId===p.id))).sort((a,b)=>page==='matches'?(matches.find(m=>m.projectId===b.id)?.score||0)-(matches.find(m=>m.projectId===a.id)?.score||0):discoveryOrder(a,b,sort));

  function browseInsight(kind:'category'|'technology',value:string){setQuery('');setSkill('');setDifficulty('');setCollection('all');setSort('newest');setCategory(kind==='category'?value:'All projects');setTechnology(kind==='technology'?value:'');navigate('explore');}

  const nav=[{id:'explore',name:'Explore projects',Icon:Compass},{id:'stories',name:'Revival stories',Icon:Sparkles},{id:'insights',name:'Community insights',Icon:Compass},{id:'workspace',name:'My workspace',Icon:Layers3},{id:'favorites',name:'Saved projects',Icon:Heart},{id:'matches',name:'Skill matches',Icon:Sparkles},{id:'chats',name:'Chats',Icon:MessageCircle},{id:'notifications',name:'Notifications',Icon:Bell},{id:'profile',name:'My profile',Icon:UserRound},{id:'reports',name:'My reports',Icon:Flag},...(user?.role==='ADMIN'?[{id:'admin',name:'Administrator',Icon:Shield}]:[])];

  const titles:Record<string,string>={explore:'Your next chapter.',workspace:'Your projects, moving forward.',favorites:'Ideas worth coming back to.',matches:'Find a project for your skills.'};

  return <div className={`app-shell ${mobileMenu?'menu-open':''}`}><aside id="workspace-navigation" className="sidebar" onKeyDown={e=>{if(e.key==='Escape')setMobileMenu(false);}}><button className="brand" aria-label="SecondSpark home" onClick={()=>navigate('explore')}><span className="brand-icon"><Flame size={24}/></span><span>Second<span className="brand-light">Spark</span><small>IDEAS DESERVE ANOTHER CHANCE</small></span></button><div className="nav-caption">WORKSPACE</div><nav>{nav.map(({id,name,Icon})=><button key={id} disabled={busy} aria-label={name} className={page===id?'active':''} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={19}/><span>{name}</span>{id==='chats'&&unreadChats>0&&<b className="nav-count">{unreadChats}</b>}{id==='notifications'&&notifications.some(n=>!n.readAt)&&<b className="nav-count">{notifications.filter(n=>!n.readAt).length}</b>}</button>)}</nav><div className="sidebar-note"><Sparkles size={24}/><h3>Your next big thing might already exist.</h3><p>Bring your skills. Give an unfinished idea a new beginning.</p></div><div className="local-badge"><span/> SecondSpark workspace<small>BUILD · CONNECT · REVIVE</small></div>{user?<div className="profile"><span className="avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><small>{accountLabel(user.role)}</small></div><button className="icon-button" aria-label="Log out" onClick={()=>run(async()=>{await api('/auth/logout','POST');signedOut();})}><LogOut size={18}/></button></div>:<button className="primary full" aria-label="Log in to collaborate" onClick={()=>setAuth('login')}>Log in</button>}</aside>

  <main><header className="topbar"><div className="welcome"><span className="welcome-avatar" aria-hidden="true">{user?initials(user.name):<Flame size={19}/>}</span><div><strong>{user?`Hello, ${user.name.split(' ')[0]}`:'Hello, builder'}</strong><span>{new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</span></div></div><span className="top-label">{nav.find(n=>n.id===page)?.name||'Project workspace'}</span><button className="icon-button" aria-label="Refresh workspace" onClick={()=>run(async()=>{await refresh();if(detail)setDetail(await api<Detail>(`/projects/${detail.id}`));})}><Layers3 size={19}/></button><button className="icon-button" aria-label="Open notifications" onClick={()=>navigate('notifications')}><Bell size={19}/></button></header><div className="page-content" ref={motionRoot}>{error&&<div role="alert" className="error"><span>{error}</span><button aria-label="Dismiss error" onClick={()=>setError('')}>Dismiss</button></div>}

  {page==='detail'&&detail&&user?<ProjectDetail key={detail.id} p={detail} user={user} run={run} busy={busy} error={error} reload={reloadDetail} edit={()=>setEditor(detail)} open={openProject} chat={openChat} portfolio={showPortfolio} back={()=>navigate('explore')}/>:page==='chats'&&user?<Chats user={user} initialId={chatId} profile={showPortfolio} project={openProject} unreadChanged={refreshUnread}/>:page==='stories'?<RevivalStories open={openProject} refreshKey={refreshKey}/>:page==='insights'?<CommunityInsights data={insights} filter={browseInsight}/>:page==='profile'&&user?<Account key={user.id} user={user} run={run} busy={busy} onUser={u=>{setUser(u);setNotice('Profile saved.');}} onLogout={signedOut}/>:page==='admin'&&user?.role==='ADMIN'?<Admin run={run} busy={busy} error={error} refreshCategories={refreshCategories}/>:page==='reports'?<><h1>My reports</h1><section className="panel">{reports.length?reports.map(r=><article className="request" key={r.id}><div><strong>{r.project.title}</strong><p>{r.reason}</p><p>{r.resolution||'Awaiting administrator review.'}</p></div><span className="status-pill">{r.status}</span></article>):<p>You have not reported any projects.</p>}</section></>:page==='notifications'?<><div className="page-heading"><div><span className="eyebrow">STAY IN THE LOOP</span><h1>Notifications</h1><p>Applications, assigned work and deadline reminders.</p></div><button className="secondary" disabled={busy} onClick={()=>run(async()=>{await api('/notifications/read','PATCH',{});await refresh();})}>Mark all read</button></div><section className="panel">{notifications.length?notifications.map(n=><article className={`notification ${n.readAt?'':'unread'}`} key={n.id}><Bell size={18}/><div><p>{n.message}</p><small>{new Date(n.createdAt).toLocaleString()}</small></div>{!n.readAt&&<button className="text-button" disabled={busy} onClick={()=>run(async()=>{await api('/notifications/read','PATCH',{id:n.id});await refresh();})}>Mark read</button>}</article>):<div className="empty-state"><h2>You're all caught up</h2><p>Updates will appear here.</p></div>}</section></>:<>

  <div className={`page-heading ${page==='explore'?'explore-heading':''}`}><div><span className="eyebrow">YOUR NEXT CHAPTER</span><h1>{titles[page]||titles.explore}</h1><p>{page==='matches'?'Exact matching against your profile skills. Update your profile to improve results.':page==='workspace'?'Your owned projects, drafts, archives and joined teams.':'Find your next collaboration.'}</p></div><button className="primary" aria-label="Publish a project" onClick={()=>user?setEditor('new'):setAuth('login')}><Plus size={18}/><span>Publish a project</span></button></div>

  {page==='explore'&&<section className="hero"><div className="hero-copy"><span className="hero-label">WHERE IDEAS GET A SECOND LIFE</span><h2>Build what<br/><em>comes next.</em></h2><p>Pick a project. Find your people. <br/>Make something that matters.</p><div className="hero-actions"><button onClick={()=>document.getElementById('project-search')?.focus()}>Find your next project</button><button className="hero-secondary" onClick={()=>navigate('stories')}>See revival stories</button></div><div className="hero-proof"><span><Code2 size={15}/> Real projects</span><span><UserRound size={15}/> Student-led teams</span></div></div><div className="hero-art" aria-hidden="true"><div className="orbit"/><div className="orbit orbit-two"/><div className="hero-visual"><div className="spark-sculpture"><i className="sculpture-ring ring-orange"/><i className="sculpture-ring ring-ink"/><i className="sculpture-ring ring-pink"/><i className="sculpture-ring ring-yellow"/><i className="sculpture-ring ring-silver"/><span className="sculpture-shadow"/></div><span className="sculpture-caption"><Sparkles size={14}/> Make your next move.</span></div></div></section>}

  {page==='explore'&&insights&&<Metrics data={insights}/>}

  {page==='explore'&&user&&<GettingStarted user={user} workspace={workspace} profile={()=>navigate('profile')} publish={()=>setEditor('new')} explore={()=>{setCollection('open');document.getElementById('project-search')?.focus();}}/>}

  {page==='explore'&&!user&&<section className="panel introduction"><h2>How SecondSpark works</h2><div className="similar-grid"><section><h3>Discover an unfinished idea</h3><p>Review the existing work, blockers and skills the project needs.</p></section><section><h3>Find your team</h3><p>Create a profile, review contribution conditions and apply with a plan.</p></section><section><h3>Finish and share the revival</h3><p>Complete tasks and milestones together, then document the result.</p></section></div><button className="primary" onClick={()=>setAuth('register')}>Join SecondSpark</button></section>}

  <div className="section-title project-title"><div><span className="eyebrow">FIND YOUR NEXT BUILD</span><h2>{page==='workspace'?'My workspace':page==='matches'?'Recommended for your skills':'Project collection'} <span>{filtered.length}</span></h2><p className="collection-caption">A fresh start for an unfinished idea.</p></div></div><div className="discovery-toolbar"><div className="filters"><div className="category-tabs">{['All projects',...categories].map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="search"><Search size={17}/><input id="project-search" aria-label="Search projects or skills" placeholder="Search projects or skills…" value={query} onChange={e=>setQuery(e.target.value)}/></div></div><div className="discovery-controls"><label>Collection<select aria-label="Project collection" value={collection} onChange={e=>setCollection(e.target.value)}><option value="all">All listed projects</option><option value="open">Needs contributors</option><option value="revived">Successfully revived</option></select></label><label>Sort projects<select value={sort} onChange={e=>setSort(e.target.value)} disabled={page==='matches'}><option value="newest">Recently added</option><option value="active">Recently updated</option><option value="places">Most open places</option></select></label>{page==='matches'&&<p className="muted">Skill matches are ordered by overlap.</p>}</div><details className="filter-details"><summary><SlidersHorizontal size={16}/> More filters{(technology||skill||difficulty)&&<span className="filter-count">{[technology,skill,difficulty].filter(Boolean).length}</span>}</summary><div className="advanced-filters"><label>Technology<select value={technology} onChange={e=>setTechnology(e.target.value)}><option value="">All technologies</option>{[...new Set(base.flatMap(p=>p.technologies))].sort().map(t=><option key={t}>{t}</option>)}</select></label><label>Required skill<select value={skill} onChange={e=>setSkill(e.target.value)}><option value="">All required skills</option>{[...new Set(base.flatMap(p=>p.requiredSkills))].sort().map(s=><option key={s}>{s}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="">All difficulties</option>{['Beginner','Intermediate','Advanced'].map(d=><option key={d}>{d}</option>)}</select></label><button className="text-button" onClick={()=>{setQuery('');setCategory('All projects');setTechnology('');setSkill('');setDifficulty('');setCollection('all');setSort('newest');}}>Clear filters</button></div></details></div>

  {loading?<div className="empty-state">Finding the next spark…</div>:filtered.length?<div className="project-grid">{filtered.map((p,i)=><article className={`project-card project-tone-${p.category==='AI & Data'?'sage':p.category==='Mobile App'?'lilac':'sand'}`} key={p.id}>{p.images?.[0]?<img className="project-cover" loading="lazy" src={`/api/showcase/${p.images[0].id}`} alt={p.images[0].caption||`${p.title} preview`}/>:<div className="project-art" aria-hidden="true"><span className="art-monogram">{initials(p.title)}</span><div className="art-orbit"/>{p.category==='AI & Data'?<Sprout/>:p.category==='Mobile App'?<Smartphone/>:<Code2/>}<span className="art-category">{p.category}</span></div>}<div className="card-top"><div className={`project-icon tone-${i%3}`} aria-hidden="true">{initials(p.title)}</div><span className={`status-pill status-${p.status.toLowerCase()}`}>{p.status==='COMPLETED'&&<CheckCircle2 size={12}/ >}{p.status.replaceAll('_',' ')}</span>{user&&<button className={`icon-button ${favorites.includes(p.id)?'saved':''}`} aria-label={`${favorites.includes(p.id)?'Unsave':'Save'} ${p.title}`} disabled={busy} onClick={()=>run(async()=>{await api(`/projects/${p.id}/favorite`,'POST',{saved:!favorites.includes(p.id)});await refresh();})}><Heart size={19} fill={favorites.includes(p.id)?'currentColor':'none'}/></button>}</div><span className="card-category">{p.category} · {p.difficulty}</span><h3><button className="card-link" onClick={()=>openProject(p.id)}>{p.title}</button></h3><p>{p.description}</p>{p.abandonmentReason&&<p className="card-blocker"><strong>Why it paused:</strong> {p.abandonmentReason}</p>}<div className="tags">{p.technologies.map(t=><span key={t}>{t}</span>)}</div>{page==='matches'&&<p className="match-label">{matches.find(m=>m.projectId===p.id)?.score}% skill overlap · {matches.find(m=>m.projectId===p.id)?.matched.join(', ')}</p>}<div className="tags required-skill-tags">{p.requiredSkills.slice(0,4).map(t=><span key={t}>Needs {t}</span>)}</div><div className="progress-meta"><span>Owner-reported progress</span><strong>{p.progress}%</strong></div><div className="progress"><i style={{width:`${p.progress}%`}}/></div><div className="card-footer"><span className="card-owner"><span className="owner-avatar" aria-hidden="true">{initials(p.owner.name)}</span><span><small>Founder</small>{p.owner.name}</span></span><span className={`card-openings ${openPlaces(p)>0?'has-places':''}`}>{p.recruiting&&['ACTIVE','PUBLISHED'].includes(p.status)?`${Math.max(0,p.capacity-(p._count?.members||1))} open places`:'Applications closed'}</span></div><button className="secondary card-open" disabled={busy} onClick={()=>openProject(p.id)}>View project</button></article>)}</div>:<div className="empty-state"><FolderOpen/><h2>No projects here yet</h2><p>{page==='matches'?'Add skills to your profile to find matching opportunities.':page==='favorites'?'Save a project from Explore to find it here.':'Try different filters, publish a project, or join a team.'}</p></div>}<footer><span>SecondSpark · Every great project starts somewhere. Some start twice.</span></footer></>}

  </div></main>
  {mobileMenu&&<button className="mobile-menu-overlay" aria-label="Close workspace menu" onClick={()=>setMobileMenu(false)}/>}
  <nav className="mobile-dock" aria-label="Quick navigation">{[{id:'explore',name:'Explore',Icon:Compass},{id:'workspace',name:'Workspace',Icon:Layers3},{id:'chats',name:'Chats',Icon:MessageCircle},{id:'profile',name:'Profile',Icon:UserRound}].map(({id,name,Icon})=><button key={id} disabled={busy} aria-label={`Open ${name}`} className={page===id?'active':''} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}><Icon/><span>{name}</span>{id==='chats'&&unreadChats>0&&<b className="chat-count">{unreadChats}</b>}</button>)}<button id="mobile-menu-button" aria-label="Open workspace menu" aria-expanded={mobileMenu} aria-controls="workspace-navigation" className={mobileMenu?'active':''} onClick={()=>setMobileMenu(v=>!v)}><Menu/><span>Menu</span></button></nav>

  {notice&&<div role="status" className="toast">{notice}</div>}

  {auth&&<Modal title={auth==='register'?'Find your second spark.':auth==='recover'?'Recover your account':'Welcome back, builder.'} close={()=>setAuth(null)} error={error}><p>{auth==='recover'?'Use the recovery key you saved from My profile. It is consumed after a successful reset. Suspended accounts need administrator help.':'Continue your next collaboration.'}</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{if(auth==='recover'){await api('/auth/recover','POST',{email:f.get('email'),key:f.get('key'),password:f.get('password')});setAuth('login');setNotice('Password reset. Log in with your new password.');return;}setUser(await api<User>(`/auth/${auth}`,'POST',{email:f.get('email'),password:f.get('password'),...(auth==='register'?{name:f.get('name'),university:f.get('university'),portfolioUrl:f.get('portfolioUrl'),skills:split(f.get('skills')),role:f.get('role')}:{})}));setAuth(null);setNotice('You are signed in.');});}}>{auth==='register'&&<><label>Account type<select name="role" defaultValue="STUDENT"><option value="STUDENT">Student</option><option value="FOUNDER">Startup Founder</option></select><span className="muted">Creating a project makes you its founder/owner. Founders can also contribute to other projects.</span></label><label>Your name<input name="name" minLength={2} maxLength={80} autoComplete="name" required/></label><label>University<input name="university" maxLength={100}/></label><label>Portfolio link (optional)<input name="portfolioUrl" type="url" maxLength={2048} placeholder="https://your-portfolio.com" autoComplete="url"/><span className="muted">Add your personal website, GitHub, Behance or another portfolio page.</span></label><label>Skills (comma separated)<input name="skills" placeholder="React, Python, UI design"/></label></>}<label>Email<input name="email" type="email" autoComplete="email" required/></label>{auth==='recover'&&<label>Recovery key<input name="key" minLength={20} maxLength={100} required/></label>}<label>{auth==='recover'?'New password':'Password'}<input name="password" type="password" minLength={auth==='login'?1:8} maxLength={128} autoComplete={auth==='login'?'current-password':'new-password'} required/></label><button className="primary full" disabled={busy}>{busy?'Please wait…':auth==='recover'?'Reset password':auth==='register'?'Create account':'Log in'}</button></form><div className="auth-links"><button className="text-button" onClick={()=>{setError('');setAuth(auth==='register'?'login':'register');}}>{auth==='register'?'Already a member? Log in':'Create an account'}</button><button className="text-button" onClick={()=>{setError('');setAuth(auth==='recover'?'login':'recover');}}>{auth==='recover'?'Back to login':'Forgot password?'}</button></div></Modal>}

  {editor&&<Modal title={editor==='new'?'Share your unfinished idea.':'Edit your project'} close={()=>setEditor(null)} error={error}><ProjectForm project={editor==='new'?undefined:editor} categories={categories} busy={busy} save={body=>run(async()=>{const p=await api<Project>(editor==='new'?'/projects':`/projects/${editor.id}`,editor==='new'?'POST':'PATCH',body);await refresh();setUser(await api<User>('/auth/me'));setEditor(null);setDetail(await api<Detail>(`/projects/${p.id}`));setPage('detail');setNotice('Project saved.');})}/></Modal>}

  {portfolio&&<Modal title={`${portfolio.user.name}'s portfolio`} close={()=>setPortfolio(null)}><div className="profile-chat-actions"><span className="status-pill">{accountLabel(portfolio.user.role)}</span>{user&&user.id!==portfolio.user.id&&<button className="primary" disabled={busy} onClick={()=>openChat(portfolio.user.id)}><MessageCircle size={17}/>Chat with {portfolio.user.name}</button>}</div><p>{portfolio.user.university}</p><p className="description">{portfolio.user.bio}</p>{portfolio.user.portfolioUrl&&<p><a href={portfolio.user.portfolioUrl} target="_blank" rel="noopener noreferrer">Open external portfolio</a></p>}<div className="tags">{portfolio.user.skills.map(s=><span key={s}>{s}</span>)}</div><p className="muted">Public projects only. Private projects, drafts and archives are excluded.</p>{portfolio.projects.map(p=><article className="notification" key={p.id}><div><strong>{p.title}</strong><p>{p.role.toLowerCase()} · {p.status} · {p.completedTasks} completed assigned tasks</p></div></article>)}{!portfolio.projects.length&&<p>No public contributions yet.</p>}</Modal>}

  </div>;

}

const root=createRoot(document.getElementById('root')!);
root.render(<React.StrictMode><App/></React.StrictMode>);
if(import.meta.hot)import.meta.hot.dispose(()=>root.unmount());





