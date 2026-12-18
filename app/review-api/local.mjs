// Isolated test service. No production credentials or data.
import { PGlite } from "@electric-sql/pglite";
import { api, hash } from "./api.mjs";
const server = await api(new PGlite(),hash("a".repeat(48)),"http://127.0.0.1:5189");
server.listen(5192,"127.0.0.1");
