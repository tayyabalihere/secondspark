import { FormEvent, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { api, User, accountLabel } from './lib';
type Message={seq:number;senderId:string;text:string;createdAt:string};
type Thread={id:string;peer:{id:string;name:string;role:string};projectId:string|null;projectTitle:string;lastMessageAt:string;lastMessage:Message|null;unread:number;peerReadThrough:number;blockedByMe:boolean;canSend:boolean};
type Page={messages:Message[];hasMore:boolean;peerReadThrough:number};
type Props={user:User;initialId:string|null;profile:(id:string)=>void;project:(id:string)=>void;unreadChanged:()=>void};
const merge=(a:Message[],b:Message[])=>[...new Map([...a,...b].map(m=>[m.seq,m])).values()].sort((x,y)=>x.seq-y.seq);
const time=(s:string)=>new Date(s).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
export function Chats({user,initialId,profile,project,unreadChanged}:Props){
  const [threads,setThreads]=useState<Thread[]>([]);const [selected,setSelected]=useState<string|null>(initialId);
  const [messages,setMessages]=useState<Message[]>([]);const [search,setSearch]=useState('');const [filter,setFilter]=useState('all');
  const [drafts,setDrafts]=useState<Record<string,string>>({});const [error,setError]=useState('');const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState(false);const [older,setOlder]=useState(false);const [loadingOlder,setLoadingOlder]=useState(false);const [peerRead,setPeerRead]=useState(0);
  const box=useRef<HTMLDivElement>(null);const nearBottom=useRef(true);const latest=useRef(0);const readThrough=useRef(0);
  const pending=useRef<{chatId:string;text:string;clientId:string}|null>(null);
  const selectedRef=useRef(selected);selectedRef.current=selected;
  useEffect(()=>{if(initialId)setSelected(initialId);},[initialId]);
  useEffect(()=>{
    let active=true;let polling=false;
    const load=async()=>{if(polling)return;polling=true;try{const rows=await api<Thread[]>('/chats');if(active){setThreads(rows);setLoading(false);setSelected(id=>id||rows[0]?.id||null);}}catch(e){if(active){setError((e as Error).message);setLoading(false);}}finally{polling=false;}};
    load();const timer=setInterval(load,2500);return()=>{active=false;clearInterval(timer);};
  },[user.id]);
  useEffect(()=>{
    setMessages([]);setOlder(false);setPeerRead(0);setError('');latest.current=0;readThrough.current=0;nearBottom.current=true;
    if(!selected)return;let active=true;let polling=false;
    const load=async()=>{if(polling)return;polling=true;try{
      const data=await api<Page>(`/chats/${selected}/messages${latest.current?`?after=${latest.current}`:''}`);
      if(!active)return;
      const initial=latest.current===0;
      if(data.messages.length){latest.current=Math.max(latest.current,...data.messages.map(m=>m.seq));setMessages(prev=>merge(prev,data.messages));}
      if(initial)setOlder(data.hasMore);setPeerRead(data.peerReadThrough);
      if(latest.current>readThrough.current&&document.visibilityState==='visible'){
        const through=latest.current;await api(`/chats/${selected}/read`,'POST',{through});if(active){readThrough.current=through;unreadChanged();}
      }
    }catch(e){if(active)setError((e as Error).message);}finally{polling=false;}};
    load();const timer=setInterval(load,2000);return()=>{active=false;clearInterval(timer);};
  },[selected,user.id]);
  useEffect(()=>{if(nearBottom.current&&box.current)box.current.scrollTop=box.current.scrollHeight;},[messages[messages.length-1]?.seq]);
  const current=threads.find(t=>t.id===selected);
  async function earlier(){if(!selected||!messages.length||loadingOlder)return;const id=selected;setLoadingOlder(true);setError('');const height=box.current?.scrollHeight||0;try{const data=await api<Page>(`/chats/${selected}/messages?before=${messages[0].seq}`);if(selectedRef.current!==id)return;setMessages(prev=>merge(data.messages,prev));setOlder(data.hasMore);requestAnimationFrame(()=>{if(box.current&&selectedRef.current===id)box.current.scrollTop+=box.current.scrollHeight-height;});}catch(e){if(selectedRef.current===id)setError((e as Error).message);}finally{setLoadingOlder(false);}}
  async function send(e:FormEvent){e.preventDefault();if(!selected||sending||!current?.canSend)return;const text=(drafts[selected]||'').trim();if(!text)return;setSending(true);setError('');
    if(pending.current?.chatId!==selected||pending.current.text!==text)pending.current={chatId:selected,text,clientId:crypto.randomUUID()};
    const id=selected;try{const message=await api<Message>(`/chats/${id}/messages`,'POST',{text,clientId:pending.current.clientId});if(selectedRef.current===id){setMessages(prev=>merge(prev,[message]));nearBottom.current=true;}setDrafts(prev=>({...prev,[id]:''}));pending.current=null;setThreads(await api<Thread[]>('/chats'));unreadChanged();}catch(e){if(selectedRef.current===id)setError((e as Error).message);}finally{setSending(false);}
  }
  async function toggleBlock(){if(!current)return;setSending(true);setError('');try{await api(`/chats/${current.id}/block`,'POST',{blocked:!current.blockedByMe});setThreads(await api<Thread[]>('/chats'));}catch(e){setError((e as Error).message);}finally{setSending(false);}}
  const visible=threads.filter(t=>(filter!=='unread'||t.unread>0)&&(filter!=='founders'||t.peer.role==='FOUNDER')&&`${t.peer.name} ${t.projectTitle}`.toLowerCase().includes(search.toLowerCase()));
  return <><div className="page-heading"><div><span className="eyebrow">CONNECT BEFORE YOU CONTRIBUTE</span><h1>Chats</h1><p>Talk privately with founders, owners and contributors. Conversations stay here before and after joining a team.</p></div></div>
    <div className="chat-layout"><section className="panel chat-inbox" aria-label="Conversation inbox"><h2>Your conversations</h2><label>Search chats<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Person or project"/></label><label>Show conversations<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All conversations</option><option value="founders">Startup founders</option><option value="unread">Unread</option></select></label><div className="thread-list">{visible.map(t=><button key={t.id} className={`thread-row ${selected===t.id?'selected':''}`} aria-pressed={selected===t.id} aria-label={`Chat with ${t.peer.name} about ${t.projectTitle||'direct conversation'}`} disabled={sending} onClick={()=>setSelected(t.id)}><span className="thread-title">{t.peer.name}{t.unread>0&&<b className="chat-count">{t.unread}</b>}</span><span className="thread-role">{accountLabel(t.peer.role)}</span><span className="thread-project">{t.projectTitle||'Direct conversation'}</span><span className="thread-preview">{t.lastMessage?`${t.lastMessage.senderId===user.id?'You: ':''}${t.lastMessage.text}`:'Start the conversation'}</span><time>{time(t.lastMessageAt)}</time></button>)}</div>{loading?<p>Loading conversations…</p>:!visible.length&&<p className="muted">{threads.length?'No conversations match these filters.':'Open a project and choose Chat with founder, or use the chat button on a contributor profile.'}</p>}</section>
    <section className="panel chat-conversation" aria-label="Private conversation">{current?<><header className="chat-heading"><div><button className="text-button" onClick={()=>profile(current.peer.id)}>{current.peer.name}</button><span className="chat-role">{accountLabel(current.peer.role)}</span><p>{current.projectTitle||'Direct conversation'}{current.projectId&&<button className="text-button" onClick={()=>project(current.projectId!)}>View project</button>}</p></div><button className="secondary" disabled={sending} onClick={toggleBlock}>{current.blockedByMe?'Unblock account':'Block account'}</button></header>
      <div ref={box} className="chat-messages" role="log" aria-label="Message history" aria-live="polite" aria-relevant="additions" onScroll={()=>{if(box.current)nearBottom.current=box.current.scrollHeight-box.current.scrollTop-box.current.clientHeight<80;}}>{older&&<button className="secondary earlier-messages" disabled={loadingOlder} onClick={earlier}>{loadingOlder?'Loading…':'Load earlier messages'}</button>}{messages.map(m=><article className={`chat-message ${m.senderId===user.id?'mine':'theirs'}`} key={m.seq}><strong>{m.senderId===user.id?'You':current.peer.name}</strong><p>{m.text}</p><small>{time(m.createdAt)}{m.senderId===user.id?` · ${m.seq<=Math.max(peerRead,current.peerReadThrough)?'Read':'Sent'}`:''}</small></article>)}{!messages.length&&<p className="chat-empty">Ask about the project, explain your skills, or discuss how you could help.</p>}</div>
      {error&&<p className="inline-error" role="alert">{error}</p>}{!current.canSend&&<p className="chat-disabled">{current.blockedByMe?'You blocked this account. Unblock to resume messaging.':'Messaging is currently unavailable for this account.'}</p>}<form className="chat-composer" onSubmit={send}><label>Message to {current.peer.name}<textarea value={drafts[current.id]||''} onChange={e=>setDrafts(prev=>({...prev,[current.id]:e.target.value}))} placeholder="Write your message…" maxLength={4000} rows={3} disabled={sending||!current.canSend} required/></label><div><small>{(drafts[current.id]||'').length}/4000 · Only the two participants can access this chat.</small><button className="primary" disabled={sending||!current.canSend||!(drafts[current.id]||'').trim()}><Send size={16}/>{sending?'Sending…':'Send message'}</button></div></form></>:<div className="empty-state"><MessageCircle/><h2>Choose a conversation</h2><p>Your founder and contributor chats will appear here.</p>{error&&<p role="alert">{error}</p>}</div>}</section></div></>;
}
