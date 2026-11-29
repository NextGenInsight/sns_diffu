import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { readFile, mkdir } from "node:fs/promises";
import { features } from "../config/features";
export type Row = Record<string, any>;
export type Query = (s: string, p?: unknown[]) => Promise<Row[]>;
export type Store = {
  q: Query;
  tx: <T>(work: (q: Query) => Promise<T>) => Promise<T>;
};
async function open(): Promise<Store> {
  const url =
    process.env.NODE_ENV === "test"
      ? process.env.DIFFU_TEST_POSTGRES_URL
      : process.env.DATABASE_URL;
  if (url) {
    const sql = postgres(url, {
      max: 4,
      prepare: false,
      connection: { search_path: "app_private" },
    });
    const wrap =
      (client: typeof sql): Query =>
      async (s, p = []) =>
        Array.from(await client.unsafe(s, p as never[]));
    return {
      q: wrap(sql),
      tx: async (work) =>
        (await sql.begin((t) =>
          work(wrap(t as unknown as typeof sql)),
        )) as never,
    };
  }
  if (!features.demo && process.env.NODE_ENV !== "test")
    throw Error("unconfigured");
  await mkdir(".local", { recursive: true });
  const db = new PGlite(
    process.env.NODE_ENV === "test" || process.env.E2E_LOCAL_DB === "1"
      ? undefined
      : ".local/postgres",
  );
  const migrations = [
    ["profiles", "001_core"],
    ["assessment_questions", "002_reflection"],
    ["ai_budget_days", "003_ai_budget"],
    ["daily_states.motivation", "004_daily"],
    ["request_limits", "005_throttle"],
    ["question_shares_by_owner", "006_questions"],
  ];
  for (const [relation, file] of migrations) {
    const exists = relation.includes(".")
      ? await db.query(
          "select 1 as existing from information_schema.columns where table_schema='app_private' and table_name=$1 and column_name=$2",
          relation.split("."),
        )
      : await db.query("select to_regclass($1) as existing", [
          "app_private." + relation,
        ]);
    if (!(exists.rows[0] as Row | undefined)?.existing)
      await db.exec(
        "begin;" +
          (await readFile("supabase/migrations/" + file + ".sql", "utf8")) +
          ";commit;",
      );
  }
  await db.exec("set search_path to app_private");
  return {
    q: async (s, p) => (await db.query<Row>(s, p)).rows,
    tx: (fn) =>
      db.transaction((t) =>
        fn(async (s, p) => (await t.query<Row>(s, p)).rows),
      ),
  };
}
const root = globalThis as typeof globalThis & { store?: Promise<Store> };
export const store = () => (root.store ??= open());
