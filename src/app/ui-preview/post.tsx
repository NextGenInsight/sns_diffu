import { FeedPost } from "@/components/FeedPost";
import { type Lang } from "@/config/app";
export function PreviewPost({ lang }: { lang: Lang }) {
  return (
    <FeedPost
      readOnly
      lang={lang}
      post={{
        id: "preview",
        avatar: "✿",
        nickname: lang === "ko" ? "보라 (예시)" : "Bora (example)",
        body:
          lang === "ko"
            ? "빈 토요일에 동네 산책길을 새로 찾았어요."
            : "I found a new neighborhood walk on my free Saturday.",
        topic: "life",
        visible_type: "INFP",
        visible_age: "30",
        created_at: "2026-01-01T08:00:00Z",
        reaction_counts: { relate: 6, same: 1, cheer: 3, comfort: 0 },
        replies: [],
      }}
    />
  );
}
