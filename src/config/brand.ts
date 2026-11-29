import { withBase } from "./app";

export const brand = {
  name: { ko: "디퓨", en: "DIFFU" },
  wordmark: "diffu.",
  meaning: "Different + You",
  slogan: {
    ko: "다른 건 이상한 게 아니야.",
    en: "Different doesn't mean wrong.",
  },
  description: {
    ko: "일상 속 작은 선택으로 나와 다른 사람을 알아가는 익명 소셜 공간",
    en: "An anonymous space to understand yourself and others through everyday choices.",
  },
  colors: {
    purple: "#6450c7",
    mint: "#bfebda",
    ink: "#252439",
    paper: "#faf9f6",
  },
  socialImage: withBase("/art/hero.svg"),
  logo: withBase("/art/mark.svg"),
  icons: [192, 512].map((size) => ({
    src: withBase(`/icon-${size}.png`),
    sizes: `${size}x${size}`,
    type: "image/png",
  })),
  get seo() {
    return this.name;
  },
  get openGraph() {
    return this.description;
  },
  get pwa() {
    return this.name;
  },
  get card() {
    return this.wordmark;
  },
  get email() {
    return this.name;
  },
  get notification() {
    return this.name;
  },
};
