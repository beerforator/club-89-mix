import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon20CommentOutline } from "@vkontakte/icons";
import { createPortal } from "react-dom";
import { go, Icon } from "../ui";
import { locate, pinpoint, sheet } from "./anchor";
import { exportNotes, getNotes, getThread, messageLimit, ThreadUnavailable, writeMessage, type Message, type Note, type Thread } from "./client";
import { Conversation } from "./Conversation";
import "./review.css";

function Panel({ title, close, back, children }: {
  title:string; close:()=>void; back?:()=>void; children:ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  },[]);
  return <dialog ref={dialog} className={back ? "review-panel review-discussion" : "review-panel"} aria-label={title}
    onCancel={e=>{e.preventDefault(); (back ?? close)();}} onClick={e=>{
      if (e.target === dialog.current) {
        const r = dialog.current.getBoundingClientRect();
        if (e.clientY<r.top || e.clientY>r.bottom || e.clientX<r.left || e.clientX>r.right) close();
      }
    }}>
    <header>
      {back && <button onClick={back} aria-label="К списку"><Icon name="back"/></button>}
      <h2>{title}</h2>
      <button onClick={close} aria-label="Закрыть комментарии"><Icon name="close"/></button>
    </header>
    {children}
  </dialog>;
}
function newMessage(author:string): Message {
  return {id:crypto.randomUUID(), author, body:"", mine:true, revision:0, created:"", updated:""};
}
const authorName = "club89-review-name";
function savedName() {
  try { return localStorage.getItem(authorName) || ""; } catch { return ""; }
}
export default function Review({token,page,role}:{token:string; page:string; role:string}) {
  const [modal,setModal] = useState(sheet);
  const [view,setView] = useState<"closed"|"list"|"pick"|"thread"|"edit"|"delete"|"show">("closed");
  const [all,setAll] = useState(false);
  const [notes,setNotes] = useState<Note[]>([]);
  const [draft,setDraft] = useState<Message | Note>();
  const [thread,setThread] = useState<Thread>();
  const [selected,setSelected] = useState("");
  const [name,setName] = useState(savedName);
  const [replies,setReplies] = useState<Record<string,Message>>({});
  const [readError,setReadError] = useState("");
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);
  const [saving,setSaving] = useState(false);
  const [hint,setHint] = useState("");
  const version = useRef(0);
  const current = notes.filter(n=>n.anchor.page===page);
  const list = all ? notes : current;
  const original = draft && thread && ("anchor" in draft ? thread : thread.replies.find(r=>r.id===draft.id));
  const replyDraft = replies[selected];
  const refresh = useCallback(async ()=>{
    const seq = ++version.current;
    setLoading(true);
    setReadError("");
    try {
      const result = await getNotes(token);
      if (seq===version.current) setNotes(result);
    } catch(e) {
      if (seq===version.current) setReadError((e as Error).message);
    } finally { if (seq===version.current) setLoading(false); }
  },[token]);
  useEffect(()=>{
    void refresh();
    const observer = new MutationObserver(()=>setModal(sheet()));
    observer.observe(document.getElementById("root")!,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
    return ()=>{ observer.disconnect(); version.current++; };
  },[refresh]);
  useEffect(()=>{
    if(view!=="list") return;
    const update = ()=>{ if (!document.hidden && !loading && !error) void refresh(); };
    const timer = setInterval(update,30000);
    window.addEventListener("focus",update);
    return ()=>{ clearInterval(timer); window.removeEventListener("focus",update); };
  },[view,loading,error,refresh]);
  useEffect(()=>{
    if (view!=="thread" || saving) return;
    let stopped = false, pending = false;
    const update = async () => {
      if (stopped || pending || document.hidden) return;
      pending = true;
      try {
        const result = await getThread(token,selected);
        if (!stopped) { setThread(result); setReadError(""); }
      } catch(e) {
        if (stopped) return;
        setReadError((e as Error).message);
        if (e instanceof ThreadUnavailable) {
          stopped = true;
          setThread(undefined);
        }
      } finally { pending = false; }
    };
    void update();
    const timer = setInterval(update,4000);
    document.addEventListener("visibilitychange",update);
    return ()=>{
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange",update);
    };
  },[view,saving,selected,token]);
  useEffect(()=>{
    if (view!=="pick") return;
    const select = (event: MouseEvent) => {
      const el=event.target;
      if (!(el instanceof Element) || el.closest("[data-review]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const anchor = pinpoint(el,page,role,event.clientX,event.clientY);
      setDraft({...newMessage(name),anchor,deleted:false});
      setError("");
      setView("edit");
    };
    const stop = (e:Event) => {
      if ((e.target as Element)?.closest?.("[data-review]")) return;
      e.stopImmediatePropagation();
      if (e.type === "mousedown") e.preventDefault();
    };
    const escape = (e:KeyboardEvent) => {
      if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); setView("closed"); }
    };
    document.documentElement.classList.add("review-picking");
    document.addEventListener("click",select,true);
    document.addEventListener("mousedown",stop,true);
    document.addEventListener("pointerdown",stop,true);
    document.addEventListener("keydown",escape,true);
    return ()=>{
      document.documentElement.classList.remove("review-picking");
      document.removeEventListener("click",select,true);
      document.removeEventListener("mousedown",stop,true);
      document.removeEventListener("pointerdown",stop,true);
      document.removeEventListener("keydown",escape,true);
    };
  },[view,page,role,name]);

  useEffect(()=>{
    if (view!=="show" || !thread) return;
    const a = thread.anchor;
    const el = a.page===page && locate(a);
    setHint(el ? a.label : "Элемент сейчас не виден");
    if (!el) return;
    el.scrollIntoView({block:"center",inline:"nearest"});
    el.classList.add("review-target");
    const pin = document.createElement("span");
    pin.className = "review-pin";
    pin.setAttribute("aria-hidden","true");
    (modal || document.body).appendChild(pin);
    function position() {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewport = (modal || document.querySelector(".app-scroll"))?.getBoundingClientRect();
      const left = rect.left + rect.width*a.x, top = rect.top + rect.height*a.y;
      pin.style.left=left+"px"; pin.style.top=top+"px";
      pin.hidden = !el.isConnected || !!viewport && (top<viewport.top || top>viewport.bottom);
    }
    position();
    window.addEventListener("resize",position);
    document.addEventListener("scroll",position,true);
    return ()=>{
      pin.remove(); el.classList.remove("review-target");
      window.removeEventListener("resize",position);
      document.removeEventListener("scroll",position,true);
    };
  },[view,thread,page,modal]);

  function openList() {
    if (saving) return;
    setThread(undefined);
    setDraft(undefined);
    setError("");
    setView("list");
    if(!loading) void refresh();
  }
  function discuss(id:string) {
    setSelected(id);
    setThread(undefined);
    setError("");
    setReadError("");
    setReplies(previous => previous[id] ? previous : {...previous,[id]:newMessage(name)});
    setView("thread");
  }
  function locateComment() {
    if (!thread) return;
    const target = thread.anchor.page;
    if (modal && target!==page) {
      setError("Сначала закройте окно «"+modal.getAttribute("aria-label")+"»");
      return;
    }
    setError("");
    if (target!==page && target!=="/onboarding") go(target);
    setView("show");
  }
  function cancelEditor() {
    if (saving) return;
    setError("");
    setDraft(undefined);
    if (thread) setView("thread");
    else openList();
  }
  async function save(message:Message | Note) {
    if (saving) return;
    const deleting = view==="delete";
    const root = "anchor" in message;
    setError(""); setSaving(true);
    try {
      const result = await writeMessage(token,message,deleting,root ? undefined : selected);
      if (!deleting) {
        setName(result.author);
        try { localStorage.setItem(authorName,result.author); } catch { /* optional */ }
      }
      setDraft(undefined);
      const empty = thread && (root ? !thread.replies.length : thread.deleted && thread.replies.length===1);
      if (!thread || (deleting && empty)) {
        setThread(undefined);
        setView("list");
      } else {
        if (root) {
          setThread(deleting ? {...thread,deleted:true,author:"",body:"",mine:false} : {...thread,...result});
        } else {
          const updated = deleting ? thread.replies.filter(r=>r.id!==message.id) :
            message.revision ? thread.replies.map(r=>r.id===message.id ? result : r) : [...thread.replies,result];
          setThread({...thread,replies:updated});
          if (!message.revision) setReplies(old=>({...old,[selected]:newMessage(result.author)}));
        }
        setView("thread");
      }
      void refresh();
    } catch(e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  function close() {
    if (!saving) { setView("closed"); setError(""); setThread(undefined); }
  }
  const slot=modal || document.querySelector(".review-slot");
  if (!slot) return null;
  const choosing = view==="pick" || view==="show";
  return <>
    {createPortal(choosing ?
      <div className="review-tip" data-review="" role="status">
        <span>{view==="pick"?"Нажмите на элемент":hint}</span>
        {view==="pick" ? <button onClick={openList}>Отмена</button> :
          <button onClick={()=>setView("thread")}>К обсуждению</button>}
      </div> :
      <button className="review-trigger" data-review="" aria-label="Комментарии" aria-haspopup="dialog"
        title="Комментарии" onClick={openList}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          <path d="M20.5 13.5a4 4 0 0 1-4 4h-6l-5.5 4v-4.4a4 4 0 0 1-2-3.6v-6a4 4 0 0 1 4-4h9.5a4 4 0 0 1 4 4zM7.5 9h8M7.5 12.5h5"/>
        </svg>
        {current.length>0 && <small>{current.length}</small>}
      </button>,slot)}
    {view==="list" && <Panel key="list" title="Комментарии" close={close}>
      <button className="primary" onClick={()=>setView("pick")}><Icon name="plus"/>Указать на экране</button>
      <div className="photo-tabs" role="group" aria-label="Комментарии по страницам">
        <button aria-pressed={!all} onClick={()=>setAll(false)}>Здесь</button>
        <button aria-pressed={all} onClick={()=>setAll(true)}>Все</button>
      </div>
      {(error || readError) && <p role="alert">{error || readError}</p>}
      {loading && !notes.length && <p role="status">Подключаемся к обсуждению…</p>}
      {!loading && !readError && !list.length && <p>Пока нет комментариев</p>}
      {list.map(n=><article key={n.id} className="review-card">
        <button onClick={()=>discuss(n.id)}>
          <strong>{n.deleted ? "Комментарий удалён" : n.author}</strong>
          <span className="review-count">
            <Icon20CommentOutline aria-hidden />
            {n.replyCount ? <span aria-label={"Ответов: "+n.replyCount}>{n.replyCount}</span> : null}
          </span>
          {!n.deleted && <span className="review-preview">{n.body}</span>}
        </button>
      </article>)}
      <footer>
        <button disabled={loading} onClick={()=>{ setError(""); void refresh(); }}>Обновить</button>
        <button disabled={!notes.length || !!readError} onClick={()=>void exportNotes(token)
          .catch(e=>setError(e.message))}>Скачать все</button>
      </footer>
    </Panel>}
    {view==="thread" && <Panel key="thread" title="Обсуждение" back={openList} close={close}>
      {thread ? <Conversation thread={thread} draft={replyDraft} needsName={!name}
        onChange={reply=>setReplies(old=>({...old,[selected]:reply}))}
        onSend={()=>void save({...replyDraft,author:name || replyDraft.author})}
        onEdit={item=>{setDraft(item);setError("");setView("edit");}}
        onLocate={locateComment} saving={saving} error={error || readError} />
        : readError ? <p role="alert">{readError}</p> : <p role="status">Загрузка…</p>}
    </Panel>}
    {draft && (view==="edit" || view==="delete") && <Panel key={view}
      title={view==="delete"?"Удалить сообщение?":draft.revision?"Изменить сообщение":"Новый комментарий"}
      close={cancelEditor}>
      <form className="review-editor" onSubmit={e=>{e.preventDefault(); void save(draft);}}>
        {view==="edit" ? <>
          <label>Ваше имя<input value={draft.author} required maxLength={48} placeholder="Имя или псевдоним"
            onChange={e=>setDraft({...draft,author:e.target.value})}/></label>
          <label>{"anchor" in draft ? "Комментарий" : "Ответ"}
            <textarea required maxLength={messageLimit} rows={5} value={draft.body}
              onChange={e=>setDraft({...draft,body:e.target.value})} placeholder="Введите текст"/></label>
        </> : <p className="review-preview">{draft.body}</p>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={saving || (view==="edit" && (!draft.body.trim() || !draft.author.trim()))}>
          {saving?"Подождите…":view==="delete"?"Удалить":draft.revision?"Сохранить":"Отправить"}
        </button>
        <footer>
          <button type="button" disabled={saving} onClick={cancelEditor}>Отмена</button>
          {view==="edit" && original &&
            <button className="review-danger" type="button" disabled={saving}
              onClick={()=>{setError("");setDraft(original);setView("delete");}}>Удалить</button>}
        </footer>
      </form>
    </Panel>}
  </>;
}
