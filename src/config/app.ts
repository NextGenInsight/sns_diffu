export const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(
  /\/+$/,
  "",
);

export function withBase(path: string) {
  if (!path.startsWith("/")) return path;
  if (basePath && (path === basePath || path.startsWith(basePath + "/")))
    return path;
  return basePath ? `${basePath}${path}` : path;
}

export const app = {
  languages: ["ko", "en"] as const,
  defaultLanguage: "ko" as const,
  timezone: "Asia/Seoul",
  assessmentVersion: "2.0",
  market: "KR",
};
export type Lang = (typeof app.languages)[number];
export const dayKey = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: app.timezone }).format(
    new Date(),
  );

export const ageGroups = ["18-19", "20", "30", "40", "50", "60+"] as const;

export function ageLabel(value: string, lang: Lang) {
  if (value === "18-19") return lang === "ko" ? "18~19세" : "18–19";
  if (value === "60+") return lang === "ko" ? "60대 이상" : "60+";
  return lang === "ko" ? value + "대" : value + "s";
}
