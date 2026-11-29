import { copy, type Key } from "@/lib/copy";
import { ageGroups, ageLabel } from "@/config/app";
import { pollReference, referenceStudy } from "@/config/poll-reference";
import { features } from "@/config/features";
import { types, polls } from "@/lib/bank";
type Counts = { a: number; b: number; total: number };
export type Distribution = {
  total: number;
  estimateA?: number;
  overall: Counts | null;
  types: Record<string, Counts | null>;
  ages: Record<string, Counts | null>;
};
export function Bar({ counts, label }: { counts: Counts; label: string }) {
  const a = Math.round((counts.a * 100) / counts.total);
  return (
    <div className="insightBar">
      <strong>{label}</strong>
      <div className="axisTrack">
        <i style={{ width: a + "%" }} />
      </div>
      <div>
        <span>
          A　{counts.a} ({a}%)
        </span>
        <span>
          B　{counts.b} ({100 - a}%)
        </span>
      </div>
    </div>
  );
}
type Poll = (typeof polls)[number];

export function ReferenceBar({
  poll,
  k,
  vote,
}: {
  poll: Poll;
  k: 0 | 1;
  vote?: Distribution;
}) {
  const reference = pollReference(poll.id);
  const baseline = Math.round(100 * reference.a);
  const percent = vote?.estimateA ?? baseline;
  const title = vote
    ? ["현재 선택 추정", "Estimated choices"][k]
    : ["투표 전 시작 기준", "Starting reference"][k];
  const label = reference.pair
    ? ["한국 성향 연구 기반", "Korean preference study"][k]
    : ["중립 기준", "Even starting point"][k];
  return (
    <div className="pollEstimate">
      <div className="estimateTitle">
        <strong>{title}</strong>
        <small>{label}</small>
      </div>
      <div className="estimateChoices">
        {poll.options.map((option, i) => (
          <div key={i}>
            <b>{i === 0 ? percent : 100 - percent}%</b>
            <span>{option[k]}</span>
          </div>
        ))}
      </div>
      <div className="axisTrack" aria-hidden="true">
        <i style={{ width: percent + "%" }} />
      </div>
      <details>
        <summary>{["기준과 계산 방법", "How this is estimated"][k]}</summary>
        <p>
          {reference.pair
            ? [
                `2012~2020년 한국 표본 19,070명의 ${reference.pair[0]}/${reference.pair[1]} 성향 분포를 이 질문의 시작값(${baseline}/${100 - baseline}%)으로 사용해요. 이 질문에 직접 답한 비율은 별도로 집계해요.`,
                `The starting split (${baseline}/${100 - baseline}%) uses the ${reference.pair[0]}/${reference.pair[1]} preference distribution in a Korean sample of 19,070 from 2012–2020. Votes on this question are counted separately.`,
              ][k]
            : [
                "이 질문과 직접 연결할 조사 지표가 없어 50/50에서 시작해요.",
                "This question starts at 50/50 because it has no matching survey measure.",
              ][k]}
        </p>
        <p>
          {
            [
              `실제 응답 한 표마다 시작값의 비중이 줄고, ${features.minCohort}표부터 실제 비율을 보여줘요.`,
              `Each vote reduces the starting weight. At ${features.minCohort} votes the chart shows the observed split.`,
            ][k]
          }
        </p>
        {reference.pair && (
          <a href={referenceStudy} target="_blank" rel="noreferrer">
            {["연구 자료 · 표 9 ↗", "Study source · Table 9 ↗"][k]}
          </a>
        )}
      </details>
    </div>
  );
}

export function Insight({
  poll,
  vote,
  people,
  k,
  compact = false,
}: {
  poll: Poll;
  vote: Distribution;
  people: { alias: string; type?: string }[];
  k: 0 | 1;
  compact?: boolean;
}) {
  const t = (key: Key) => copy[key][k];
  const available = types.filter((type) => vote.types[type]);
  const reference = pollReference(poll.id);
  const age = ageGroups.filter((a) => vote.ages[a]);
  const missingAges = ageGroups.filter((a) => !vote.ages[a]);
  const base = Math.round(reference.a * 100);
  return (
    <section className="insight">
      <div className="sectionTitle">
        <h3>{t("insight")}</h3>
        <span>
          {vote.total} {t("participants")}
        </span>
      </div>
      {!vote.overall && <ReferenceBar poll={poll} k={k} vote={vote} />}
      {!!people.length && (
        <div className="peopleCompare">
          <h4>{t("people")}</h4>
          {people.map((p, i) => (
            <div key={i}>
              {p.type && vote.types[p.type] ? (
                <Bar
                  label={p.alias + " · " + p.type}
                  counts={vote.types[p.type]!}
                />
              ) : (
                <p>
                  {p.alias} · {p.type || "—"}
                  {p.type && reference.pair && (
                    <small className="predictedChoice">
                      {k
                        ? "Type-based suggestion · "
                        : "성향으로 예상한 선택 · "}
                      {
                        poll.options[
                          p.type.includes(reference.pair[0]) ? 0 : 1
                        ][k]
                      }
                    </small>
                  )}
                </p>
              )}
            </div>
          ))}
          <small>{t("groupVsPerson")}</small>
        </div>
      )}
      {vote.overall && <Bar label={t("allVotes")} counts={vote.overall} />}
      {!compact && available.length > 0 && (
        <details open>
          <summary>
            {t("roles")} · {available.length}/16
          </summary>
          {available.map((v) => (
            <Bar key={v} label={v} counts={vote.types[v]!} />
          ))}
        </details>
      )}
      {!compact && available.length < types.length && reference.pair && (
        <details className="typeReference">
          <summary>
            {["성향별 선택 예상", "Possible choices by type"][k]}
          </summary>
          <small>
            {
              [
                "관계된 성향 지표로 짐작한 방향이에요. 유형별 실제 응답은 표본이 모이면 따로 표시해요.",
                "These suggestions follow the preference associated with each option. Observed group results appear separately when available.",
              ][k]
            }
          </small>
          {poll.options.map((option, i) => (
            <p key={i}>
              <strong>{option[k]}</strong>
              <br />
              {types
                .filter((v) => !vote.types[v] && v.includes(reference.pair[i]))
                .join(" · ")}
            </p>
          ))}
        </details>
      )}
      {!compact && (
        <details>
          <summary>{t("byage")}</summary>
          {missingAges.length > 0 && (
            <p className="cohortNote">
              <strong>
                {missingAges
                  .map((v) => ageLabel(v, k ? "en" : "ko"))
                  .join(" · ")}
              </strong>
              <br />
              {k ? "Shared starting reference" : "공통 시작 기준"} ·{" "}
              {poll.options[0][k]} {base}% / {poll.options[1][k]} {100 - base}%
            </p>
          )}
          {age.map((v) => (
            <Bar
              key={v}
              label={ageLabel(v, k ? "en" : "ko")}
              counts={vote.ages[v]!}
            />
          ))}
        </details>
      )}
      {(!vote.overall ||
        available.length < 16 ||
        age.length < ageGroups.length) && (
        <div className="cohortNote">{t("cohort")}</div>
      )}
    </section>
  );
}
