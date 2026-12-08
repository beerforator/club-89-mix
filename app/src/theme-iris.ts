// Distances are in CSS pixels in the captured surface's coordinate system.
type Rect = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
export function irisGeometry(surface: Rect, button: Rect, viewport: {width:number; height:number}) {
  const cx=(button.left+button.right)/2, cy=(button.top+button.bottom)/2;
  const dx=Math.max(Math.abs(cx-Math.max(0,surface.left)),Math.abs(Math.min(viewport.width,surface.right)-cx));
  const dy=Math.max(Math.abs(cy-Math.max(0,surface.top)),Math.abs(Math.min(viewport.height,surface.bottom)-cy));
  return {x:cx-surface.left, y:cy-surface.top, radius:Math.ceil(Math.hypot(dx,dy))+1};
}

// One user-initiated transition at a time. An interruption immediately settles
// on the latest choice, even if the browser has not run its update callback yet.
export function createThemeIris() {
  let interrupt: (()=>void) | undefined;
  function run(button: HTMLButtonElement, next: "light"|"dark", changed: boolean, apply: ()=>void, repeat: ()=>void) {
    const pending = interrupt;
    pending?.();
    const surface=button.closest<HTMLElement>(".device-preview .theme-surface, .app-frame:not(.device-preview)");
    if (pending || !changed || !surface || !button.closest('[data-screen="/profile"]') ||
        !document.startViewTransition || !CSS.supports("view-transition-name: theme-screen") ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply(); return;
    }
    const root=document.documentElement;
    const bounds=button.getBoundingClientRect();
    const {x,y,radius}=irisGeometry(surface.getBoundingClientRect(), bounds, {width:innerWidth,height:innerHeight});
    const listeners=new AbortController();
    // A captured element is not a pointer target. Keep only the button's
    // original hit area available while its screen is a transition snapshot.
    const hit=document.createElement("span");
    hit.setAttribute("aria-hidden","true");
    hit.className="theme-repeat-hit";
    Object.assign(hit.style,{left:bounds.left+"px",top:bounds.top+"px",width:bounds.width+"px",height:bounds.height+"px"});
    hit.onpointerdown=e=>e.preventDefault(); // keep focus on the keyboard control
    hit.onclick=repeat;
    document.body.append(hit);
    let transition: ViewTransition | undefined, committed=false, stopped=false;
    function commit() { if (!committed) { committed=true; apply(); } }
    function cleanup() {
      if (interrupt!==stop) return;
      interrupt=undefined;
      listeners.abort();
      hit.remove();
      delete root.dataset.themeIris;
      for(const key of ["--iris-x","--iris-y","--iris-radius"]) root.style.removeProperty(key);
    }
    function stop() { stopped=true; transition?.skipTransition(); cleanup(); }
    function settle() { stop(); commit(); }
    interrupt=stop;
    root.dataset.themeIris=next;
    root.style.setProperty("--iris-x",x+"px");
    root.style.setProperty("--iris-y",y+"px");
    root.style.setProperty("--iris-radius",radius+"px");
    try {
      transition=document.startViewTransition(()=>{if(!stopped)commit()});
      transition.ready.catch(()=>{}); // skipTransition rejects ready, but still finishes.
      transition.finished.then(cleanup,cleanup);
      const options={signal:listeners.signal};
      window.addEventListener("hashchange",settle,options);
      window.addEventListener("resize",settle,options);
      window.addEventListener("scroll",settle,{...options,capture:true,passive:true});
      matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",settle,options);
    } catch { settle(); }
  }
  return {run, stop:()=>interrupt?.()};
}
