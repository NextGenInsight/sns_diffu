// Song et al. (2021), table 9: self-scored preferences, Korean sample, N=19,070.
// The poll-to-preference mapping is editorial. The study did not ask our questions.
export const referenceStudy =
  "https://www.career4u.net/ResourceCenter/ResourceCenter_View.asp?Seq=8500";
const preferenceCounts = {
  E: 9960,
  I: 9110,
  S: 12158,
  N: 6912,
  T: 8990,
  F: 10080,
  J: 10463,
  P: 8607,
};
const pairs: Record<string, string> = {
  comfort: "TF",
  dayoff: "IE",
  travel: "JP",
  newplace: "JP",
  gathering: "EI",
  idea: "SN",
  weekend: "JP",
  news: "EI",
};

export function pollReference(question: string) {
  const pair = pairs[question];
  // For questions without a clear corresponding dimension, use an even prior.
  const a = pair
    ? preferenceCounts[pair[0] as keyof typeof preferenceCounts] / 19070
    : 0.5;
  return { pair, a };
}

export function estimatePercent(
  question: string,
  a: number,
  total: number,
  threshold: number,
) {
  const weight = Math.max(0, threshold - total);
  return Math.round(
    (100 * (a + weight * pollReference(question).a)) / (total + weight),
  );
}
