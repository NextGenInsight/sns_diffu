export const app = {
  languages: ["ko", "en"] as const,
  defaultLanguage: "ko" as const,
  timezone: "Asia/Seoul",
  assessmentVersion: "1.0",
  market: "KR",
};
export type Lang = (typeof app.languages)[number];
export const dayKey = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: app.timezone }).format(
    new Date(),
  );
