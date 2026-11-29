import {
  actors,
  btn,
  pageFor,
  persist,
  nav,
  api,
  home,
  step,
  shot,
  finish,
  expect,
  poll,
} from "./session.mjs";
const [, , , phase = "all"] = process.argv;
const indices = process.argv[2]
  ? process.argv[2].split(",").map(Number)
  : actors.map((_, i) => i);
await Promise.all(
  indices.map(async (i) => {
    const [nick, age, type, topics] = actors[i],
      p = await pageFor(i),
      d = p.locator("dialog"),
      choices = d.locator(".choices button");
    const allows = (n) => phase === "all" || phase.split(",").includes(n);
    async function run(n, fn) {
      if (allows(n))
        await step(i, n, async () => {
          if (await d.isVisible()) await p.keyboard.press("Escape");
          return fn();
        });
    }
    await run("signup", async () => {
      await shot(p, i, "guest");
      await p.locator(".profileBadge").click();
      await p.locator("[name=nickname]").fill(nick + " [합성 QA]");
      for (const [k, v] of Object.entries({
        age,
        type,
        avatar: ["✳", "☀", "☁", "✿"][i],
      }))
        await p.locator("select[name=" + k + "]").selectOption(v);
      for (const v of topics)
        await p.locator("[name=interests][value=" + v + "]").check();
      await p.locator("[name=adult]").check();
      await btn(p, "프로필 만들기").click();
      await expect(btn(p, "로그아웃")).toBeVisible();
      await persist(p, i);
      for (const label of ["피드에 연령대 표시", "피드에 성향 공개"]) {
        const saved = p.waitForResponse((x) => x.url().endsWith("/settings"));
        await p.getByLabel(label).check();
        await saved;
        await expect
          .poll(
            async () =>
              (await home(p)).user[
                label.includes("연령") ? "public_age" : "public_type"
              ],
          )
          .toBe(true);
      }
      return (await home(p)).user.nickname;
    });
    await run("quick-adaptive", async () => {
      await p.locator(".profileBadge").click();
      await btn(p, "퀵 테스트").click();
      const poles = ["EI", "SN", "TF", "JP"];
      for (let n = 0; n < 12; n++) {
        await expect(d.locator("progress")).toHaveAttribute(
          "value",
          String(n + 1),
        );
        if (n === 8) await btn(d, "상황에 따라 달라요").click();
        else
          await choices
            .nth(
              n === 4
                ? 1 - poles[0].indexOf(type[0])
                : poles[n % 4].indexOf(type[n % 4]),
            )
            .click();
        if (n === 0) await shot(p, i, "quick");
      }
      await expect(d.locator("h2")).toHaveText("X" + type.slice(1));
      await btn(d, "불확실한 축 더 알아보기").click();
      for (let n = 0; n < 2; n++)
        await choices.nth(poles[0].indexOf(type[0])).click();
      await expect(d.locator("h2")).toHaveText(type);
      await shot(p, i, "result");
      await btn(d, "이 결과를 프로필에 반영").click();
      await expect.poll(async () => (await home(p)).user.type).toBe(type);
      return type;
    });
    await run("deep", async () => {
      await p.locator(".profileBadge").click();
      await btn(p, "깊이 알아보기").click();
      for (let n = 0; n < 40; n++) {
        await expect(d.locator("progress")).toHaveAttribute(
          "value",
          String(n + 1),
        );
        await choices
          .nth(["EI", "SN", "TF", "JP"][n % 4].indexOf(type[n % 4]))
          .click();
      }
      await expect(d.locator("h2")).toHaveText(type);
      return type;
    });
    await run("daily", async () => {
      await nav(p, "오늘");
      await p
        .locator(".faces button")
        .nth(i % 3)
        .click();
      await d
        .locator("button.option")
        .nth(i % 3)
        .click();
      await d
        .locator("button.option")
        .nth((i + 1) % 3)
        .click();
      await expect(d).toBeHidden();
      await expect(
        p.locator("p").filter({ hasText: /^해볼 일 ·/ }),
      ).toBeVisible();
      await expect(
        p.locator("p").filter({ hasText: /^잠시 미룰 일 ·/ }),
      ).toBeVisible();
      return shot(p, i, "today");
    });
    await run("people", async () => {
      await p.locator(".profileBadge").click();
      await btn(p, "추가").click();
      await d.locator("[name=alias]").fill("QA임시" + i);
      await d.locator("[name=type]").selectOption("ESTJ");
      await d.locator(".primary").click();
      const row = p.locator(".person").filter({ hasText: "QA임시" + i });
      await btn(row, "수정").click();
      await d.locator("[name=alias]").fill("합성친구" + i);
      await d.locator(".primary").click();
      await expect(
        p.locator(".person").filter({ hasText: "합성친구" + i }),
      ).toBeVisible();
      await btn(p, "추가").click();
      await d.locator("[name=alias]").fill("삭제용QA");
      await d.locator(".primary").click();
      const extra = p.locator(".person").filter({ hasText: "삭제용QA" });
      await btn(extra, "삭제").click();
      await expect(extra).toHaveCount(0);
      return shot(p, i, "people");
    });
    await run("journal", async () => {
      await nav(p, "기록");
      await btn(p, "기록하기").click();
      await d.locator("textarea").fill("[합성 QA] 비공개 기록 " + nick);
      await d.locator(".primary").click();
      await expect(p.locator(".record")).toContainText(nick);
      return shot(p, i, "journal");
    });
    await run("post", async () => {
      await nav(p, "피드");
      for (let n = 1; n <= 3; n++) {
        await btn(p, "글 올리기").click();
        await d.locator("textarea").fill("[합성 QA] " + nick + " 이야기 " + n);
        await d.locator("[name=topic]").selectOption(topics[0]);
        await d.locator(".primary").click();
        await expect(d).toBeHidden();
      }
      return shot(p, i, "feed");
    });
    await run("ai", async () => {
      await nav(p, "AI");
      await expect(p.getByText(/로컬 모의 응답/)).toBeVisible();
      for (let n = 10 - (await home(p)).remaining; n < 10; n++) {
        await p
          .locator("textarea")
          .fill("[합성 QA] " + nick + " 하루 돌아보기 " + n);
        await btn(p, "의견 듣기").click();
        await expect(btn(p, "오늘 상태로 반영")).toBeVisible();
        if (n === 0) await shot(p, i, "ai");
        await btn(p, n % 2 ? "반영하지 않기" : "오늘 상태로 반영").click();
        await expect(btn(p, "오늘 상태로 반영")).toBeHidden();
      }
      await expect(btn(p, "의견 듣기")).toBeDisabled();
      return (await home(p)).remaining;
    });
    await run("locale", async () => {
      await p.locator(".profileBadge").click();
      await p.getByLabel("언어").selectOption("en");
      await expect(p.locator("html")).toHaveAttribute("lang", "en");
      await expect.poll(async () => (await home(p)).user.lang).toBe("en");
      await p.reload();
      await expect(p.locator("html")).toHaveAttribute("lang", "en");
      await p.locator(".profileBadge").click();
      await shot(p, i, "english");
      await p.getByLabel("Language").selectOption("ko");
      await expect.poll(async () => (await home(p)).user.lang).toBe("ko");
      return (await home(p)).user.nickname;
    });
    await p.context().close();
  }),
);
await finish(phase === "all" ? "journeys" : "journeys-" + phase);
