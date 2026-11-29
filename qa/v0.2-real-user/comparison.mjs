import {
  actors,
  btn,
  pageFor,
  nav,
  api,
  home,
  step,
  shot,
  finish,
  expect,
  poll,
  browser,
  base,
} from "./session.mjs";
const pages = await Promise.all(actors.map((_, i) => pageFor(i))),
  [g, l, a, n] = pages,
  d = (p) => p.locator("dialog");
const close = async (p) => {
  if (await d(p).isVisible()) await p.keyboard.press("Escape");
};
const list = async (p, mode = "forYou") =>
  (await api(p, "feed", { mode })).data.items;
const posts = (p) => p.locator(".socialPost");
async function feed(p) {
  await close(p);
  await nav(p, "피드");
  await expect(posts(p).first()).toBeVisible();
}
const order = async (p) => {
  await feed(p);
  return p.locator(".socialPost .postBody").allTextContents();
};
async function setType(p, v) {
  await close(p);
  await p.locator(".profileBadge").click();
  await p.locator("select[name=type]").first().selectOption(v);
  await btn(p, "무료 수동 업데이트").click();
  await expect.poll(async () => (await home(p)).user.type).toBe(v);
}
await step("all", "ranking", async () => {
  const ranks = [];
  for (const p of pages) ranks.push(await order(p));
  expect(new Set(ranks.map((x) => x.join("|"))).size).toBe(4);
  return ranks;
});
await step(0, "behavior", async () => {
  const bodies = async () => (await list(g)).map((x) => x.body);
  const before = await bodies();
  for (const i of [1, 2]) {
    const card = posts(g).filter({ hasText: "Nova_QA 이야기 " + i });
    for (const j of [0, 3]) {
      const b = card.locator(".postActions button").nth(j);
      await b.click();
      await expect(b).toHaveAttribute("aria-pressed", "true");
    }
  }
  return { before, after: await bodies(), unseen: "Nova_QA 이야기 3" };
});
for (const [i, p] of pages.entries()) {
  await step(i, "social", async () => {
    await feed(p);
    const target = actors[(i + 1) % 4][0] + " 이야기 3",
      card = posts(p).filter({ hasText: target });
    for (const j of [0, 1, 3]) {
      const b = card.locator(".postActions button").nth(j);
      await b.click();
      await expect(b).toHaveAttribute("aria-pressed", "true");
    }
    await card.locator(".postActions button").nth(2).click();
    await card.locator("input").fill("[합성 QA] 댓글 " + i);
    await card.locator("form button").click();
    await expect(
      card.locator(".commentRow").filter({ hasText: "댓글 " + i }),
    ).toBeVisible();
    await card.locator("summary").first().click();
    await btn(card, "팔로우").click();
    await expect
      .poll(
        async () =>
          (await list(p)).find((x) => x.body.includes(target)).followed,
      )
      .toBe(1);
    return target;
  });
  await step(i, "filters", async () => {
    const result = {};
    for (const [tab, field, value] of [
      ["내 또래", "visible_age", actors[i][1]],
      ["비슷한 성향", "visible_type", actors[i][2]],
      ["다른 성향", "visible_type", null],
    ]) {
      const response = p.waitForResponse((x) => x.url().endsWith("/feed"));
      await btn(p.locator(".feedTabs"), tab).click();
      const items = (await (await response).json()).items;
      expect(items.length).toBeGreaterThan(0);
      expect(
        items.every((x) =>
          value ? x[field] === value : x[field] !== actors[i][2],
        ),
      ).toBe(true);
      result[tab] = items.length;
    }
    return result;
  });
  await step(i, "private", async () => {
    const own = await home(p);
    expect(own.journals.map((x) => x.body)).toEqual([
      "[합성 QA] 비공개 기록 " + actors[i][0],
    ]);
    expect(own.people.map((x) => x.alias)).toEqual(["합성친구" + i]);
    expect((await list(p)).some((x) => x.body.includes("비공개 기록"))).toBe(
      false,
    );
    expect(own.remaining).toBe(0);
    return {
      journals: own.journals.length,
      people: own.people.length,
      remaining: own.remaining,
    };
  });
}
await step(0, "public-fields", async () => {
  const guest = await browser.newContext();
  const p = await guest.newPage();
  const publicHome = await home(p);
  const keys = Object.keys(publicHome);
  expect(publicHome.user).toBeNull();
  expect(
    keys.some((k) =>
      ["journals", "people", "history", "remaining"].includes(k),
    ),
  ).toBe(false);
  const sample = await list(g);
  const fields = Object.keys(sample.find((x) => !x.own));
  expect(
    [
      "auth_subject",
      "owner",
      "email",
      "journals",
      "people",
      "observation",
      "preferences",
    ].some((k) => fields.includes(k)),
  ).toBe(false);
  await guest.close();
  return { keys, fields };
});
await step("all", "published", async () => {
  for (const [i, p] of pages.entries()) {
    await nav(p, "기록");
    p.once("dialog", (x) => x.dismiss());
    await btn(p, "피드에 공개").click();
    expect(
      (await list(p)).some((x) =>
        x.body.includes("비공개 기록 " + actors[i][0]),
      ),
    ).toBe(false);
    p.once("dialog", (x) => x.accept());
    await btn(p, "피드에 공개").click();
    await expect
      .poll(async () =>
        (await list(pages[(i + 1) % 4])).some((x) =>
          x.body.includes("비공개 기록 " + actors[i][0]),
        ),
      )
      .toBe(true);
  }
});
await step(0, "cohort29", async () => {
  const box = await poll(g, /내일 갑자기 휴가/);
  await box.locator(".choices button").first().click();
  await expect(box.locator(".insight")).toBeVisible();
  const v = (await home(g)).votes.dayoff;
  expect(v.total).toBe(30);
  expect(v.types.ESTJ).toBeNull();
  await shot(g, 0, "threshold");
  return { total: v.total, estj: v.types.ESTJ };
});
await step(1, "cohort30-vote", async () => {
  await setType(l, "ESTJ");
  const box = await poll(l, /내일 갑자기 휴가/);
  await box.locator(".choices button").last().click();
  await expect(box.locator(".insight")).toBeVisible();
  await setType(l, "INFP");
  return (await home(l)).votes.dayoff.mine;
});
for (const [i, p] of pages.entries()) {
  await step(i, "poll-share", async () => {
    await close(p);
    const box = await poll(p, /친구가 힘든 하루/);
    await box
      .locator(".choices button")
      .nth(i % 2)
      .click();
    await expect(box.locator(".insight")).toBeVisible();
    if (i === 0) {
      await box.locator(".insight details").last().locator("summary").click();
      await shot(p, i, "statistics");
    }
    await btn(box, "질문 공유").click();
    const url = await box
      .getByRole("textbox", { name: "질문 공유" })
      .inputValue();
    const receiver = pages[(i + 1) % 4];
    await receiver.goto(url);
    const invite = d(receiver);
    await expect(invite.locator(".choices button").first()).toBeVisible();
    await invite.locator(".choices button").first().click();
    await expect(invite).toContainText("동의");
    await invite.getByRole("checkbox").check();
    await invite
      .locator(".choices button")
      .nth((i + 1) % 2)
      .click();
    await expect(invite).toBeHidden();
    await close(p);
    await p.locator(".profileBadge").click();
    await btn(p, "공유한 질문").click();
    await expect(d(p)).toContainText("동의한 실제 답변");
    await shot(p, i, "shared");
    const token = new URL(url).searchParams.get("q");
    const rows = (await api(p, "links")).data;
    expect(rows.find((x) => x.token === token).choice).toBe(
      (i + 1) % 2 ? "b" : "a",
    );
    expect(
      (await api(receiver, "links")).data.some((x) => x.token === token),
    ).toBe(false);
    await btn(d(p), "링크 취소").first().click();
    await expect
      .poll(async () => (await api(p, "shared", { token })).status)
      .toBe(404);
    return {
      receiver: actors[(i + 1) % 4][0],
      answer: (i + 1) % 2 ? "b" : "a",
      attributedFields: Object.keys(rows[0]),
    };
  });
}
await step(0, "duplicates-concurrent", async () => {
  const attempts = await Promise.all(
    pages.flatMap((p, i) =>
      Array.from({ length: 3 }, () =>
        api(p, "vote", { poll: "travel", choice: i % 2 ? "b" : "a" }),
      ),
    ),
  );
  expect(attempts.every((r) => r.status === 200)).toBe(true);
  const v = await api(g, "vote", { poll: "travel", choice: "b" });
  expect(v.data.mine).toBe("a");
  return {
    requests: attempts.length,
    mineAfterChange: v.data.mine,
    initialTotal: v.data.total,
  };
});
await step(0, "expired-quota", async () => {
  const expired = await api(g, "shared", { token: "qa-expired-fixture" });
  expect(expired.status).toBe(404);
  const quota = await api(g, "ai", {
    key: crypto.randomUUID(),
    text: "[합성 QA] 11번째",
  });
  expect(quota.status).toBe(429);
  return { expired, quota };
});
await step("all", "moderation", async () => {
  const results = [];
  for (const [i, p] of pages.entries()) {
    await close(p);
    await feed(p);
    await btn(p.locator(".feedTabs"), "최신순").click();
    const all = await list(p, "latest");
    const peers = [
      ...new Set(all.filter((x) => !x.own).map((x) => x.nickname)),
    ];
    let k = 0;
    for (const action of ["신고", "숨기기", "차단"]) {
      const author = peers[k++];
      if (!author) continue;
      const card = posts(p)
        .filter({ has: p.locator(".postHead b", { hasText: author }) })
        .first();
      const body = await card.locator(".postBody").textContent();
      await card.locator("summary").first().click();
      await btn(card, action).click();
      await expect
        .poll(
          async () =>
            (await list(p)).filter((x) =>
              action === "신고" ? x.body === body : x.nickname === author,
            ).length,
        )
        .toBe(0);
      results.push([i, action, author]);
      if (action === "차단") {
        const other = pages[actors.findIndex((a) => author.includes(a[0]))];
        expect(
          (await list(other)).some((x) => x.nickname.includes(actors[i][0])),
        ).toBe(false);
      }
    }
  }
  return results;
});
await finish("comparison");
