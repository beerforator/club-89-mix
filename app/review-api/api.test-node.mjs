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
