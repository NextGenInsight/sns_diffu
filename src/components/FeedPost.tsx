"use client";
import { useState } from "react";
import { ageLabel, app, type Lang } from "@/config/app";
import { copy, type Key } from "@/lib/copy";
type Data = Record<string, any>;
function postTime(iso: string, lang: Lang) {
  const parts = new Intl.DateTimeFormat("en-US", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: app.timezone,
  }).formatToParts(new Date(iso));
  const get = (part: string) => parts.find((p) => p.type === part)?.value || "";
  return (
    (lang === "ko"
      ? get("month") + "월 " + get("day") + "일"
      : get("month") + "/" + get("day")) +
    " · " +
    get("hour") +
    ":" +
    get("minute")
  );
}
export function FeedPost({
  post,
  lang,
  onAction,
  readOnly = false,
}: {
  post: Data;
  lang: Lang;
  readOnly?: boolean;
  onAction?: (kind: string, value?: string) => Promise<unknown> | void;
}) {
  const [open, setOpen] = useState(false),
    [comment, setComment] = useState("");
  const k = lang === "ko" ? 0 : 1,
    t = (key: Key) => copy[key][k];
  const reacts = ["relate", "cheer", "same", "comfort"] as const;
  function reaction(r: (typeof reacts)[number], symbol: string) {
    return (
      <button
        key={r}
        disabled={readOnly}
        aria-pressed={post.my_reaction === r}
        onClick={() => onAction?.("react", r)}
      >
        <i aria-hidden="true">{symbol}</i>
        {t(r)} <b>{post.reaction_counts?.[r] ?? 0}</b>
      </button>
    );
  }
  return (
    <article className="socialPost">
      <div className="postHead">
        <span className="authorIcon">{post.avatar}</span>
        <div>
          <b>{post.nickname}</b>{" "}
          <small>
            {[
              post.visible_type,
              post.visible_age && ageLabel(post.visible_age, lang),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          <small className="postDate">
            {t(post.topic)} ·{" "}
            <time dateTime={post.created_at}>
              {postTime(post.created_at, lang)}
            </time>
          </small>
        </div>
        {!readOnly && !post.own && (
          <details className="postMenu">
            <summary aria-label={t("postOptions")}>•••</summary>
            <div>
              {(["follow", "report", "mute", "block"] as const).map((key) => (
                <button
                  key={key}
                  onClick={(e) => {
                    e.currentTarget.closest("details")!.open = false;
                    onAction?.(key);
                  }}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </details>
        )}
      </div>
      {post.badge_kind === "type" &&
        post.badge &&
        post.badge !== post.visible_type && (
          <span className="pill">{post.badge}</span>
        )}
      {post.badge_kind === "daily" && post.badge != null && (
        <span className="pill">
          {t((["low", "mid", "high"] as const)[Number(post.badge)])}
        </span>
      )}
      <p className="postBody">{post.body}</p>
      <div className="postActions">
        {reaction("relate", "♡")}
        {reaction("cheer", "✧")}
        <button onClick={() => setOpen(!open)} aria-expanded={open}>
          ◌ {t("comment")} {post.replies?.length || 0}
        </button>
        <button
          disabled={readOnly}
          aria-pressed={!!post.saved}
          onClick={() => onAction?.(post.saved ? "unsave" : "save")}
        >
          ⚑ {t("bookmark")}
        </button>
      </div>
      <details className="extraReactions">
        <summary>
          {t("moreReactions")} ·{" "}
          {(post.reaction_counts?.same || 0) +
            (post.reaction_counts?.comfort || 0)}
        </summary>
        {reaction("same", "≈")}
        {reaction("comfort", "❀")}
      </details>
      {open && (
        <div>
          {post.replies?.map((s: string, i: number) => (
            <p className="commentRow" key={i}>
              ↳ {s}
            </p>
          ))}
          {!readOnly && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  comment.trim() &&
                  (await onAction?.("comment", comment.trim()))
                )
                  setComment("");
              }}
            >
              <label>
                {t("comment")}
                <input
                  maxLength={800}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </label>
              <button>{t("save")}</button>
            </form>
          )}
        </div>
      )}
    </article>
  );
}
