import { voteResults } from "./votes";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { reflect, providerAvailable } from "./reflection";
import { z } from "zod";
import { features as f } from "../config/features";
import { dayKey, ageGroups } from "../config/app";
import { modes, score, followUpQuestions, types, polls } from "../lib/bank";
import { store, type Query, type Row } from "./db";
const id = () => randomUUID(),
  uuid = z.uuid(),
  short = z.string().trim().min(1).max(40),
  body = z.string().trim().min(1).max(800),
  lang = z.enum(["ko", "en"]),
  type = z.enum(types),
  avatar = z.enum(["✳", "☀", "☁", "✿"]),
  ages = z.enum(ageGroups),
  choice = z.enum(["a", "b"]);
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
import { Fault } from "./fault";
export { Fault } from "./fault";
const fail = (s: string, n = 400): never => {
  throw new Fault(s, n);
};
export async function session(subject: string) {
  const token = randomBytes(32).toString("hex");
  const db = await store();
  await db.q("insert into sessions values($1,$2,now()+interval '7 days')", [
    hash(token),
    subject,
  ]);
  return token;
}
const topics = ["work", "love", "life", "hobby"] as const;
export async function service(action: string, d: Row, subject: string | null) {
  const db = await store();
  if (action === "ai") return reflect(db, d, subject);
  return db.tx(async (q) => {
    const [u] = subject
      ? await q(
          "select p.*,v.age_group,v.interests,v.preferences,v.birthday::text as birthday,t.type from profiles p join private_profiles v using(id) left join personality_profiles t on t.owner=p.id where v.auth_subject=$1",
          [subject],
        )
      : [];
    if (action === "register") {
      if (!subject) fail("login", 401);
      if (f.adultOnly && d.adult !== true) fail("adult");
      if (u) return {};
      const pid = id();
      await q(
        "insert into profiles(id,nickname,avatar,lang) values($1,$2,$3,$4)",
        [
          pid,
          short.parse(d.nickname),
          avatar.parse(d.avatar),
          lang.parse(d.lang),
        ],
      );
      await q(
        "insert into private_profiles(id,auth_subject,adult,age_group,interests) values($1,$2,true,$3,ARRAY(select jsonb_array_elements_text($4::text::jsonb)))",
        [
          pid,
          subject,
          ages.parse(d.age),
          JSON.stringify(
            z
              .array(z.enum(topics))
              .max(4)
              .parse(d.interests ?? []),
          ),
        ],
      );
      if (d.type) await saveType(q, pid, type.parse(d.type), "manual");
      return {};
    }
    if (action === "assessment") {
      const mode = z.enum(["quick", "deep"]).parse(d.mode);
      const answers = z
        .record(z.string(), z.enum(["a", "b", "skip"]))
        .parse(d.answers);
      const adaptive = d.adaptive === true;
      const expected = adaptive
        ? [...modes[mode], ...followUpQuestions(mode, answers)]
        : modes[mode];
      if (
        Object.keys(answers).length !== expected.length ||
        expected.some((q) => !answers[q.id])
      )
        fail("invalid");
      const result = score(mode, answers, adaptive);
      if (!u) return result;
      const assessment = id();
      const [manual] = await q(
        "select type from personality_history where owner=$1 and source='manual' order by created_at desc limit 1",
        [u.id],
      );
      const report = {
        ...result,
        previousType: u.type,
        selfReported: manual?.type,
      };
      await q(
        "insert into assessments(id,owner,mode,version,answers,result) values($1,$2,$3,$4,$5::text::jsonb,$6::text::jsonb)",
        [
          assessment,
          u.id,
          mode,
          result.version,
          JSON.stringify(answers),
          JSON.stringify(report),
        ],
      );
      // The bilingual question definitions retain their original version.
      await q(
        "insert into assessment_answers select $1,'1.0',key,value from jsonb_each_text($2::text::jsonb)",
        [assessment, JSON.stringify(answers)],
      );
      return { ...report, assessment };
    }
    if (action === "applyAssessment") {
      if (!u) fail("login", 401);
      const [record] = await q(
        "select mode,result from assessments where id=$1 and owner=$2 and version='2.0' for update",
        [uuid.parse(d.assessment), u.id],
      );
      if (!record || !types.includes(record.result.type)) fail("invalid");
      if (!record.result.applied) {
        await saveType(
          q,
          u.id,
          record.result.type,
          record.mode,
          record.result.version,
        );
        await q(
          "update assessments set result=result||'{\"applied\":true}'::jsonb where id=$1 and owner=$2",
          [d.assessment, u.id],
        );
      }
      return {};
    }
    if (action === "home") {
      if (!u)
        return {
          user: null,
          authenticated: !!subject,
          aiAvailable: providerAvailable(),
          demo: f.demo,
        };
      return {
        user: u,
        aiAvailable: providerAvailable(),
        demo: f.demo,
        people: await q(
          "select id,alias,relation,type,avatar from people where owner=$1 order by alias",
          [u.id],
        ),
        journals: await q(
          "select id,body,emotion,created_at from journals where owner=$1 order by created_at desc limit 100",
          [u.id],
        ),
        daily: (
          await q(
            "select mood,energy,social,motivation,activity from daily_states where owner=$1 and day=$2",
            [u.id, dayKey()],
          )
        )[0],
        history: await q(
          "select type,source,created_at from personality_history where owner=$1 order by created_at desc limit 20",
          [u.id],
        ),
        remaining:
          f.aiLimit -
          Number(
            (
              await q("select count(*) from ai_requests where owner=$1", [u.id])
            )[0].count,
          ),
        votes: await voteResults(q, u.id),
      };
    }
    if (action === "shared") {
      const [link] = await q(
        "select question from question_share_links where token=$1 and expires>now()",
        [short.parse(d.token)],
      );
      return link ?? fail("expired", 404);
    }
    if (action === "guestAnswer") {
      if (!subject || d.consent !== true) fail("consent");
      const [link] = await q(
        "select owner,question from question_share_links where token=$1 and expires>now() for update",
        [short.parse(d.token)],
      );
      if (!link) fail("expired", 404);
      const count = await q(
        "select count(*) from guest_responses where token=$1",
        [d.token],
      );
      if (+count[0].count >= 20) fail("limit", 429);
      await q(
        "insert into guest_responses values($1,$2,$3) on conflict do nothing",
        [d.token, hash(subject!), choice.parse(d.choice)],
      );
      return {};
    }
    if (!u) fail("login", 401);
    if (!f.social && ["post", "engage", "feed"].includes(action))
      fail("offline", 404);
    if (!f.manualUpdates && action === "manual") fail("offline", 404);
    switch (action) {
      case "settings":
        await q(
          "update profiles set lang=$2,public_type=$3,public_age=$4 where id=$1",
          [
            u.id,
            lang.parse(d.lang),
            z.boolean().parse(d.publicType),
            z.boolean().parse(d.publicAge),
          ],
        );
        return {};
      case "preferences": {
        const p = z
          .object({
            ages: z.array(ages).max(6),
            types: z.array(type).max(16),
            topics: z.array(z.enum(topics)).max(4),
          })
          .parse(d);
        await q(
          "update private_profiles set preferences=$2::text::jsonb where id=$1",
          [u.id, JSON.stringify(p)],
        );
        return {};
      }
      case "birthday": {
        const value = d.birthday
          ? z.iso.date().max(10).parse(d.birthday)
          : null;
        if (value && value > dayKey()) fail("invalid");
        await q("update private_profiles set birthday=$2 where id=$1", [
          u.id,
          value,
        ]);
        return {};
      }
      case "manual":
        await saveType(q, u.id, type.parse(d.type), "manual");
        return {};
      case "daily": {
        const level = z.number().int().min(0).max(2);
        await q(
          "insert into daily_states(owner,day,mood,energy,social,motivation,activity) values($1,$2,$3,$4,$5,$6,$7) on conflict(owner,day) do update set mood=excluded.mood,energy=excluded.energy,social=excluded.social,motivation=excluded.motivation,activity=excluded.activity",
          [
            u.id,
            dayKey(),
            level.parse(d.mood),
            level.parse(d.energy),
            level.parse(d.social),
            d.motivation == null ? null : level.parse(d.motivation),
            d.activity
              ? z.enum(["resting", "exploring", "focused"]).parse(d.activity)
              : null,
          ],
        );
        return {};
      }
      case "pollResult": {
        const poll = z.enum(polls.map((x) => x.id)).parse(d.poll);
        return (await voteResults(q, u.id, poll))[poll];
      }
      case "vote": {
        const poll = z.enum(polls.map((x) => x.id)).parse(d.poll);
        const inserted = await q(
          "insert into question_votes values($1,$2,$3,$4,$5) on conflict do nothing returning question",
          [u.id, poll, choice.parse(d.choice), u.type, u.age_group],
        );
        return (
          await voteResults(q, u.id, poll, undefined, inserted.length > 0)
        )[poll];
      }
      case "person": {
        const args = [
          u.id,
          short.parse(d.alias),
          z
            .enum(["friend", "family", "partner", "colleague"])
            .parse(d.relation),
          d.type ? type.parse(d.type) : null,
          avatar.parse(d.avatar),
        ];
        if (d.id)
          await q(
            "update people set alias=$2,relation=$3,type=$4,avatar=$5 where owner=$1 and id=$6",
            [...args, uuid.parse(d.id)],
          );
        else
          await q(
            "insert into people(owner,alias,relation,type,avatar,id) values($1,$2,$3,$4,$5,$6)",
            [...args, id()],
          );
        return {};
      }
      case "journal": {
        const args = [
          u.id,
          body.parse(d.body),
          z
            .enum(["☀", "☁", "☂"])
            .nullable()
            .parse(d.emotion ?? null),
        ];
        if (d.id)
          await q(
            "update journals set body=$2,emotion=$3 where owner=$1 and id=$4",
            [...args, uuid.parse(d.id)],
          );
        else
          await q(
            "insert into journals(owner,body,emotion,id) values($1,$2,$3,$4)",
            [...args, id()],
          );
        return {};
      }
      case "remove": {
        const table = z.enum(["people", "journals"]).parse(d.table);
        await q("delete from " + table + " where owner=$1 and id=$2", [
          u.id,
          uuid.parse(d.id),
        ]);
        return {};
      }
      case "links":
        return await q(
          "select l.token,l.question,l.expires,r.choice from question_share_links l left join guest_responses r using(token) where l.owner=$1 and expires>now() order by expires desc",
          [u.id],
        );
      case "share": {
        const token = randomBytes(24).toString("base64url");
        await q(
          "insert into question_share_links values($1,$2,$3,now()+interval '7 days')",
          [token, u.id, z.enum(polls.map((p) => p.id)).parse(d.poll)],
        );
        return { token };
      }
      case "revoke":
        await q(
          "delete from question_share_links where token=$1 and owner=$2",
          [short.parse(d.token), u.id],
        );
        return {};
      case "post": {
        const dailyBadge = d.badge === "daily";
        const badge = dailyBadge
          ? (
              await q(
                "select mood from daily_states where owner=$1 and day=$2",
                [u.id, dayKey()],
              )
            )[0]?.mood
          : d.badge && u.public_type
            ? u.type
            : null;
        await q(
          "insert into posts(id,owner,topic,body,badge,badge_kind) values($1,$2,$3,$4,$5,$6)",
          [
            id(),
            u.id,
            z.enum(topics).parse(d.topic),
            body.parse(d.body),
            badge == null ? null : String(badge),
            dailyBadge ? "daily" : "type",
          ],
        );
        return {};
      }
      case "feed":
        return feed(q, u, d);
      case "engage": {
        const p = uuid.parse(d.post);
        const [post] = await q(
          "select owner from posts where id=$1 and status='published' and not exists(select 1 from connections where kind in ('mute','block') and ((owner=$2 and target=posts.owner) or (kind='block' and target=$2 and owner=posts.owner)))",
          [p, u.id],
        );
        if (!post) fail("invalid", 404);
        switch (
          z
            .enum([
              "react",
              "comment",
              "save",
              "unsave",
              "report",
              "follow",
              "block",
              "mute",
            ])
            .parse(d.kind)
        ) {
          case "react":
            await q(
              "insert into responses values($1,$2,$3) on conflict(owner,post) do update set kind=excluded.kind",
              [
                u.id,
                p,
                z.enum(["relate", "same", "cheer", "comfort"]).parse(d.value),
              ],
            );
            break;
          case "comment":
            await q(
              "insert into comments(id,owner,post,body) values($1,$2,$3,$4)",
              [id(), u.id, p, body.parse(d.value)],
            );
            break;
          case "unsave":
            await q("delete from bookmarks where owner=$1 and post=$2", [
              u.id,
              p,
            ]);
            break;
          case "save":
            await q(
              "insert into bookmarks values($1,$2) on conflict do nothing",
              [u.id, p],
            );
            break;
          case "report":
            await q(
              "insert into reports values($1,$2) on conflict do nothing",
              [u.id, p],
            );
            break;
          default:
            if (post.owner === u.id) fail("invalid");
            await q(
              "insert into connections values($1,$2,$3) on conflict do nothing",
              [u.id, post.owner, d.kind],
            );
        }
        return {};
      }
      case "decide": {
        const level = z.number().int().min(0).max(2).parse(d.level);
        const rows = await q(
          "update ai_requests set decision=$3 where owner=$1 and id=$2 and decision is null returning id",
          [
            u.id,
            uuid.parse(d.id),
            z.enum(["accept", "reject"]).parse(d.decision),
          ],
        );
        if (rows.length && d.decision === "accept")
          await q(
            "insert into daily_states(owner,day,mood,energy,social) values($1,$2,$3,1,1) on conflict(owner,day) do update set mood=excluded.mood",
            [u.id, dayKey(), level],
          );
        return {};
      }
      default:
        fail("invalid", 404);
    }
  });
}
async function saveType(
  q: Query,
  owner: string,
  value: string,
  source: string,
  version = "1.0",
) {
  await q(
    "insert into personality_profiles values($1,$2) on conflict(owner) do update set type=excluded.type",
    [owner, value],
  );
  await q(
    "insert into personality_history(id,owner,type,source,version) values($1,$2,$3,$4,$5)",
    [id(), owner, value, source, version],
  );
}
async function feed(q: Query, u: Row, d: Row) {
  const mode = z
    .enum([
      "forYou",
      "generation",
      "similar",
      "different",
      "myPeople",
      "latest",
    ])
    .parse(d.mode ?? "forYou");
  const cursor = d.cursor
    ? z
        .object({ page: uuid, start: z.number().int().min(1).max(300) })
        .parse(d.cursor)
    : null;
  let snapshot: string[] | null = null;
  if (cursor) {
    const [page] = await q(
      "select post_ids from feed_pages where owner=$1 and mode=$2 and id=$3 and expires>now()",
      [u.id, mode, cursor.page],
    );
    if (!page) fail("expired", 410);
    snapshot = page.post_ids.slice(cursor.start);
  }
  const [{ as_of: before }] = await q("select now()::text as as_of");
  const rows = await q(
    `with candidates as (select p.*,a.nickname,a.avatar,case when a.public_type then t.type end as visible_type,case when a.public_age then v.age_group end as visible_age,v.age_group,t.type,ds.mood,
(exists(select 1 from connections where owner=$1 and target=p.owner and kind='follow'))::int as followed,
(exists(select 1 from bookmarks where owner=$1 and post=p.id)) as saved,
(select count(*) from responses where post=p.id)::float as reactions
from posts p join profiles a on a.id=p.owner join private_profiles v on v.id=p.owner left join personality_profiles t on t.owner=p.owner left join daily_states ds on ds.owner=p.owner and ds.day=$10
where p.status='published' and v.adult and ($9::uuid[] is null or p.id=any($9::uuid[])) and p.created_at <= $2 and not exists(select 1 from reports where owner=$1 and post=p.id) and not exists(select 1 from connections c where (c.owner=$1 and c.target=p.owner and c.kind in ('block','mute')) or (c.owner=p.owner and c.target=$1 and c.kind='block'))
and (case $3 when 'generation' then v.age_group=$4 and a.public_age when 'similar' then t.type=$5 and a.public_type when 'different' then t.type<>$5 and a.public_type when 'myPeople' then a.public_type and t.type in(select type from people where owner=$1) else true end) order by p.created_at desc,p.id limit 300),
ranked as(select *,case when $3='latest' then 0 else .25*coalesce((topic in(select jsonb_array_elements_text($6::text::jsonb)))::int,0)+.20*greatest(followed,saved::int)+.15*coalesce((case when jsonb_array_length($7::text::jsonb)>0 then age_group in(select jsonb_array_elements_text($7::text::jsonb)) else age_group=$4 end)::int,0)+.15*coalesce((mood=(select mood from daily_states where owner=$1 and day=$10))::int,0)+.10*coalesce((case when jsonb_array_length($8::text::jsonb)>0 then type in(select jsonb_array_elements_text($8::text::jsonb)) else type=$5 end)::int,0)+.10/(1+extract(epoch from ($2::timestamptz-created_at))/86400)+.05*(reactions+1)/(reactions+5) end as score from candidates),
diverse as(select *,row_number() over(partition by owner order by score desc,created_at desc,id) as author_rank from ranked)
select id,nickname,avatar,body,topic,case when badge_kind='daily' or visible_type is not null then badge end as badge,badge_kind,visible_age,visible_type,created_at,saved,followed,reactions,(owner=$1) as own,(select kind from responses where post=diverse.id and owner=$1) as my_reaction,(select jsonb_object_agg(kind,n) from (select kind,count(*)::int as n from responses where post=diverse.id group by kind) rc) as reaction_counts,(select json_agg(c.body order by c.created_at) from comments c where c.post=diverse.id and not exists(select 1 from connections x where (x.owner=$1 and x.target=c.owner and x.kind in ('block','mute')) or (x.owner=c.owner and x.target=$1 and x.kind='block'))) as replies from diverse order by case when $3='latest' then 1 else author_rank end,score desc,created_at desc,id limit 300`,
    [
      u.id,
      before,
      mode,
      u.age_group,
      u.type,
      JSON.stringify(
        u.preferences?.topics?.length ? u.preferences.topics : u.interests,
      ),
      JSON.stringify(u.preferences?.ages ?? []),
      JSON.stringify(u.preferences?.types ?? []),
      snapshot,
      dayKey(),
    ],
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ids = snapshot ?? rows.map((r) => r.id);
  const visible = ids.filter((i) => byId.has(i));
  if (visible.length <= 20)
    return { items: visible.map((i) => byId.get(i)), cursor: null };
  const page = cursor?.page ?? id();
  if (!cursor) {
    await q("delete from feed_pages where expires<=now()");
    await q(
      "insert into feed_pages values($1,$2,$3,$4,now()+interval '30 minutes')",
      [page, u.id, mode, ids],
    );
  }
  return {
    items: visible.slice(0, 20).map((i) => byId.get(i)),
    cursor: {
      page,
      start: (cursor?.start ?? 0) + ids.indexOf(visible[19]) + 1,
    },
  };
}
