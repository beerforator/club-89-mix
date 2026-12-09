import { useEffect, useRef, useState } from "react";
import type { Place } from "../domain";
import { distanceMeters } from "../domain";
import { mediaForPhoto, preparePhoto, releasePending } from "../media";
import { Action } from "../ui";

type Coordinates = { lat: number; lon: number };
type Result = { message: string; photo?: string };

function checkLocation(place: Place, coords?: Coordinates) {
  if (!coords) throw Error("В фото нет геоданных. Выберите оригинал снимка с включённой геолокацией.");
  if (!Number.isFinite(coords.lat) || !Number.isFinite(coords.lon) || Math.abs(coords.lat)>90 || Math.abs(coords.lon)>180)
    throw Error("Координаты фото некорректны. Выберите другой снимок.");
  if (distanceMeters(place, coords)>500)
    throw Error("Фото сделано дальше 500 метров от места. Выберите снимок, сделанный рядом.");
}

async function readPhoto(file: File, place: Place) {
  const url = await preparePhoto(file);
  try {
    const { gps } = await import("exifr");
    const coords = await gps(file);
    checkLocation(place, coords && {lat:coords.latitude, lon:coords.longitude});
    const preview = mediaForPhoto(url)!.preview;
    return await new Promise<string>((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(Error("Не удалось прочитать фото."));
      reader.readAsDataURL(preview);
    });
  } finally { releasePending(url); }
}

export function CameraGallery({place, visited, onConfirm, close}:{
  place:Place; visited:boolean; onConfirm:(photo:string)=>Promise<void>; close:()=>void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  useEffect(() => { active.current=true; return () => {active.current=false}; },[]);
  const [busy,setBusy] = useState(false);
  const [result,setResult] = useState<Result>();
  async function check(load:()=>Promise<string>) {
    setBusy(true);
    try {
      const photo=await load();
      if(active.current) setResult({photo,message:"Фото сделано рядом с местом."});
    } catch(e) {
      const message=e instanceof Error && /[А-Яа-я]/.test(e.message) ? e.message : "Не удалось загрузить фото. Выберите другой файл.";
      if(active.current) setResult({message});
    } finally { if(active.current) setBusy(false); }
  }
  return <section className="camera-review" aria-label="Выбор фото">
    <h2>{place.name}</h2>
    <input hidden ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
      const file=e.target.files?.[0]; e.target.value="";
      if(file) void check(()=>readPhoto(file,place));
    }}/>
    {result?.photo && <img src={result.photo} alt="Выбранная фотография"/>}
    <p role="status">{busy ? "Проверяем фото…" : result?.message ?? "Выберите фотографию, сделанную в пределах 500 метров от места."}</p>
    {result?.photo && <Action disabled={busy} onClick={async()=>{
      setBusy(true);
      try { await onConfirm(result.photo!); }
      catch { setBusy(false); setResult({message:"Не удалось сохранить фото. Повторите выбор."}); }
    }}>{visited?"Обновить фото":"Подтвердить посещение"}</Action>}
    <Action secondary disabled={busy} onClick={()=>fileInput.current?.click()}>{result?"Выбрать другое фото":"Выбрать с устройства"}</Action>
    <details><summary>Примеры для демо</summary>
      {["Фото рядом с местом","Без геоданных","Далеко от места","Ошибка загрузки"].map((label,i)=>
        <button className="secondary" disabled={busy} key={label} onClick={()=>void check(async()=>{
          if(i===3) throw Error("Не удалось загрузить фото. Выберите другой файл.");
          checkLocation(place,i===1?undefined:i===2?{lat:place.lat>0?place.lat-1:place.lat+1,lon:place.lon}:place);
          return place.image || "/images/covers/mountains.webp";
        })}>{label}</button>)}
    </details>
    <button className="secondary" onClick={close}>Вернуться к камере</button>
  </section>;
}
