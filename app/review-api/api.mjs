import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

export const hash = value => createHash("sha256").update(value).digest("hex");
export const origin = "https://club-89-mix.onrender.com";

function clean(data, reply) {
  const { author, body, anchor } = data ?? {};
  const string = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !v.includes("\0");
  if (!string(author, 48) || !string(body, 10000)) return;
  if (reply) return {author:author.trim(), body:body.trim()};
  if (!anchor) return;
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
  await db.query("ALTER TABLE club89_notes ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false");
  await db.query(`CREATE TABLE IF NOT EXISTS club89_replies (
    id uuid PRIMARY KEY, note_id uuid NOT NULL REFERENCES club89_notes(id),
    owner text NOT NULL, author text NOT NULL, body text NOT NULL,
    created timestamptz NOT NULL DEFAULT now(), updated timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1)`);
  await db.query("CREATE INDEX IF NOT EXISTS club89_thread ON club89_replies(note_id,created,id)");
  const limits = new Map();
  const message = "id,author,body,created,updated,revision,(owner=$1) AS mine";
  const noteFields = message + ",anchor,deleted";
  const uuid = "[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}";
  const route = new RegExp("^/notes(?:/("+uuid+")(?:/replies/("+uuid+"))?)?$");
  // Only a single open conversation and the explicit export need the full text of replies.
  const thread = `SELECT ${noteFields}, COALESCE((
    SELECT json_agg(m ORDER BY m.created, m.id)
      FROM (SELECT ${message} FROM club89_replies WHERE note_id=n.id) AS m
    ), '[]'::json) AS replies FROM club89_notes n
    WHERE NOT deleted OR EXISTS (SELECT 1 FROM club89_replies WHERE note_id=n.id)`;
  const visible = "(NOT deleted OR EXISTS (SELECT 1 FROM club89_replies WHERE note_id=n.id))";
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
      const path = route.exec(req.url);
      const exporting = req.url === "/notes/export";
      if (!path && !exporting) return send(404);
      if (req.method === "OPTIONS") return send(204);
      const token = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization ?? "")?.[1];
      const secret = req.headers["x-author-key"];
      if (!token || !timingSafeEqual(Buffer.from(hash(token)), Buffer.from(inviteHash)) ||
          !/^[a-f0-9]{64}$/.test(secret || "")) return send(403);
      const owner = hash(secret);
      const id = path?.[1], reply = path?.[2];
      if (exporting && req.method === "GET") {
        const result = await db.query(thread + " ORDER BY created DESC", [owner]);
        return send(200,result.rows);
      }
      if (id && !reply && req.method === "GET") {
        const result = await db.query(`SELECT * FROM (${thread}) t WHERE id=$2`,[owner,id]);
        return result.rows.length ? send(200,result.rows[0]) : send(404);
      }
      if (!id && req.method === "GET") {
        const result = await db.query(`SELECT ${noteFields}, COALESCE(r.total,0) AS "replyCount"
          FROM club89_notes n LEFT JOIN (
            SELECT note_id, count(*)::int AS total, max(created) AS last_reply
            FROM club89_replies GROUP BY note_id
          ) r ON n.id=r.note_id WHERE NOT deleted OR r.total>0
          ORDER BY greatest(n.created,r.last_reply) DESC`,[owner]);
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
        if (raw.length > 32000) return send(413);
      }
      let data;
      try { data = JSON.parse(raw); } catch { return send(400); }
      let result;
      const fields = reply ? message : noteFields;
      const table = reply ? "club89_replies" : "club89_notes";
      const target = [owner,reply || id];
      if (reply) target.push(id);
      const match = "owner=$1 AND id=$2" + (reply ? " AND note_id=$3" : " AND NOT deleted");
      if (req.method === "POST") {
        const note = clean(data,reply);
        if (!note) return send(400);
        if (reply) {
          result = await db.query(`INSERT INTO club89_replies(owner,id,note_id,author,body)
            SELECT $1,$2,n.id,$4,$5 FROM club89_notes n WHERE n.id=$3 AND ${visible}
            ON CONFLICT DO NOTHING RETURNING ${fields}`, [...target,note.author,note.body]);
        } else {
          result = await db.query(`INSERT INTO club89_notes(owner,id,author,body,anchor)
            VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING ${fields}`,
            [...target,note.author,note.body,JSON.stringify(note.anchor)]);
        }
        // A retry after a lost response must not duplicate a message.
        if (!result.rows.length) result = await db.query(`SELECT ${fields} FROM ${table} WHERE ${match}`,target);
      } else {
        if (!Number.isSafeInteger(data?.revision)) return send(400);
        const params = [...target,data.revision];
        const where = `WHERE ${match} AND revision=$${params.length}`;
        if (req.method === "DELETE") {
          // Removing the original text must never delete other authors' replies.
          const remove = reply ? "DELETE FROM club89_replies" :
            "UPDATE club89_notes SET deleted=true,owner='',author='',body='',updated=now(),revision=revision+1";
          result = await db.query(`${remove} ${where} RETURNING id`,params);
        } else {
          const note = clean(data,reply);
          if (!note) return send(400);
          result = await db.query(`UPDATE ${table} SET body=$${params.length+1},author=$${params.length+2},updated=now(),revision=revision+1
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
