import type { Key } from "./copy";
export function dailyTitle(
  type: string | undefined,
  state: { mood: number; energy: number; social: number },
): Key {
  if (state.energy === 0)
    return type?.includes("J") ? "nestBuilder" : "quietObserver";
  if (state.social === 2 && type?.startsWith("E")) return "connector";
  if (state.mood === 2) return "shine";
  return type?.includes("N") ? "dreamer" : "refresh";
}
// An entertainment-only daily writing prompt, independent of assessments and votes.
export function skyPrompt(date: string, birthday: string): Key {
  const seed =
    Number(date.replaceAll("-", "")) +
    Number(birthday.slice(5, 10).replace("-", ""));
  return (["sky1", "sky2", "sky3", "sky4"] as const)[seed % 4];
}
export const axisLabels = [
  [
    ["교류하며 충전", "Recharge with others"],
    ["혼자서 충전", "Recharge alone"],
  ],
  [
    ["눈앞의 단서", "Concrete details"],
    ["떠오르는 가능성", "New possibilities"],
  ],
  [
    ["방법 찾기", "Look for solutions"],
    ["마음 살피기", "Attend to feelings"],
  ],
  [
    ["순서 정하기", "Make a plan"],
    ["여지를 두기", "Stay open"],
  ],
] as const;
