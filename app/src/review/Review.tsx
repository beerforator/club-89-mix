import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { go, Icon } from "../ui";
import { locate, pinpoint, sheet } from "./anchor";
import { exportNotes, request, type Note } from "./client";
import "./review.css";

function Panel({ title, close, children }: {title:string; close:()=>void; children:ReactNode}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  },[]);
  return <dialog ref={dialog} className="review-panel" aria-label={title}
    onCancel={e=>{e.preventDefault(); close();}} onClick={e=>{
      if (e.target === dialog.current) {
        const r = dialog.current.getBoundingClientRect();
        if (e.clientY<r.top || e.clientY>r.bottom || e.clientX<r.left || e.clientX>r.right) close();
      }
    }}>
    <header><h2>{title}</h2><button onClick={close} aria-label="Закрыть комментарии"><Icon name="close"/></button></header>
    {children}
  </dialog>;
}
function displayDate(value:string) {
  return new Date(value).toLocaleString("ru",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
}
const authorName = "club89-review-name";
function savedName() {
  try { return localStorage.getItem(authorName) || ""; } catch { return ""; }
}
export default function Review({token,page,role}:{token:string; page:string; role:string}) {
  const [modal,setModal] = useState(sheet);
  const [view,setView] = useState<"closed"|"list"|"pick"|"edit"|"delete"|"show">("closed");
  const [all,setAll] = useState(false);
  const [notes,setNotes] = useState<Note[]>([]);
  const [draft,setDraft] = useState<Note>();
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);
  const [saving,setSaving] = useState(false);
  const [hint,setHint] = useState("");
  const version = useRef(0);
  const current = notes.filter(n=>n.anchor.page===page);
  const list = all ? notes : current;
  const refresh = useCallback(async ()=>{
    const seq = ++version.current;
    setLoading(true);
    setError("");
    try {
      const result = await request<Note[]>(token);
      if (seq===version.current) setNotes(result);
    } catch(e) {
      if (seq===version.current) setError((e as Error).message);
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
    if (view!=="pick") return;
    const select = (event: MouseEvent) => {
      const el=event.target;
      if (!(el instanceof Element) || el.closest("[data-review]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const anchor = pinpoint(el,page,role,event.clientX,event.clientY);
      setDraft({id:crypto.randomUUID(),author:savedName(),body:"",anchor,mine:true,revision:0,created:"",updated:""});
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
  },[view,page,role]);

  useEffect(()=>{
    if (view!=="show" || !draft) return;
    const a = draft.anchor;
    const el = a.page===page && locate(a);
    setHint(el ? a.label : "Откройте нужное состояние · "+a.context);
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
  },[view,draft,page,modal]);

  async function save() {
    if (!draft || saving) return;
    setError(""); setSaving(true);
    const deleting = view==="delete";
    try {
      const note = await request<Note>(token,deleting?"DELETE":draft.revision?"PATCH":"POST",draft);
      if (!deleting) try { localStorage.setItem(authorName,note.author); } catch { /* optional */ }
      setNotes(old=>deleting ? old.filter(n=>n.id!==draft.id) : [note,...old.filter(n=>n.id!==note.id)]);
      setDraft(undefined);
      setView("list");
      void refresh();
    } catch(e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  function openList() {
    setView("list");
    if(!loading) void refresh();
  }
  const slot=modal || document.querySelector(".review-slot");
  if (!slot) return null;
  const choosing = view==="pick" || view==="show";
  return <>
    {createPortal(choosing ?
      <div className="review-tip" data-review="" role="status">
        <span>{view==="pick"?"Нажмите на элемент":hint}</span>
        <button onClick={openList}>{view==="pick"?"Отмена":"К списку"}</button>
      </div> :
      <button className="review-trigger" data-review="" aria-label="Комментарии" aria-haspopup="dialog"
        title="Комментарии" onClick={openList}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          <path d="M20.5 13.5a4 4 0 0 1-4 4h-6l-5.5 4v-4.4a4 4 0 0 1-2-3.6v-6a4 4 0 0 1 4-4h9.5a4 4 0 0 1 4 4zM7.5 9h8M7.5 12.5h5"/>
        </svg>
        {current.length>0 && <small>{current.length}</small>}
      </button>,slot)}
    {view==="list" && <Panel title="Комментарии" close={()=>setView("closed")}>
      <button className="primary" onClick={()=>setView("pick")}><Icon name="plus"/>Указать на экране</button>
      <div className="photo-tabs" role="group" aria-label="Комментарии по страницам">
        <button aria-pressed={!all} onClick={()=>setAll(false)}>Здесь · {current.length}</button>
        <button aria-pressed={all} onClick={()=>setAll(true)}>Все · {notes.length}</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && !notes.length && <p role="status">Подключаемся к обсуждению…</p>}
      {!loading && !error && !list.length && <p>Пока нет комментариев. Нажмите «Указать на экране» и выберите нужный элемент</p>}
      {list.map(n=><article key={n.id}>
        <header><strong>{n.author}</strong><small>{displayDate(n.updated)}{n.revision>1?" · изм.":""}</small></header>
        <button className="review-link" onClick={()=>{
          if (modal && n.anchor.page!==page) { setError("Сначала закройте окно «"+modal.getAttribute("aria-label")+"»"); return; }
          setDraft(n);
          if (n.anchor.page!==page && n.anchor.page!=="/onboarding") go(n.anchor.page);
          setView("show");
        }}>{n.anchor.title} · {n.anchor.label}<Icon name="arrow"/></button>
        <small>{n.anchor.context} · {n.anchor.width} px</small>
        <p>{n.body}</p>
        {n.mine && <footer>
          <button onClick={()=>{setDraft(n);setError("");setView("edit");}}>Изменить</button>
          <button onClick={()=>{setDraft(n);setError("");setView("delete");}}>Удалить</button>
        </footer>}
      </article>)}
      <footer>
        <button disabled={loading} onClick={()=>void refresh()}>Обновить</button>
        <button disabled={!notes.length || !!error} onClick={()=>exportNotes(notes)}>Скачать все</button>
      </footer>
      <small>Ссылка из адресной строки даёт доступ ко всем комментариям</small>
    </Panel>}
    {draft && (view==="edit" || view==="delete") && <Panel
      title={view==="delete"?"Удалить комментарий?":draft.revision?"Изменить комментарий":"Новый комментарий"}
      close={()=>{if(!saving) openList();}}>
      <small>{draft.anchor.title} · {draft.anchor.label}</small>
      <form onSubmit={e=>{e.preventDefault(); void save();}}>
        {view==="edit" ? <>
          <label>Ваше имя<input value={draft.author} required maxLength={48} placeholder="Имя или псевдоним"
            onChange={e=>setDraft({...draft,author:e.target.value})}/></label>
          <label>Комментарий<textarea required maxLength={2000} rows={4} value={draft.body}
            onChange={e=>setDraft({...draft,body:e.target.value})} placeholder="Что нужно изменить?"/></label>
          <small>Видно всем по ссылке обсуждения. Править и удалять можно в этом браузере</small>
        </> : <p>{draft.body}</p>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={!draft.body.trim() || !draft.author.trim() || saving}>
          {saving?"Подождите…":view==="delete"?"Удалить":draft.revision?"Сохранить":"Отправить"}
        </button>
        <button type="button" disabled={saving} onClick={openList}>Отмена</button>
      </form>
    </Panel>}
  </>;
}
