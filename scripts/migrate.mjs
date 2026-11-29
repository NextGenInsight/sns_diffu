// Server-owner migration runner, also used to verify the native PostgreSQL adapter.
import postgres from "postgres";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const url = process.env.DATABASE_URL;
if (!url) throw Error("DATABASE_URL is required");
const sql = postgres(url, { max: 1, prepare: false });
try {
  await sql.begin(async (tx) => {
    await tx.unsafe("select pg_advisory_xact_lock(40812739)");
    await tx.unsafe("create schema if not exists app_migrations");
    await tx.unsafe("revoke all on schema app_migrations from public");
    await tx.unsafe(
      "create table if not exists app_migrations.applied(name text primary key,checksum text not null)",
    );
    const dir = new URL("../supabase/migrations/", import.meta.url);
    for (const name of (await readdir(dir))
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      const content = await readFile(new URL(name, dir), "utf8");
      const checksum = createHash("sha256").update(content).digest("hex");
      const [existing] =
        await tx`select checksum from app_migrations.applied where name=${name}`;
      if (existing) {
        if (existing.checksum !== checksum)
          throw Error("Applied migration changed: " + name);
        continue;
      }
      await tx.unsafe(content);
      await tx`insert into app_migrations.applied values(${name},${checksum})`;
      console.log("Applied " + name);
    }
  });
} finally {
  await sql.end();
}
