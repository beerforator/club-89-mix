import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

export const hash = value => createHash("sha256").update(value).digest("hex");
export const origin = "https://club-89-mix.onrender.com";

function clean(data) {
  const { author, body, anchor } = data ?? {};
  const string = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
  if (!string(author, 48) || !string(body, 2000) || !anchor) return;
  const { page, title, label, key, context, x, y, width } = anchor;
  if (!string(page, 180) || !/^\/(?:[a-z-]+(?:\/[\p{L}0-9._% -]+)?)?$/u.test(page) ||
      !string(title, 90) || !string(label, 100) || !string(key, 300) || !string(context, 220) ||
      ![x,y].every(n => Number.isFinite(n) && n >= 0 && n <= 1) ||
      !Number.isInteger(width) || width < 1 || width > 20000) return;
  return {author: author.trim(), body: body.trim(), anchor: {page,title,label,key,context,x,y,width}};
}

export async function api(db, inviteHash, allowedOrigin = origin) {
  if (!/^[a-f0-9]{64}$/.test(inviteHash || "")) throw Error("REVIEW_HASH required");
  await db.query(`CREATE TABLE IF NOT EXISTS club89_notes (
    id uuid PRIMARY KEY, owner text NOT NULL, author text NOT NULL, body text NOT NULL,
    anchor jsonb NOT NULL, created timestamptz DEFAULT now(), updated timestamptz DEFAULT now(),
    revision integer DEFAULT 1 NOT NULL)`);
  const limits = new Map();
  const fields = "id,author,body,anchor,created,updated,revision,(owner=$1) AS mine";
  return createServer(async (req,res) => {
    const send = (code, value) => {
      res.writeHead(code, {"Content-Type":"application/json", "Cache-Control":"no-store"});
      res.end(JSON.stringify(value));
    };
    try {
      if (req.url === "/health" && req.method === "GET") return send(200,{ok:true});
      if (req.headers.origin !== allowedOrigin) return send(403);
      res.setHeader("Access-Control-Allow-Origin",allowedOrigin);
      res.setHeader("Access-Control-Allow-Methods","GET, POST, PATCH, DELETE");
      res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type, X-Author-Key");
      res.setHeader("Access-Control-Max-Age","600");
      const path = /^\/notes(?:\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}))?$/.exec(req.url);
      if (!path) return send(404);
      if (req.method === "OPTIONS") return send(204);
      const token = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization ?? "")?.[1];
      const secret = req.headers["x-author-key"];
      if (!token || !timingSafeEqual(Buffer.from(hash(token)), Buffer.from(inviteHash)) ||
          !/^[a-f0-9]{64}$/.test(secret || "")) return send(403);
      const owner = hash(secret);
      const id = path[1];
      if (!id && req.method === "GET") {
        const result = await db.query(`SELECT ${fields} FROM club89_notes ORDER BY created DESC`,[owner]);
        return send(200,result.rows);
      }
      if (!id || !["POST","PATCH","DELETE"].includes(req.method)) return send(405);
      const minute = Math.floor(Date.now() / 60000);
      if (limits.get("minute") !== minute) { limits.clear(); limits.set("minute",minute); }
      limits.set(owner,(limits.get(owner) || 0) + 1);
      if (limits.get(owner) > 30 || limits.size > 200) return send(429);
      if (req.headers["content-type"] !== "application/json") return send(415);
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 16000) return send(413);
      }
      let data;
      try { data = JSON.parse(raw); } catch { return send(400); }
      let result;
      if (req.method === "POST") {
        const note = clean(data);
        if (!note) return send(400);
        result = await db.query(`INSERT INTO club89_notes(owner,id,author,body,anchor)
          VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING ${fields}`,
          [owner,id,note.author,note.body,JSON.stringify(note.anchor)]);
        // A retry after a lost response must not duplicate the note.
        if (!result.rows.length) result = await db.query(`SELECT ${fields} FROM club89_notes WHERE owner=$1 AND id=$2`,[owner,id]);
      } else {
        if (!Number.isSafeInteger(data?.revision)) return send(400);
        const params = [owner,id,data.revision];
        const where = "WHERE owner=$1 AND id=$2 AND revision=$3";
        if (req.method === "DELETE") {
          result = await db.query(`DELETE FROM club89_notes ${where} RETURNING id`,params);
        } else {
          const note = clean(data);
          if (!note) return send(400);
          result = await db.query(`UPDATE club89_notes SET body=$4,author=$5,updated=now(),revision=revision+1
            ${where} RETURNING ${fields}`, [...params,note.body,note.author]);
        }
      }
      return result.rows.length ? send(200,result.rows[0]) : send(409);
    } catch (error) {
      console.error("Review request failed",error.code || error.name);
      if (!res.headersSent) send(503);
    }
  });
}
