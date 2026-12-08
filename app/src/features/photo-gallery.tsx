import {useState, type ReactNode} from "react";
import {Photo} from "../ui";
import {useDrag} from "./drag";
export function PhotoGallery({images,name,children}:{images:string[];name:string;children?:ReactNode}){
  const [i,set]=useState(0),n=images.length,current=Math.min(i,Math.max(0,n-1));
  const drag=useDrag(d=>{if(n>1)set((current+d+n)%n)});
  return <div className="detail-gallery" {...drag} aria-label={"Фотографии: "+name}><Photo large image={images[current]||""} name={name}/>{children}
    {n>1&&<div className="gallery-dots">{images.map((_,j)=><button key={j} onClick={()=>set(j)} aria-current={j===current?"true":undefined} aria-label={"Фото "+(j+1)}><i/></button>)}</div>}
  </div>
}
