import { copy, type Key } from "@/lib/copy";
import { ageGroups, ageLabel } from "@/config/app";
import { types } from "@/lib/bank";
type Counts = { a: number; b: number; total: number };
export type Distribution = {
  total: number;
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
export function Insight({
  vote,
  people,
  k,
  compact = false,
}: {
  vote: Distribution;
  people: { alias: string; type?: string }[];
  k: 0 | 1;
  compact?: boolean;
}) {
  const t = (key: Key) => copy[key][k];
  const available = types.filter((type) => vote.types[type]);
  const age = ageGroups.filter((a) => vote.ages[a]);
  return (
    <section className="insight">
      <div className="sectionTitle">
        <h3>{t("insight")}</h3>
        <span>
          {vote.total} {t("participants")}
        </span>
      </div>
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
      {!compact && age.length > 0 && (
        <details>
          <summary>{t("byage")}</summary>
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
