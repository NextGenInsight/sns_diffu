import { PGlite } from "@electric-sql/pglite";
import { readFile, realpath } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const root = (await readFile("/tmp/diffu-active-qa-root", "utf8")).trim();
if (
  !/^\/tmp\/diffu-userqa\.[A-Za-z0-9]+$/.test(root) ||
  !(await realpath(root)).includes("/tmp/diffu-userqa.")
)
  throw Error("isolated checkout required");
const db = new PGlite(join(root, ".local/postgres"));
await db.exec("set search_path to app_private");
await db.transaction(async (t) => {
  const { rows } = await t.query(
    "select id from private_profiles where auth_subject like 'demo:qa-%' and age_group='20' order by id limit 8",
  );
  if (rows.length !== 8) throw Error("synthetic authors required");
  for (const [i, { id }] of rows.entries()) {
    const topic = ["life", "hobby"][i % 2];
    await t.query("update profiles set nickname=$2 where id=$1", [
      id,
      "합성 QA 표본 " + i,
    ]);
    await t.query(
      "insert into posts(id,owner,topic,body,created_at) values($1,$2,$3,$4,now())",
      [randomUUID(), id, topic, "[합성 QA 대조군] " + topic + " " + i],
    );
  }
});
await db.close();
