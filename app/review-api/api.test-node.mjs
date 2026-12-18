import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { api, hash, origin } from "./api.mjs";

test("PostgreSQL review lifecycle, retries and author boundaries", async () => {
  const db = new PGlite();
  const token = "a".repeat(48);
  const server = await api(db,hash(token));
  await new Promise(r => server.listen(0,"127.0.0.1",r));
  const path = "http://127.0.0.1:"+server.address().port+"/notes";
  const id = crypto.randomUUID();
  const note = { author:"Автор", body:"Тест", anchor:{ page:"/regions", title:"Регионы", label:"Заголовок",
    key:"h1", context:"Тема", x:.1, y:.8, width:375, ignored:"secret" } };
  const request = (method="GET", data, key="1", auth=token) => fetch(path + (method==="GET" ? "" : "/"+id),
    {method,headers:{origin,authorization:"Bearer "+auth, "x-author-key":key.repeat(64),"content-type":"application/json"},
      body:data && JSON.stringify(data)});
  try {
    assert.equal((await request("GET",null,"1","b".repeat(48))).status,403);
    assert.equal((await request("POST",{...note,body:" "})).status,400);
    assert.equal((await request("POST",{...note,anchor:{...note.anchor,page:"//example.org"}})).status,400);
    assert.equal((await request("POST",note)).status,200);
    assert.equal((await request("POST",note)).status,200);
    const items = await (await request("GET",null,"2")).json();
    assert.equal(items.length,1);
    assert.equal(items[0].mine,false);
    assert.equal(items[0].owner,undefined);
    assert.equal(items[0].anchor.ignored,undefined);
    const edit = {...note,body:"Изменено",revision:1};
    for (const method of ["PATCH","DELETE"]) assert.equal((await request(method,edit,"2")).status,409);
    assert.equal((await request("PATCH",edit)).status,200);
    assert.equal((await request("PATCH",edit)).status,409);
    assert.equal((await (await request()).json())[0].body,"Изменено");
    assert.equal((await request("DELETE",{revision:2})).status,200);
    assert.deepEqual(await (await request()).json(),[]);
  } finally {
    server.close(); await db.close();
  }
});

test("Threads on existing notes, isolation, ownership, export and deletion", async () => {
  const db = new PGlite();
  const token = "a".repeat(48);
  const noteId = crypto.randomUUID(), otherId = crypto.randomUUID();
  const anchor = {page:"/", title:"Главная", label:"Исследовать", key:"a:1", context:"Светлая", x:0,y:1,width:320};
  // Simulate a populated deployment made before replies were added.
  await db.query(`CREATE TABLE club89_notes (
    id uuid PRIMARY KEY, owner text NOT NULL, author text NOT NULL, body text NOT NULL,
    anchor jsonb NOT NULL, created timestamptz DEFAULT now(), updated timestamptz DEFAULT now(),
    revision integer DEFAULT 1 NOT NULL)`);
  await db.query("INSERT INTO club89_notes(id,owner,author,body,anchor) VALUES ($1,$2,'Клиент','Первая правка',$3)",[noteId,hash("1".repeat(64)),JSON.stringify(anchor)]);
  const server = await api(db,hash(token));
  await new Promise(r => server.listen(0,"127.0.0.1",r));
  const base = "http://127.0.0.1:"+server.address().port+"/notes";
  async function call(path="", method="GET", data, key="1", status=200) {
    const response=await fetch(base+path,{method,headers:{origin,authorization:"Bearer "+token,
      "x-author-key":key.repeat(64),"content-type":"application/json"}, body:data && JSON.stringify(data)});
    assert.equal(response.status,status,method+" "+path);
    return response.ok ? response.json() : response.text();
  }
  const a="/"+noteId,b="/"+otherId,r="/replies/"+crypto.randomUUID(),s="/replies/"+crypto.randomUUID();
  const reply={author:"Илья",body:"Ответ",anchor,owner:"someone else"};
  try {
    assert.deepEqual((await call(a)).replies,[]);
    assert.equal((await call())[0].replyCount,0);
    await call(b+r,"POST",reply,"2",409);
    await call(b,"POST",{author:"Клиент",body:"Другая правка",anchor});
    await call(a+r,"POST",{...reply,body:" "},"2",400);
    await call(a+r,"POST",{...reply,body:"я".repeat(10001)},"2",400);
    const first=await call(a+r,"POST",reply,"2");
    assert.equal(first.mine,true);
    assert.equal(first.anchor,undefined);
    assert.deepEqual(await call(a+r,"POST",reply,"2"),first);
    await call(a+r,"POST",reply,"1",409);
    await call(a+s,"POST",{author:"Клиент",body:"я".repeat(10000)});
    assert.equal((await call())[0].replyCount,2);
    assert.deepEqual((await call(b)).replies,[]);
    const edit={author:"Илья",body:"Исправленный ответ",revision:1};
    for(const method of ["PATCH","DELETE"]){
      await call(a+r,method,edit,"1",409);
      await call(b+r,method,edit,"2",409);
    }
    assert.equal((await call(a+r,"PATCH",edit,"2")).revision,2);
    await call(a+r,"PATCH",edit,"2",409);
    const thread=await call(a);
    assert.equal(thread.body,"Первая правка");
    assert.equal(thread.revision,1);
    assert.deepEqual(thread.replies.map(m=>[m.author,m.mine,m.body.length]),[
      ["Илья",false,edit.body.length],["Клиент",true,10000]]);
    assert.equal(JSON.stringify(thread).includes("owner"),false);
    assert.deepEqual((await call("/export")).find(n=>n.id===noteId),thread);
    await call(a,"DELETE",{revision:1});
    const tombstone=await call(a);
    assert.equal(tombstone.deleted,true);
    assert.equal(tombstone.body,"");
    assert.deepEqual(tombstone.replies,thread.replies);
    await call(a+s,"DELETE",{revision:1});
    await call(a+r,"DELETE",{revision:2},"2");
    await call(a,"GET",undefined,"1",404);
    assert.equal((await call()).length,1);
    assert.equal((await call("/export")).length,1);
    await call(a+r,"POST",reply,"2",409);
  } finally {server.close(); await db.close();}
});
