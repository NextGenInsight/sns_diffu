import { features as f } from "../config/features";
import { estimatePercent } from "../config/poll-reference";
import { types, polls } from "../lib/bank";
import { ageGroups } from "../config/app";
import type { Query, Row } from "./db";
type VoteSnapshot = { mine: string; rows: Row[]; at: Date | string };

function isSmallSample(rows: Row[]) {
  return rows.reduce((total, row) => total + row.n, 0) < f.minCohort;
}

export async function voteResults(
  q: Query,
  owner: string,
  question?: string,
  scope: "demo" | "member" = f.demo ? "demo" : "member",
  newVote = false,
) {
  const result: Record<string, ReturnType<typeof summarizeVotes> | null> =
    Object.fromEntries(
      (question ? [question] : polls.map((p) => p.id)).map((id) => [id, null]),
    );
  const votes = await q(
    `select v.question, v.choice as mine, g.groups->'rows' as rows, g.sampled_at as at
     from question_votes v left join question_vote_aggregates g
       on g.question=v.question and g.groups->>'scope'=$4 and g.sampled_at > statement_timestamp()-$2*interval '1 second'
     where v.owner=$1 and ($3::text is null or v.question=$3)
     order by v.question`,
    [owner, f.statsSeconds, question ?? null, scope],
  );
  // Acquire cold-question locks in the same order in every transaction.
  for (const vote of votes) {
    let snapshot = vote;
    const refreshEstimate = newVote && vote.at && isSmallSample(vote.rows);
    if (!vote.at || refreshEstimate) {
      // Compatible with the foreign-key locks taken by concurrent voters.
      await q("select id from questions where id=$1 for no key update", [
        vote.question,
      ]);
      let [fresh] = await q(
        "select groups->'rows' as rows,sampled_at as at from question_vote_aggregates where question=$1 and groups->>'scope'=$3 and sampled_at>statement_timestamp()-$2*interval '1 second'",
        [vote.question, f.statsSeconds, scope],
      );
      if (!fresh || (newVote && isSmallSample(fresh.rows))) {
        [fresh] = await q(
          `insert into question_vote_aggregates(question,sampled_at,groups)
           select $1,statement_timestamp(),jsonb_build_object('scope',$2::text,'rows',coalesce(jsonb_agg(counts),'[]'::jsonb))
           from (select choice,type,v.age_group,count(*)::int as n from question_votes v join private_profiles p on p.id=v.owner
                 where question=$1 and p.adult and (case when $2='demo' then p.auth_subject like 'demo:%'
                 else p.auth_subject ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' end) group by choice,type,v.age_group) counts
           on conflict(question) do update set sampled_at=excluded.sampled_at,groups=excluded.groups
           returning groups->'rows' as rows,sampled_at as at`,
          [vote.question, scope],
        );
      }
      snapshot = { ...vote, ...fresh };
    }
    result[vote.question] = summarizeVotes(
      snapshot as VoteSnapshot,
      vote.question,
    );
  }
  return result;
}

function summarizeVotes(entry: VoteSnapshot, question: string) {
  const counts = (rows: Row[]) => {
    const a = rows.reduce((n, r) => n + (r.choice === "a" ? r.n : 0), 0),
      b = rows.reduce((n, r) => n + (r.choice === "b" ? r.n : 0), 0);
    return { a, b, total: a + b };
  };
  const all = counts(entry.rows);
  const groups = (values: readonly string[], key: string) =>
    Object.fromEntries(
      values.map((v) => {
        const c = counts(entry.rows.filter((r: Row) => r[key] === v));
        return [v, c.total >= f.minCohort ? c : null];
      }),
    );
  return {
    mine: entry.mine,
    total: all.total,
    estimateA: estimatePercent(question, all.a, all.total, f.minCohort),
    overall: all.total >= f.minCohort ? all : null,
    types: groups(types, "type"),
    ages: groups(ageGroups, "age_group"),
    at: entry.at,
  };
}
