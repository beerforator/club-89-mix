import { api } from "./api.mjs";
import pg from "pg";

if (!process.env.DATABASE_URL) throw Error("Missing DATABASE_URL");
const pool = new pg.Pool({connectionString: process.env.DATABASE_URL, max: 4, connectionTimeoutMillis: 8000});
pool.on("error", error => console.error("Database unavailable", error.code));
const server = await api(pool, process.env.REVIEW_HASH);
server.listen(Number(process.env.PORT || 3000), "0.0.0.0");
process.on("SIGTERM", () => server.close(() => pool.end()));
