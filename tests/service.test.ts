import { beforeAll, describe, expect, it } from "vitest";
import { bank, modes, score } from "../src/lib/bank";
import { service } from "../src/server/service";
import { createHash } from "node:crypto";
import { voteResults } from "../src/server/votes";
import { store } from "../src/server/db";

const call = (action: string, data = {}, who: string | null = "first") =>
  service(
    action,
    data,
    who && !who.includes(":") ? fixtureSubject(who) : who,
  ) as Promise<any>;
function fixtureSubject(name: string) {
  const hex = createHash("sha256").update(name).digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "4" + hex.slice(13, 16),
    "a" + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}
const profile = {
  adult: true,
  nickname: "잎",
  lang: "ko",
  age: "30",
  avatar: "✳",
  type: "ENTJ",
};
beforeAll(async () => {
  await call("register", profile);
  await call("register", { ...profile, lang: "en" }, "second");
});
describe("assessment", () => {
  it("has 52 distinct bilingual scenarios with canonical IDs", () => {
    expect(new Set(bank.map((q) => q.id)).size).toBe(52);
    expect(modes.deep).toHaveLength(40);
    expect(
      bank.every(
        (q) => q.q.every(Boolean) && q.options.every((o) => o.length === 2),
      ),
    ).toBe(true);
  });
  it("scores both poles and handles skipped axes", () => {
    for (const [answer, t] of [
      ["a", "ESTJ"],
      ["b", "INFP"],
      ["skip", "XXXX"],
    ])
      expect(
        score(
          "quick",
          Object.fromEntries(modes.quick.map((q) => [q.id, answer])),
        ).type,
      ).toBe(t);
  });
  it("rejects incomplete assessments", async () => {
    await expect(
      call("assessment", { mode: "quick", answers: {} }),
    ).rejects.toThrow("invalid");
  });
});
describe("privacy and participation", () => {
  it("enforces adult eligibility and owner sessions", async () => {
    await expect(
      call("register", { ...profile, adult: false }, "minor"),
    ).rejects.toThrow("adult");
    await expect(call("journal", { body: "secret" }, null)).rejects.toThrow(
      "login",
    );
  });
  it("isolates personal records and requires explicit publication", async () => {
    await call("journal", { body: "private" });
    await call("person", {
      alias: "friend",
      relation: "friend",
      avatar: "☀",
      type: "ENTJ",
    });
    const mine = await call("home");
    expect(mine.journals).toHaveLength(1);
    await call(
      "remove",
      { id: mine.journals[0].id, table: "journals" },
      "second",
    );
    expect((await call("home")).journals).toHaveLength(1);
    const other = await call("home", {}, "second");
    expect(other.people).toEqual([]);
    expect(other.journals).toEqual([]);
    expect((await call("feed", {}, "second")).items).toEqual([]);
  });
  it("hides distributions below threshold and records one vote per member", async () => {
    expect((await call("home")).votes.comfort).toBe(null);
    await call("vote", { poll: "comfort", choice: "b" });
    const v = await call("vote", { poll: "comfort", choice: "a" });
    expect(v).toMatchObject({ total: 1, overall: null, mine: "b" });
  });
  it("excludes consented guest replies and revokes shared links", async () => {
    const { token } = await call("share", { poll: "comfort" });
    await expect(
      call("guestAnswer", { token, choice: "a" }, "guest:demo"),
    ).rejects.toThrow("consent");
    await call(
      "guestAnswer",
      { token, choice: "a", consent: true },
      "guest:demo",
    );
    expect((await call("links"))[0].choice).toBe("a");
    expect((await call("home")).votes.comfort.total).toBe(1);
    await call("revoke", { token });
    await expect(call("shared", { token }, null)).rejects.toThrow("expired");
  });
  it("aggregates equivalent votes across languages and suppresses small cohorts", async () => {
    for (let i = 1; i < 30; i++) {
      const subject = "voter" + i;
      await call(
        "register",
        { ...profile, lang: i % 2 ? "en" : "ko" },
        subject,
      );
      await call("vote", { poll: "comfort", choice: "a" }, subject);
    }
    await (
      await store()
    ).q(
      "update question_vote_aggregates set sampled_at=now()-interval '61 seconds'",
    );
    const v = (await call("home")).votes.comfort;
    expect(v.overall).toEqual({ a: 29, b: 1, total: 30 });
    expect(v.types.ENTJ.total).toBe(30);
    expect(v.ages["60+"]).toBe(null);
  });
  it("filters muted authors and respects type visibility", async () => {
    await call("post", { topic: "work", body: "published", badge: true });
    const { items: posts } = await call("feed", {}, "second");
    expect(posts[0].badge).toBe(null);
    expect(posts[0].visible_type).toBe(null);
    await call("engage", { kind: "mute", post: posts[0].id }, "second");
    expect((await call("feed", {}, "second")).items).toEqual([]);
  });
  it("protects all tables with row level security", async () => {
    const db = await store();
    const rows = await db.q(
      "select tablename from pg_tables where schemaname='app_private' and not rowsecurity",
    );
    expect(rows).toEqual([]);
  });
});

describe("state, recommendations and trial accounting", () => {
  it("stores each canonical assessment answer and leaves daily state independent", async () => {
    const answers = Object.fromEntries(modes.quick.map((q) => [q.id, "b"]));
    expect((await call("assessment", { mode: "quick", answers })).type).toBe(
      "INFP",
    );
    const db = await store();
    expect(
      +(await db.q("select count(*) as n from assessment_answers"))[0].n,
    ).toBe(12);
    await call("daily", {
      mood: 1,
      energy: 0,
      social: 1,
      activity: "focused",
      motivation: 2,
    });
    expect((await call("home")).user.type).toBe("INFP");
  });
  it("charges once for a replay, caps concurrent requests and keeps manual updates free", async () => {
    const key = crypto.randomUUID(),
      input = { key, text: "피곤해요" };
    const first = await call("ai", input);
    expect((await call("ai", input)).reflection).toEqual(first.reflection);
    const attempts = await Promise.allSettled(
      Array.from({ length: 12 }, () =>
        call("ai", { key: crypto.randomUUID(), text: "hi" }),
      ),
    );
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(9);
    expect((await call("home")).remaining).toBe(0);
    await call("decide", { id: key, decision: "accept", level: 2 });
    const h = await call("home");
    expect(h.daily.mood).toBe(2);
    expect(h.daily.energy).toBe(0);
    await call("manual", { type: "ENTJ" });
    expect((await call("home")).user.type).toBe("ENTJ");
  });
  it("paginates a stable snapshot and rechecks privacy on each page", async () => {
    const viewer = "pager";
    await call("register", profile, viewer);
    for (let i = 0; i < 24; i++)
      await call("post", { topic: "life", body: "post " + i });
    const first = await call("feed", { mode: "latest" }, viewer);
    expect(first.items).toHaveLength(20);
    expect(first.cursor).toBeTruthy();
    await call("post", { topic: "work", body: "new story" });
    const next = await call(
      "feed",
      { mode: "latest", cursor: first.cursor },
      viewer,
    );
    expect(
      next.items.some(
        (r: any) =>
          first.items.some((f: any) => f.id === r.id) || r.body === "new story",
      ),
    ).toBe(false);
    await call("engage", { post: first.items[0].id, kind: "block" }, viewer);
    expect(
      (await call("feed", { mode: "latest", cursor: first.cursor }, viewer))
        .items,
    ).toEqual([]);
  });
});

it("expires invitations server-side", async () => {
  const { token } = await call("share", { poll: "comfort" });
  await (
    await store()
  ).q(
    "update question_share_links set expires=now()-interval '1 second' where token=$1",
    [token],
  );
  await expect(
    call("guestAnswer", { token, consent: true, choice: "a" }, "guest:late"),
  ).rejects.toThrow("expired");
});

describe("V0.1 Alpha audit", () => {
  it("ranks by age, personality, interests, follows and saves with other signals held fixed", async () => {
    const a = "rank-a",
      b = "rank-b";
    await call("register", { ...profile, age: "30", type: "ENTJ" }, a);
    await call("register", { ...profile, age: "40", type: "INFP" }, b);
    await call("post", { topic: "work", body: a }, a);
    await call("post", { topic: "hobby", body: b }, b);
    const db = await store();
    await db.q(
      "update posts set created_at=now()-interval '1 minute' where body=$1",
      [a],
    );
    const order = async (viewer: string) =>
      (await call("feed", { mode: "forYou" }, viewer)).items.filter(
        (p: any) => p.body === a || p.body === b,
      );
    const viewer = "rank-neutral";
    const neutral = { ...profile, age: "50", type: "ISTJ", interests: [] };
    await call("register", neutral, viewer);
    expect((await order(viewer))[0].body).toBe(b);
    for (const [i, change] of Object.entries([
      { age: "30" },
      { type: "ENTJ" },
      { interests: ["work"] },
    ])) {
      const owner = "rank-onboarding" + i;
      await call("register", { ...neutral, ...change }, owner);
      expect((await order(owner))[0].body).toBe(a);
    }
    for (const change of [
      { ages: ["30"] },
      { types: ["ENTJ"] },
      { topics: ["work"] },
    ]) {
      await call(
        "preferences",
        { ages: [], types: [], topics: [], ...change },
        viewer,
      );
      expect((await order(viewer))[0].body).toBe(a);
    }
    for (const kind of ["follow", "save"]) {
      const owner = "rank-" + kind;
      await call("register", neutral, owner);
      const rows = await order(owner);
      await call("engage", { kind, post: rows[1].id }, owner);
      expect((await order(owner))[0].body).toBe(a);
    }
  });

  it("keeps private journals, people, and AI suggestions bound to the session owner", async () => {
    const alice = "private-ko",
      bob = "private-en";
    await call("register", profile, alice);
    await call("register", { ...profile, lang: "en" }, bob);
    await call("journal", { body: "private QA text" }, alice);
    const person = {
      alias: "QA 친구",
      relation: "friend",
      type: "ENTJ",
      avatar: "☀",
    };
    await call("person", person, alice);
    const own = await call("home", {}, alice),
      other = await call("home", {}, bob);
    expect(other.journals).toEqual([]);
    expect(other.people).toEqual([]);
    await call(
      "person",
      { ...person, id: own.people[0].id, alias: "other" },
      bob,
    );
    await call("journal", { id: own.journals[0].id, body: "other" }, bob);
    for (const [table, id] of [
      ["people", own.people[0].id],
      ["journals", own.journals[0].id],
    ])
      await call("remove", { table, id }, bob);
    const after = await call("home", {}, alice);
    expect(after.people).toEqual(own.people);
    expect(after.journals).toEqual(own.journals);
    const key = crypto.randomUUID();
    const ko = await call("ai", { key, text: "피곤해요" }, alice);
    await call("decide", { id: key, decision: "accept", level: 1 }, bob);
    expect((await call("home", {}, alice)).daily).toBeUndefined();
    expect((await call("home", {}, bob)).daily).toBeUndefined();
    const en = await call("ai", { key, text: "happy" }, bob);
    expect(ko.suggestion).toBe(0);
    expect(en.suggestion).toBe(2);
    expect(en.reflection).not.toEqual(ko.reflection);
    await call("decide", { id: key, decision: "accept", level: 0 }, alice);
    expect((await call("home", {}, alice)).daily.mood).toBe(0);
    expect((await call("home", {}, bob)).daily).toBeUndefined();
    await expect(call("ai", { key, text: "hi" }, null)).rejects.toThrow(
      "login",
    );
  });

  it("never serves a demo, guest or legacy snapshot in the member cohort", async () => {
    const db = await store(),
      poll = "learning",
      member = "mixed-member",
      demo = "demo:qa-mixed";
    await call("register", profile, member);
    await call("register", profile, demo);
    const m = (await call("home", {}, member)).user.id,
      d = (await call("home", {}, demo)).user.id;
    await call("vote", { poll, choice: "b" }, member);
    await db.q("insert into question_votes values($1,$2,'a','ENTJ','30')", [
      d,
      poll,
    ]);
    const { token } = await call("share", { poll }, member);
    await call(
      "guestAnswer",
      { token, choice: "a", consent: true },
      "guest:local",
    );
    const scope = (owner: string, s: "member" | "demo") =>
      db.tx((q) => voteResults(q, owner, poll, s));
    const cachedCounts = async () =>
      (
        await db.q(
          "select groups->'rows' as rows from question_vote_aggregates where question=$1",
          [poll],
        )
      )[0].rows;
    expect((await scope(d, "demo"))[poll]).toMatchObject({
      mine: "a",
      total: 1,
    });
    expect(await cachedCounts()).toMatchObject([{ choice: "a", n: 1 }]);
    expect((await scope(m, "member"))[poll]).toMatchObject({
      mine: "b",
      total: 1,
    });
    expect(await cachedCounts()).toMatchObject([{ choice: "b", n: 1 }]);
    await db.q(
      'update question_vote_aggregates set groups=\'[{"choice":"a","n":99}]\'::jsonb where question=$1',
      [poll],
    );
    expect((await scope(m, "member"))[poll]?.total).toBe(1);
  });

  it("keeps one vote per account and coalesces cold concurrent refreshes", async () => {
    const db = await store(),
      poll = "newplace",
      owners = Array.from({ length: 32 }, (_, i) => "parallel-" + i);
    await Promise.all(owners.map((o) => call("register", profile, o)));
    const votes = await Promise.all(
      owners.map((o) => call("vote", { poll, choice: "a" }, o)),
    );
    expect(new Set(votes.map((v) => new Date(v.at).getTime())).size).toBe(1);
    const repeat = await Promise.all(
      Array.from({ length: 24 }, () =>
        call("vote", { poll, choice: "b" }, owners[0]),
      ),
    );
    expect(repeat.every((v) => v.mine === "a")).toBe(true);
    expect(
      Number(
        (
          await db.q(
            "select count(*) as n from question_votes where question=$1",
            [poll],
          )
        )[0].n,
      ),
    ).toBe(32);
    await db.q(
      "update question_vote_aggregates set sampled_at=now()-interval '61 seconds' where question=$1",
      [poll],
    );
    const refreshed = await Promise.all(
      owners.map((o) => call("vote", { poll, choice: "b" }, o)),
    );
    expect(
      refreshed.every(
        (v) => v.overall.a === 32 && v.overall.b === 0 && v.total === 32,
      ),
    ).toBe(true);
    expect(new Set(refreshed.map((v) => new Date(v.at).getTime())).size).toBe(
      1,
    );
  });
});

it("denies direct access to private tables for a client role with no grants", async () => {
  const db = await store();
  await db.tx(async (q) => {
    await q("create role alpha_qa_client nologin");
    try {
      const [schema] = await q(
        "select has_schema_privilege('alpha_qa_client','app_private','USAGE') as allowed",
      );
      expect(schema.allowed).toBe(false);
      const rows = await q(
        "select relname,has_table_privilege('alpha_qa_client',oid,'SELECT,INSERT,UPDATE,DELETE') as allowed from pg_class where relnamespace='app_private'::regnamespace and relname in ('journals','people','ai_requests','private_profiles')",
      );
      expect(rows).toHaveLength(4);
      expect(rows.every((r) => r.allowed === false)).toBe(true);
    } finally {
      await q("drop role alpha_qa_client");
    }
  });
});
