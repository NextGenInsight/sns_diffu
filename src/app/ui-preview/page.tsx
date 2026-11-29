import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { features } from "@/config/features";
import { isPrivateNetworkHost } from "@/server/local-network";
import { types, polls } from "@/lib/bank";
import { ageGroups, withBase } from "@/config/app";
import { Insight } from "@/components/Insight";
import { PreviewPost } from "./post";
export const dynamic = "force-dynamic";
export default async function Preview({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (process.env.NODE_ENV !== "development" || !features.demo) notFound();
  const host = (await headers()).get("host") || "";
  if (!isPrivateNetworkHost(host)) notFound();
  const k = (await searchParams).lang === "en" ? 1 : 0;
  // Read-only, synthetic fixtures. This route has no database or API calls.
  const series = types.map((type, i) => ({
    type,
    a: 12 + i * 2,
    b: 35 - i,
    total: 47 + i,
  }));
  const overall = series.reduce(
    (s, r) => ({ a: s.a + r.a, b: s.b + r.b, total: s.total + r.total }),
    { a: 0, b: 0, total: 0 },
  );
  const ages = Object.fromEntries(
    ageGroups.map((age, i) => {
      const rows = series.filter((_, j) => j % 6 === i);
      return [
        age,
        rows.reduce(
          (s, r) => ({ a: s.a + r.a, b: s.b + r.b, total: s.total + r.total }),
          { a: 0, b: 0, total: 0 },
        ),
      ];
    }),
  );
  return (
    <main className="preview narrow" lang={k ? "en" : "ko"}>
      <a href={withBase("/")}>← {k ? "Today" : "오늘"}</a>
      <h1>{k ? "Developer UI preview" : "개발자 UI 미리보기"}</h1>
      <p className="cohortNote">
        {k
          ? "Fictional posts and statistics · Read only"
          : "가상 게시물·가상 통계 · 읽기 전용"}
      </p>
      <a href={k ? "?lang=ko" : "?lang=en"}>{k ? "한국어" : "English"}</a>
      <PreviewPost lang={k ? "en" : "ko"} />
      <article className="box">
        <h2>{k ? "An unexpected day off" : "갑자기 생긴 휴가"}</h2>
        <p>
          {k
            ? "A · Recharge alone　B · See a friend"
            : "A · 혼자 충전　B · 친구 만나기"}
        </p>
        <Insight
          poll={polls.find((p) => p.id === "dayoff")!}
          k={k}
          people={[{ alias: k ? "Walking buddy" : "산책 친구", type: "INFP" }]}
          vote={{
            total: overall.total,
            overall,
            types: Object.fromEntries(series.map((r) => [r.type, r])),
            ages,
          }}
        />
      </article>
    </main>
  );
}
