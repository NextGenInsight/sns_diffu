// Run on a disposable local PostgreSQL database. All data lives in temporary tables.
import postgres from "postgres";
const url = process.env.DIFFU_TEST_POSTGRES_URL;
if (
  !url ||
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)
)
  throw Error("A local test PostgreSQL URL is required");
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
async function measure(tx, statement) {
  const times = [];
  for (let i = 0; i < 7; i++) {
    const [row] = await tx.unsafe(
      "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + statement,
    );
    const plan = row["QUERY PLAN"][0];
    times.push(plan["Execution Time"]);
  }
  return times.sort((a, b) => a - b)[3];
}
try {
  await sql.begin(async (tx) => {
    await tx.unsafe(
      "create temp table members (id uuid primary key,adult boolean,auth_subject text unique); create temp table votes(owner uuid,question text,choice text,type text,age_group text,primary key(owner,question));create index on votes(question,type,age_group);create temp table snapshots(question text primary key, sampled_at timestamptz,groups jsonb)",
    );
    const aggregate = `select v.choice,v.type,v.age_group,count(*)::int as n from votes v join members p on p.id=v.owner
  where v.question='hot' and p.adult and p.auth_subject ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by v.choice,v.type,v.age_group`;
    const warm = `select v.question,v.choice,g.groups->'rows',g.sampled_at from votes v left join snapshots g on
  g.question=v.question and g.groups->>'scope'='member' and g.sampled_at>statement_timestamp()-interval '60 seconds'
  where v.owner=md5('1')::uuid and v.question='hot'`;
    const rows = [];
    for (const size of [1000, 10000, 100000]) {
      await tx.unsafe("truncate votes,members,snapshots");
      await tx.unsafe(
        "insert into members select md5(n::text)::uuid,true,(md5(n::text)::uuid)::text from generate_series(1,$1::int) n",
        [size],
      );
      await tx.unsafe(
        "insert into votes select md5(n::text)::uuid,'hot',case when n%3=0 then 'a' else 'b' end,(array['ENTJ','INFP','ISTJ','ENFP'])[1+n%4],(array['20','30','40'])[1+n%3] from generate_series(1,$1::int) n",
        [size],
      );
      await tx.unsafe(
        "insert into snapshots select 'hot',now(),jsonb_build_object('scope','member','rows',jsonb_agg(g)) from (" +
          aggregate +
          ") g",
      );
      await tx.unsafe("analyze members; analyze votes; analyze snapshots");
      rows.push({
        votes: size,
        coldMedianMs: await measure(tx, aggregate),
        warmMedianMs: await measure(tx, warm),
      });
    }
    console.log(
      JSON.stringify(
        {
          postgres: (await tx.unsafe("show server_version"))[0].server_version,
          repeats: 7,
          rows,
        },
        null,
        2,
      ),
    );
  });
} finally {
  await sql.end();
}
