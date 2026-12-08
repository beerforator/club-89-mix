import {useId} from "react";
import {regions} from "../regions";
export function RegionSelect({value,onChange,error,required=false}:{value:string;onChange:(v:string)=>void;error?:string;required?:boolean}){
 const id=useId();
 return <label>Регион<input aria-label="Регион" list={id} type="search" value={value} placeholder="Название региона" onChange={e=>onChange(e.target.value)} aria-required={required} aria-invalid={!!error}/><datalist id={id}>{regions.map(r=><option key={r.code} value={r.name}/>)}</datalist>{error&&<small className="error">{error}</small>}</label>;
}
