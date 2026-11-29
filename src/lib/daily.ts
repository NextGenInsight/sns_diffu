import type { Key } from "./copy";
import { withBase } from "../config/app";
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

const dailyTips = [
  [
    [
      "물 한 잔을 마시고 5분 동안 눈을 쉬게 해요.",
      "Have a glass of water and rest your eyes for five minutes.",
      "쉬는 시간에 업무 알림 확인하기",
      "Checking work alerts during your break",
    ],
    [
      "일정 사이에 비워 둘 10분을 먼저 표시해요.",
      "Block ten free minutes between two commitments.",
      "남은 시간을 새 약속으로 채우기",
      "Filling every spare minute with plans",
    ],
    [
      "끝내고 싶은 일에서 가장 작은 한 단계만 골라요.",
      "Choose the smallest step of one task.",
      "큰 일을 한 번에 끝내려고 하기",
      "Trying to finish a big task in one sitting",
    ],
  ],
  [
    [
      "친구에게 답이 필요 없는 안부 한 줄을 보내요.",
      "Send a friend a check-in that needs no reply.",
      "상대가 원하는 걸 먼저 추측하기",
      "Guessing what someone needs",
    ],
    [
      "점심시간에 편한 사람과 10분 걸어요.",
      "Take a ten-minute lunch walk with someone you like.",
      "여러 사람의 일정을 한꺼번에 맞추기",
      "Coordinating everyone’s calendars at once",
    ],
    [
      "오늘 고마웠던 한 사람에게 구체적으로 말해 봐요.",
      "Tell one person exactly what you appreciated today.",
      "대화하면서 다음 답부터 준비하기",
      "Planning your reply while someone is talking",
    ],
  ],
  [
    [
      "하던 일 하나를 15분만 방해 없이 이어가요.",
      "Give one task fifteen uninterrupted minutes.",
      "집중하는 동안 메신저를 열어두기",
      "Keeping chat open while concentrating",
    ],
    [
      "아이디어를 메모하고 오늘 해볼 실험 하나를 골라요.",
      "Write down an idea and pick one small experiment.",
      "아이디어마다 바로 일정을 잡기",
      "Scheduling every idea immediately",
    ],
    [
      "내일의 첫 행동을 한 문장으로 남겨요.",
      "Leave yourself a one-sentence first step for tomorrow.",
      "시작 전에 계획을 완벽하게 다듬기",
      "Polishing the whole plan before starting",
    ],
  ],
] as const;
export function guidance(
  day: string,
  state: { energy: number; social: number; mood: number } | undefined,
  k: 0 | 1,
) {
  const group = !state || state.energy === 0 ? 0 : state.social === 2 ? 1 : 2;
  const index =
    (Math.floor(Date.parse(day + "T00:00:00Z") / 86400000) +
      (state?.mood ?? 0)) %
    3;
  const tip = dailyTips[group][index];
  return { todo: tip[k], avoid: tip[k + 2] };
}
export function dailyArt(title: Key) {
  const code =
    (
      {
        nestBuilder: "ESTJ",
        quietObserver: "INFJ",
        connector: "ENFJ",
        shine: "ENFP",
        dreamer: "INFP",
        refresh: "ISFP",
      } as Record<string, string>
    )[title] || "ISFP";
  return withBase("/art/characters/" + code + ".svg");
}
