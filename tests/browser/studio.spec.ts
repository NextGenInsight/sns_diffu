import { test, expect } from "@playwright/test";
test("mobile guest assessment, adult signup, language, journal, vote and AI", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("로컬 데모", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /가볍게 시작하기/ }).click();
  for (let n = 0; n < 12; n++)
    await page.locator("dialog .choices button").first().click();
  await expect(page.locator("dialog h2")).toHaveText("ESTJ");
  await page.locator("dialog .modalTop button").click();
  await page
    .locator(".mobileNav")
    .getByRole("button", { name: "My profile", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Profile settings" }),
  ).toBeVisible();
  await expect(page.getByLabel("Language")).toHaveValue("ko");
  await expect(
    page.getByLabel("Appearance").locator("option:checked"),
  ).toHaveText("Light");
  await page.getByLabel("닉네임").fill("테스트");
  await page.getByLabel("만 18세 이상입니다").check();
  await page.getByRole("button", { name: "프로필 만들기" }).click();
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
  await page.getByLabel("Language").selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const nav = page.locator(".mobileNav");
  await nav.getByRole("button", { name: "Journal" }).click();
  await page.getByRole("button", { name: "Write" }).click();
  await page.locator("dialog textarea").fill("나만의 기록");
  await page.locator("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("나만의 기록")).toBeVisible();
  await nav.getByRole("button", { name: "Today" }).click();
  await page.locator(".pollcard").first().click();
  await expect(page.locator("dialog .pollEstimate")).toContainText(
    "Starting reference",
  );
  await page.locator("dialog .choices button").first().click();
  await expect(page.locator("dialog")).toContainText("My actual answer");
  await expect(page.locator("dialog .pollEstimate")).toContainText(
    "Estimated choices",
  );
  await page.locator("dialog .modalTop button").click();
  await nav.getByRole("button", { name: "AI", exact: true }).click();
  await page.locator("textarea").fill("I am tired");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Apply to today" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Apply to today" }).click();
  await expect(
    page.getByRole("button", { name: "Apply to today" }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("desktop welcome and PWA icons", async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "오늘의 발견." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const m = await (await request.get("/manifest.webmanifest")).json();
  for (const icon of m.icons)
    expect((await request.get(icon.src)).ok()).toBe(true);
});

test("private comparison by invitation, separate consent and revocation", async ({
  page,
  browser,
}) => {
  const root = "http://127.0.0.1:4327";
  const api = (action: string, data = {}) =>
    page.request.post("/api/v1/" + action, { headers: { Origin: root }, data });
  expect((await api("demo", { adult: false })).status()).toBe(400);
  expect(
    (
      await api("demo", {
        adult: true,
        nickname: "초대자",
        avatar: "✳",
        age: "20",
        lang: "ko",
        type: "ENTJ",
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/");
  await page.getByRole("button", { name: "사람 등록" }).click();
  await page.getByLabel("별칭").fill("산책 친구");
  await page.locator("dialog select[name=type]").selectOption("ENTJ");
  await page.locator("dialog").getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("산책 친구", { exact: true })).toBeVisible();
  await page.locator(".pollcard").first().click();
  await page.locator("dialog .choices button").last().click();
  await expect(page.locator("dialog")).toContainText("산책 친구");
  await page.getByRole("button", { name: "질문 공유" }).click();
  const url = await page
    .getByRole("textbox", { name: "질문 공유" })
    .inputValue();
  const guest = await browser.newContext();
  const tab = await guest.newPage();
  await tab.goto(url);
  await tab.locator("dialog .choices button").first().click();
  await expect(tab.locator("dialog")).toContainText(
    "비교 공유에 동의해 주세요.",
  );
  await tab.getByLabel("내 답변을 링크 소유자에게 공유합니다").check();
  await tab.locator("dialog .choices button").first().click();
  await expect(tab.locator("dialog")).not.toBeVisible();
  await guest.close();
  const token = new URL(url).searchParams.get("q");
  expect((await (await api("links")).json())[0].choice).toBe("a");
  await api("revoke", { token });
  expect((await api("shared", { token })).status()).toBe(404);
});
test("guest language survives reload and requests from other origins are rejected", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.locator(".profileBadge").click();
  await page.getByLabel("Language").selectOption("en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const denied = await request.post("/api/v1/home", {
    headers: { Origin: "https://example.org" },
    data: {},
  });
  expect(denied.status()).toBe(403);
});
