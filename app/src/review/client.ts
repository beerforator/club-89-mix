import type { Anchor } from "./anchor";
export type Message = {
  id: string; author: string; body: string; mine: boolean;
  revision: number; created: string; updated: string;
};
export type Note = Message & { anchor: Anchor; deleted: boolean; replyCount?: number };
export type Thread = Note & { replies: Message[] };
export const messageLimit = 10000;
export class ThreadUnavailable extends Error {}
const url = import.meta.env.DEV ? "http://127.0.0.1:5192" : "https://club89-review-35a80c8.onrender.com";
const authorKey = "club89-review-author";
function identity() {
  const stored = localStorage.getItem(authorKey);
  if (stored) return stored;
  const key = (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-","");
  localStorage.setItem(authorKey, key);
  return key;
}
async function request<T>(token:string, path:string, method="GET", note?: Note | Message): Promise<T> {
  let secret;
  try { secret = identity(); } catch { throw Error("Разрешите хранение данных сайта для работы с комментариями"); }
  const response = await fetch(url + "/notes" + path, {
    method, credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(85000),
    headers: {Authorization:"Bearer " + token, "X-Author-Key":secret, "Content-Type":"application/json"},
    body:note && JSON.stringify({ author:note.author, body:note.body,
      anchor:"anchor" in note ? note.anchor : undefined, revision:note.revision }),
  }).catch(() => null);
  if (response?.status===403) throw Error("Проверьте ссылку для обсуждения");
  if (response?.status===404) throw new ThreadUnavailable("Обсуждение недоступно");
  if (response?.status===409) throw Error("Сообщение изменено или удалено. Откройте обсуждение заново");
  if (response?.status===429) throw Error("Повторите через минуту");
  if (!response?.ok || !response.headers.get("content-type")?.includes("application/json"))
    throw Error("Нет связи с сервером. Попробуйте ещё раз");
  return response.json();
}
export const getNotes = (token:string) => request<Note[]>(token,"");
export const getThread = (token:string, id:string) => request<Thread>(token,"/"+id);
export function writeMessage(token:string, message:Note | Message, deleting:boolean, parentId?:string) {
  const path = parentId ? "/"+parentId+"/replies/"+message.id : "/"+message.id;
  return request<Message>(token,path,deleting ? "DELETE" : message.revision ? "PATCH" : "POST",message);
}
export async function exportNotes(token: string) {
  const notes = await request<Thread[]>(token,"/export");
  const data = notes.map(({mine:_,replies,...n})=>({...n, url:location.origin+"/#"+n.anchor.page,
    replies:replies.map(({mine:_,...r})=>r)}));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  a.download = "club89-comments-"+new Date().toISOString().slice(0,10)+".json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
