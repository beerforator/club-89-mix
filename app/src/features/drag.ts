import { useRef, type PointerEvent, type MouseEvent } from "react";
export function useDrag(move?: (direction:number)=>void) {
  const start=useRef<{x:number;y:number;scroll:number;dragged:boolean}|null>(null), suppress=useRef(false);
  return {
    onDragStart:(e:React.DragEvent)=>e.preventDefault(),
    onPointerDown(e:PointerEvent<HTMLElement>) {
      suppress.current=false;
      if(e.button || !e.isPrimary || (move && (e.target as Element).closest("button")) || (!move && e.pointerType!=="mouse")) return;
      start.current={x:e.clientX,y:e.clientY,scroll:e.currentTarget.scrollLeft,dragged:false};
    },
    onPointerMove(e:PointerEvent<HTMLElement>) {
      const s=start.current;if(!s || !(e.buttons&1))return;
      const dx=e.clientX-s.x;
      if(!s.dragged && Math.abs(dx)>8 && Math.abs(dx)>Math.abs(e.clientY-s.y)){s.dragged=true;e.currentTarget.setPointerCapture(e.pointerId)}
      if(s.dragged && !move)e.currentTarget.scrollLeft=s.scroll-dx;
    },
    onPointerUp(e:PointerEvent<HTMLElement>) {
      const s=start.current;start.current=null;if(!s?.dragged)return;
      suppress.current=true;if(Math.abs(e.clientX-s.x)>32)move?.(e.clientX<s.x?1:-1);
    },
    onPointerCancel(){start.current=null},
    onClickCapture(e:MouseEvent){if(suppress.current && e.detail){e.preventDefault();e.stopPropagation()}suppress.current=false},
  };
}
