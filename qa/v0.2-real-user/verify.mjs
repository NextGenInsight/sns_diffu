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
} from "./session.mjs";
const ps = await Promise.all(actors.map((_, i) => pageFor(i)));
const get = async (p, mode = "forYou") =>
  (await api(p, "feed", { mode })).data.items;
const typeAt = (j) =>
  ["EI", "SN", "TF", "JP"].map((s, i) => s[(j >> i) & 1]).join("");
await step(0, "statistics", async () => {
  const p = ps[0],
    d = await poll(p, /친구가 힘든 하루/);
  await expect
    .poll(async () => (await home(p)).votes.comfort.total, {
      timeout: 70000,
      intervals: [3000],
    })
    .toBe(484);
  await p.keyboard.press("Escape");
  await p.reload();
  await poll(p, /친구가 힘든 하루/);
  const v = (await home(p)).votes.comfort;
  const expected = {};
  let all = [0, 0];
  const ages = {};
  for (let j = 0; j < 16; j++) {
    const type = typeAt(j);
    expected[type] = [j + 1, 29 - j];
    for (let n = 0; n < 30; n++) {
      const k = ["20", "30", "40", "50"][n % 4];
      (ages[k] ??= [0, 0])[+(n > j)]++;
    }
  }
  for (let i = 0; i < 4; i++) {
    expected[actors[i][2]][i % 2]++;
    ages[actors[i][1]][i % 2]++;
  }
  for (const c of Object.values(expected)) {
    all[0] += c[0];
    all[1] += c[1];
  }
  await d.locator(".insight details").last().locator("summary").click();
  async function verify(label, pair, c) {
    expect([c.a, c.b]).toEqual(pair);
    const a = Math.round((100 * pair[0]) / (pair[0] + pair[1]));
    const bar = d
      .locator(".insightBar")
      .filter({ has: p.getByText(label, { exact: true }) });
    const text = (await bar.innerText()).replace(/\s/g, "");
    expect(text).toContain("A" + pair[0] + "(" + a + "%)");
    expect(text).toContain("B" + pair[1] + "(" + (100 - a) + "%)");
  }
  for (const [t, pair] of Object.entries(expected))
    await verify(t, pair, v.types[t]);
  for (const [age, pair] of Object.entries(ages))
    await verify(age + "대", pair, v.ages[age]);
  const overall = d.locator(".insight > .insightBar strong");
  await verify(await overall.innerText(), all, v.overall);
  await verify("합성친구0 · ESTJ", expected.ESTJ, v.types.ESTJ);
  await shot(p, 0, "verified-16-types");
  const day = (await home(p)).votes.dayoff;
  expect(day.types.ESTJ).toEqual({ a: 29, b: 1, total: 30 });
  expect((await home(ps[1])).user.type).toBe("INFP");
  expect((await home(p)).votes.travel.total).toBe(4);
  await p.keyboard.press("Escape");
  return { all, expected, ages, dayoff: day.types.ESTJ, travel: 4 };
});
if (process.argv[2] === "stats") {
  await finish("statistics");
  process.exit(0);
}
for (const [i, p] of ps.entries()) {
  await step(i, "filter-ui", async () => {
    await p.keyboard.press("Escape");
    await nav(p, "피드");
    const result = {};
    for (const [tab, mode, field, v] of [
      ["내 또래", "generation", "visible_age", actors[i][1]],
      ["비슷한 성향", "similar", "visible_type", actors[i][2]],
      ["다른 성향", "different", "visible_type", null],
    ]) {
      const req = p.waitForResponse(
        (r) =>
          r.url().endsWith("/feed") && r.request().postDataJSON().mode === mode,
      );
      await btn(p.locator(".feedTabs"), tab).click();
      const items = (await (await req).json()).items;
      await expect(p.locator(".socialPost")).toHaveCount(items.length);
      const cards = await p.locator(".socialPost .postBody").allTextContents();
      expect(cards).toEqual(items.map((x) => x.body));
      expect(
        items.every((x) => (v ? x[field] === v : x[field] !== actors[i][2])),
      ).toBe(true);
      result[mode] = items.length;
    }
    return result;
  });
  await step(i, "persistence", async () => {
    const h = await home(p);
    expect(h.user.nickname).toContain(actors[i][0]);
    expect(h.journals.length).toBe(1);
    expect(h.people.length).toBe(1);
    expect(h.remaining).toBe(0);
    expect(h.user.lang).toBe("ko");
    return {
      people: h.people.length,
      journal: h.journals.length,
      ai: h.remaining,
    };
  });
}
for (const [action, offset] of [
  ["신고", 3],
  ["숨기기", 2],
  ["차단", 1],
])
  for (const [i, p] of ps.entries())
    await step(i, action, async () => {
      await nav(p, "기록");
      await nav(p, "피드");
      const latest = btn(p.locator(".feedTabs"), "최신순");
      await latest.click();
      const target = actors[(i + offset) % 4][0],
        items = await get(p, "latest");
      const row = items.find((x) => x.nickname.includes(target));
      if (!row) throw Error("해당 작성자가 이미 숨겨져 있음");
      const card = p
        .locator(".socialPost")
        .filter({ has: p.getByText(row.body, { exact: true }) });
      await expect(card).toBeVisible();
      await card.locator(".postMenu summary").click();
      const response = p.waitForResponse((r) => r.url().endsWith("/engage"));
      await btn(card, action).click();
      expect((await response).status()).toBe(200);
      await expect(card).toHaveCount(0);
      const after = await get(p);
      expect(
        after.some((x) =>
          action === "신고" ? x.body === row.body : x.nickname === row.nickname,
        ),
      ).toBe(false);
      if (action === "차단")
        expect(
          (await get(ps[(i + offset) % 4])).some((x) =>
            x.nickname.includes(actors[i][0]),
          ),
        ).toBe(false);
      return {
        target,
        otherSameTopic: after.filter((x) => x.topic === row.topic).length,
      };
    });
await finish("verified");
