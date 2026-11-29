import { PGlite } from "@electric-sql/pglite";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
// Only seed a newly created scratch checkout; never open a pre-existing database.
const root = process.argv[2];
if (!/^\/tmp\/diffu-userqa\.[A-Za-z0-9]+$/.test(root ?? ""))
  throw Error("scratch checkout required");
const dir = join(root, ".local");
await mkdir(dir);
await writeFile(join(root, "public/qa-run-id.txt"), randomUUID());
const db = new PGlite(join(dir, "postgres"));
for (const f of (await readdir(join(root, "supabase/migrations"))).sort())
  await db.exec(await readFile(join(root, "supabase/migrations", f), "utf8"));
await db.exec("set search_path to app_private");
const ages = ["20", "30", "40", "50"];
await db.transaction(async (t) => {
  for (let j = 0; j < 16; j++) {
    const type = ["EI", "SN", "TF", "JP"]
      .map((pair, i) => pair[(j >> i) & 1])
      .join("");
    for (let i = 0; i < 30; i++) {
      const id = randomUUID(),
        age = ages[i % 4],
        choice = i <= j ? "a" : "b";
      await t.query(
        "insert into profiles(id,nickname,avatar,lang) values($1,'합성 QA 표본','☀','ko')",
        [id],
      );
      await t.query(
        "insert into private_profiles(id,auth_subject,adult,age_group) values($1,$2,true,$3)",
        [id, "demo:qa-" + id, age],
      );
      await t.query(
        "insert into question_votes values($1,'comfort',$2,$3,$4)",
        [id, choice, type, age],
      );
      if (j === 0 && i < 29)
        await t.query(
          "insert into question_votes values($1,'dayoff','a','ESTJ',$2)",
          [id, age],
        );
      if (j + i === 0)
        await t.query(
          "insert into question_share_links values('qa-expired-fixture',$1,'comfort',now()-interval '1 day')",
          [id],
        );
    }
  }
});
await db.close();
console.log("480 + 29 fixture votes");
