import { beforeAll, describe, expect, it } from "vitest";
import { bank, modes, score } from "../src/lib/bank";
import { service } from "../src/server/service";
import { store } from "../src/server/db";

const call = (action: string, data = {}, who: string | null = "first") =>
  service(action, data, who) as Promise<any>;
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
