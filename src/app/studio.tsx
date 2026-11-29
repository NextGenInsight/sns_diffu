"use client";
import { dailyTitle, skyPrompt, guidance, dailyArt } from "@/lib/daily";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { features } from "@/config/features";
import { brand } from "@/config/brand";
import { dayKey, ageLabel, withBase, type Lang } from "@/config/app";
import { copy, type Key } from "@/lib/copy";
import {
  modes,
  polls,
  types,
  score,
  featuredPolls,
  followUpQuestions,
} from "@/lib/bank";
import { AssessmentResult, type Report } from "@/components/AssessmentResult";
import { FeedPost } from "@/components/FeedPost";
import {
  Bar,
  Insight,
  ReferenceBar,
  type Distribution,
} from "@/components/Insight";
import { choiceArt, sceneCover, sceneOption } from "@/config/assessment-art";
type Data = Record<string, any>;
type Mode = keyof typeof modes;
function randomId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  const b = new Uint8Array(16);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  )
    crypto.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (v) => v.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const tabs = ["today", "feed", "journal", "ai", "me"] as const;
type Tab = (typeof tabs)[number];
const paths = [
  "M3 11 12 3l9 8v9h-6v-6H9v6H3z",
  "M3 5h18v12H9l-5 4v-4H3z",
  "M5 3h14v18H5zm4 6h6m-6 4h6",
  "m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0m-4 13a8 8 0 0 1 16 0",
];
function Icon({ n }: { n: number }) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[n]} />
    </svg>
  );
}
async function api(action: string, data: Data = {}) {
  const r = await fetch(withBase("/api/v1/" + action), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error);
  return j;
}
const topics = ["work", "love", "life", "hobby"] as const,
  ages = ["18-19", "20", "30", "40", "50", "60+"],
  moods = ["low", "mid", "high"] as const;
const checkInSteps = [
  { id: "mood", options: moods },
  { id: "energy", options: ["rest", "steady", "full"] },
  { id: "social", options: ["alone", "few", "many"] },
] as const;
export default function Studio() {
  const [lang, setLang] = useState<Lang>("ko"),
    [theme, setTheme] = useState("light"),
    [tab, setTab] = useState<Tab>("today"),
    [home, setHome] = useState<Data>({}),
    [panel, setPanel] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [mode, setMode] = useState<Mode>("quick"),
    [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [result, setResult] = useState<Report | null>(null),
    [adaptive, setAdaptive] = useState(false),
    [applied, setApplied] = useState(false),
    [daily, setDaily] = useState<number[]>([]),
    [pid, setPid] = useState("comfort"),
    [person, setPerson] = useState<Data>({}),
    [journal, setJournal] = useState<Data>({}),
    [links, setLinks] = useState<Data[]>([]),
    [token, setToken] = useState(""),
    [external, setExternal] = useState(false),
    [consent, setConsent] = useState(false),
    [shareConsent, allowShare] = useState(false),
    [news, setNews] = useState<Data[]>([]),
    [loadedFeed, setLoadedFeed] = useState(""),
    [fm, setFm] = useState<Key>("forYou"),
    [asOf, setAsOf] = useState<Data | null>(null),
    [hasMore, setHasMore] = useState(false),
    [email, setEmail] = useState(""),
    [suggest, setSuggest] = useState<Data | null>(null),
    [level, setLevel] = useState(1),
    [authEmail, setAuthEmail] = useState(false);
  const pendingReflection = useRef<{
    subject: string;
    text: string;
    key: string;
  } | null>(null);
  const lock = useRef(false),
    dialog = useRef<HTMLDialogElement>(null),
    u = home.user,
    k = lang === "ko" ? 0 : 1;
  const t = (key: Key) => copy[key][k],
    form = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      return Object.fromEntries(new FormData(e.currentTarget));
    },
    msg = (e: unknown) => {
      const code = (e as Error).message;
      setErr(
        code === "adult" ? "adultError" : code in copy ? code : "unavailable",
      );
    };
  async function refresh() {
    const h = await api("home");
    setHome(h);
    if (h.user) setLang(h.user.lang);
    return h;
  }
  async function work(fn: () => Promise<unknown>) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setErr("");
    try {
      await fn();
      return true;
    } catch (e) {
      msg(e);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    setLang(localStorage.getItem("lang") === "en" ? "en" : "ko");
    setTheme(localStorage.getItem("theme") || "light");
    const search = new URLSearchParams(location.search);
    if (search.has("profile") || search.has("auth")) setTab("me");
    if (search.get("auth") === "error") setErr("auth");
    refresh().catch(msg);
    const s = search.get("q");
    if (s) {
      api("shared", { token: s })
        .then((v) => {
          setPid(v.question);
          setToken(s);
          setExternal(true);
          setPanel("poll");
        })
        .catch(msg);
    }
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register(withBase("/sw.js")).catch(() => {});
  }, []);
  useEffect(() => {
    const manifest = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    );
    if (manifest)
      manifest.href = lang === "en" ? "/pwa?lang=en" : "/manifest.webmanifest";
    document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    document.title = brand.name[lang] + " · " + brand.slogan[lang];
  }, [lang, theme]);
  useEffect(() => setSuggest(null), [lang]);
  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal();
    if (!panel) dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    if (!u) return;
    let live = true;
    api("feed", { mode: fm })
      .then((v) => {
        if (live) {
          setLoadedFeed(u.id + "/" + fm);
          setNews(v.items);
          setAsOf(v.cursor);
          setHasMore(!!v.cursor);
        }
      })
      .catch(msg);
    return () => {
      live = false;
    };
  }, [u?.id, fm, u?.preferences, tab]);
  const questions = adaptive ? followUpQuestions(mode, answers) : modes[mode];
  useEffect(() => {
    if (!panel) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [!!panel]);
  useEffect(() => {
    if (panel === "test") {
      const next = questions[index + 1];
      if (next)
        next.art.forEach((_, i) => {
          new Image().src = choiceArt(next, i).src;
        });
    }
  }, [panel, mode, index, adaptive]);
  useEffect(() => {
    if (panel !== "check") return;
    const next = checkInSteps[daily.length + 1];
    for (const key of next?.options ?? []) {
      const art = sceneOption(next.id, key);
      if (art) new Image().src = art.src;
    }
  }, [panel, daily.length]);
  useEffect(() => {
    const content = dialog.current?.querySelector(".modalBody");
    if (content) content.scrollTop = 0;
    if (panel === "test")
      dialog.current
        ?.querySelector<HTMLElement>(".questionSlide h2")
        ?.focus({ preventScroll: true });
  }, [panel, index, adaptive]);
  const requireUser = (fn: () => void) => {
    if (u) fn();
    else {
      setPanel("");
      setTab("me");
      setErr("login");
    }
  };
  const mutation = (act: string, d: Data, after?: () => void) =>
    work(async () => {
      await api(act, d);
      await refresh();
      after?.();
    });
  function start(m: Mode) {
    setAdaptive(false);
    setApplied(false);
    setMode(m);
    setIndex(0);
    setAnswers({});
    setPanel("test");
  }
  function answer(c: string) {
    const qs = questions,
      next = { ...answers, [qs[index].id]: c };
    setAnswers(next);
    if (index + 1 < qs.length) {
      setIndex(index + 1);
      return;
    }
    void work(async () => {
      setResult(
        u
          ? await api("assessment", { mode, answers: next, adaptive })
          : score(mode, next, adaptive),
      );
      if (u) await refresh();
      setPanel("result");
    });
  }
  function goto(next: Tab) {
    setTab(next);
    setErr("");
    setPanel("");
    window.scrollTo({ top: 0 });
  }
  function openPoll(id: string) {
    setPid(id);
    setExternal(false);
    setToken("");
    setPanel("poll");
  }
  const poll = polls.find((p) => p.id === pid)!,
    vote = home.votes?.[pid];
  const button = (key: Key, fn: () => void, cls = "soft") => (
    <button className={cls} disabled={busy} onClick={fn}>
      {t(key)}
    </button>
  );
  const select = (
    name: string,
    values: readonly string[],
    value?: string,
    labels = false,
  ) => (
    <select name={name} defaultValue={value}>
      {values.map((v) => (
        <option key={v} value={v}>
          {labels
            ? t(v as Key)
            : name === "age"
              ? ageLabel(v, lang)
              : v || t("unknown")}
        </option>
      ))}
    </select>
  );
  const switches = (
    name: string,
    values: readonly string[],
    selected: string[] = [],
    labels = false,
  ) => (
    <div className="chips">
      {values.map((v) => (
        <label key={v}>
          <input
            type="checkbox"
            name={name}
            value={v}
            defaultChecked={selected.includes(v)}
          />
          {labels ? t(v as Key) : name === "ages" ? ageLabel(v, lang) : v}
        </label>
      ))}
    </div>
  );
  async function writeSettings(
    newLang: Lang,
    publicType: boolean,
    publicAge: boolean,
  ) {
    setLang(newLang);
    if (u) {
      setHome((current) => ({
        ...current,
        user: {
          ...current.user,
          lang: newLang,
          public_type: publicType,
          public_age: publicAge,
        },
      }));
      try {
        await api("settings", { lang: newLang, publicType, publicAge });
      } catch (error) {
        setLang(lang);
        setHome((current) => ({ ...current, user: u }));
        throw error;
      }
    }
    localStorage.setItem("lang", newLang);
  }
  function optionImage(question: typeof poll, index: number) {
    const art = choiceArt(question, index);
    return (
      <img
        src={art.src}
        alt={art.alt?.[lang] ?? question.options[index][k]}
        onError={({ currentTarget }) => {
          if (currentTarget.getAttribute("src") !== art.fallback)
            currentTarget.src = art.fallback;
        }}
      />
    );
  }
  function checkInImage(group: string, key: string, compact = false) {
    const art = sceneOption(group, key);
    if (!art) return null;
    return (
      <img
        src={compact ? (art.thumbnail ?? art.src) : art.src}
        alt={art.alt[lang]}
      />
    );
  }
  function pollCard(p: typeof poll, i: number) {
    const lead = i === 0 && p.id === featured[0].id;
    return (
      <button
        key={p.id}
        className={"pollcard tint" + i + (lead ? " leadPoll" : "")}
        onClick={() => openPoll(p.id)}
      >
        <div className="pollArt">
          {sceneCover(p.id) || lead ? (
            <img
              className="featureIllo"
              loading={lead ? "eager" : "lazy"}
              src={
                sceneCover(p.id) ?? withBase("/art/questions/" + p.id + ".svg")
              }
              alt={p.options.map((o) => o[k]).join(" / ")}
            />
          ) : (
            <>
              <img src={withBase("/art/" + p.art[0] + ".svg")} alt="" />
              <img src={withBase("/art/" + p.art[1] + ".svg")} alt="" />
            </>
          )}
        </div>
        <div>
          <small>{t("pollNum")}</small>
          <h3>{p.q[k]}</h3>
          <span>
            {p.options[0][k]} <i>vs</i> {p.options[1][k]}
          </span>
        </div>
        <b>↗</b>
      </button>
    );
  }
  const featured = featuredPolls(dayKey());
  const date = new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-US", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "Asia/Seoul",
  }).format(new Date());
  const nav = (
    <>
      {tabs.map((v, i) => (
        <button
          aria-current={v === tab ? "page" : undefined}
          onClick={() => goto(v)}
          key={v}
        >
          <Icon n={i} />
          <span>{t(v)}</span>
        </button>
      ))}
    </>
  );
  const feedReady = !!u && loadedFeed === u.id + "/" + fm;
  const title = home.daily ? dailyTitle(u?.type, home.daily) : "refresh";
  const tip = guidance(dayKey(), home.daily, k);
  const featuredVote = home.votes?.[featured[0].id];
  const watchedPoll =
    panel === "poll" && !external && vote
      ? pid
      : !panel && tab === "feed" && featuredVote
        ? featured[0].id
        : null;
  useEffect(() => {
    if (!watchedPoll || !u?.id) return;
    let active = true;
    let pending = false;
    async function update() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const result = await api("pollResult", { poll: watchedPoll });
        if (active && result)
          setHome((current) =>
            current.user?.id === u.id
              ? {
                  ...current,
                  votes: { ...current.votes, [watchedPoll!]: result },
                }
              : current,
          );
      } catch {
        // Keep the last timestamped result while offline. Retry next interval.
      } finally {
        pending = false;
      }
    }
    void update();
    const timer = window.setInterval(update, features.statsSeconds * 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [watchedPoll, u?.id]);
  function postCard(post: Data) {
    return (
      <FeedPost
        key={post.id}
        post={post}
        lang={lang}
        onAction={(kind, value) =>
          mutation("engage", { post: post.id, kind, value })
        }
      />
    );
  }
  const actualPeople = home.people || [];
  return (
    <>
      <header>
        <div className="top">
          <button
            className="wordmark"
            onClick={() => goto("today")}
            aria-label={brand.name[lang]}
          >
            <img src={brand.logo} alt="" />
            {brand.wordmark}
          </button>
          <nav>{nav}</nav>
          <button
            className="profileBadge"
            onClick={() => goto("me")}
            aria-label={t("profile")}
          >
            {u?.avatar || "✳"}
          </button>
        </div>
      </header>
      <main>
        <div className="heading">
          <div>
            <small className="kicker">
              <i />
              {date}
            </small>
            <h1>
              {tab === "today" && home.daily
                ? t(title)
                : t(
                    (
                      {
                        today: "home",
                        feed: "socialTitle",
                        journal: "journalTitle",
                        ai: "aiTitle",
                        me: "profile",
                      } as const
                    )[tab],
                  )}
              <em>.</em>
            </h1>
          </div>
          {home.demo && <small className="demo">{t("demo")}</small>}
        </div>
        {err && (
          <div role="alert" className="notice">
            {t(err as Key)} <button onClick={() => setErr("")}>×</button>
          </div>
        )}
        {tab === "today" && (
          <div className={u ? "todayStream memberStream" : "todayStream"}>
            <div className="landing">
              <article className={u ? "miniTest" : "hero"}>
                {u ? (
                  <button className="soft" onClick={() => start("quick")}>
                    {t("start")} →
                  </button>
                ) : (
                  <>
                    {" "}
                    <div>
                      <span className="pill">✳ {t("quick")}</span>
                      <h2>{t("hero")}</h2>
                      <p>{t("heroSub")}</p>
                      <button
                        className="primary"
                        onClick={() => start("quick")}
                      >
                        {t("start")}　→
                      </button>
                      <small>
                        12 {t("qcount")} · {t("minutes")}
                      </small>
                    </div>
                    <img src={withBase("/art/hero.svg")} alt={t("discover")} />
                  </>
                )}
              </article>
              <article className="check">
                <div className="tiny">{t("daily")}</div>
                {home.daily && (
                  <img className="dayAvatar" src={dailyArt(title)} alt="" />
                )}
                <h2>
                  {u && home.daily
                    ? t(dailyTitle(u.type, home.daily))
                    : t("mood")}
                </h2>
                <p>
                  {home.daily
                    ? t("personality") +
                      " · " +
                      (u?.type || "—") +
                      "  /  " +
                      t(moods[home.daily.mood])
                    : t("dailySub")}
                </p>
                <div className="faces">
                  {["🌧️", "⛅", "☀️"].map((v, i) => (
                    <button
                      key={v}
                      aria-label={t(moods[i])}
                      onClick={() =>
                        requireUser(() => {
                          setDaily([i]);
                          setPanel("check");
                        })
                      }
                    >
                      {checkInImage("mood", moods[i], true) ?? v}
                      <span>{t(moods[i])}</span>
                    </button>
                  ))}
                </div>
                <button
                  className="textBtn"
                  onClick={() =>
                    requireUser(() => {
                      setDaily([]);
                      setPanel("check");
                    })
                  }
                >
                  {t("daily")}　→
                </button>
              </article>
            </div>
            <section className="questionShelf">
              <div className="sectionTitle">
                <div>
                  <h2>{t("question")}</h2>
                </div>
                <small>{t("hint")}</small>
              </div>
              <div className="pollGrid">{featured.map(pollCard)}</div>
              <details className="archive">
                <summary>{t("archive")}</summary>
                <div className="pollGrid">
                  {polls
                    .filter((p) => !featured.includes(p))
                    .map((p, i) => pollCard(p, i % 3))}
                </div>
              </details>
            </section>
            <div className="twocol">
              <article className="box">
                <small className="kicker">{t("private")}</small>
                <h2>{t("people")}</h2>
                <p>
                  {u?.id && home.people.length
                    ? home.people.map((x: Data) => x.alias).join(" · ")
                    : t("emptyPeople")}
                </p>
                {button("person", () =>
                  requireUser(() => {
                    setPerson({});
                    setPanel("person");
                  }),
                )}
              </article>
              <article className="box">
                <small className="kicker">{t("dailyTag")}</small>
                <h2>
                  {t("todo")} · {t("avoid")}
                </h2>
                <p>
                  {t("todo")} · {tip.todo}
                </p>
                <p>
                  {t("avoid")} · {tip.avoid}
                </p>
                {home.daily && (
                  <details>
                    <summary>{t("detail")}</summary>
                    <form
                      onSubmit={(e) => {
                        const d = form(e);
                        mutation("daily", {
                          ...home.daily,
                          motivation:
                            d.motivation === "" ? null : Number(d.motivation),
                          activity: d.activity,
                        });
                      }}
                    >
                      <label>
                        {t("motive")}
                        <select
                          name="motivation"
                          defaultValue={home.daily.motivation ?? ""}
                        >
                          <option value="">{t("unknown")}</option>
                          {moods.map((m, i) => (
                            <option value={i} key={i}>
                              {t(m)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("activity")}
                        <select
                          name="activity"
                          defaultValue={home.daily.activity || ""}
                        >
                          <option value="">{t("unknown")}</option>
                          {(["resting", "exploring", "focused"] as const).map(
                            (v) => (
                              <option key={v} value={v}>
                                {t(v)}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      <button>{t("save")}</button>
                    </form>
                  </details>
                )}
                {u?.birthday && (
                  <details>
                    <summary>{t("sky")}</summary>
                    <p>{t(skyPrompt(dayKey(), u.birthday))}</p>
                  </details>
                )}
              </article>
            </div>
            {u && (
              <section className="homeFeed">
                <div className="sectionTitle">
                  <h2>{t("recommended")}</h2>
                  <button className="textBtn" onClick={() => goto("feed")}>
                    {t("feed")} →
                  </button>
                </div>
                {!feedReady ? (
                  <p role="status">{t("loading")}</p>
                ) : news.length ? (
                  news.slice(0, 2).map(postCard)
                ) : (
                  <button
                    className="soft"
                    onClick={() => {
                      goto("feed");
                      setPanel("post");
                    }}
                  >
                    {t("emptyFeed")}　{t("post")} →
                  </button>
                )}
              </section>
            )}
          </div>
        )}
        {tab === "me" && (
          <div className="twocol">
            <article className="box">
              <h2>{t("settings")}</h2>
              {home.demo && (
                <a className="previewLink" href={"/ui-preview?lang=" + lang}>
                  {t("devPreview")} ↗
                </a>
              )}
              <label>
                {t("language")}
                <select
                  disabled={busy}
                  value={lang}
                  onChange={(e) =>
                    void work(() =>
                      writeSettings(
                        e.target.value as Lang,
                        !!u?.public_type,
                        !!u?.public_age,
                      ),
                    )
                  }
                >
                  <option value="ko">Korean</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label>
                {t("theme")}
                <select
                  value={theme}
                  onChange={(e) => {
                    setTheme(e.target.value);
                    localStorage.setItem("theme", e.target.value);
                  }}
                >
                  {["light", "dark"].map((v) => (
                    <option key={v} value={v}>
                      {t(v as Key)}
                    </option>
                  ))}
                </select>
              </label>
              <hr />
              <h2>{t("discover")}</h2>
              {button("quick", () => start("quick"))}{" "}
              {button("deep", () => start("deep"))}
              {u && (
                <>
                  <hr />
                  <h2>
                    {u.avatar} {u.nickname}
                  </h2>
                  {(["showAge", "showType"] as const).map((v) => (
                    <label className="inline" key={v}>
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={v === "showAge" ? u.public_age : u.public_type}
                        onChange={(e) =>
                          void work(() =>
                            writeSettings(
                              lang,
                              v === "showType"
                                ? e.target.checked
                                : u.public_type,
                              v === "showAge" ? e.target.checked : u.public_age,
                            ),
                          )
                        }
                      />
                      {t(v)}
                    </label>
                  ))}
                  <form
                    onSubmit={(e) => {
                      const d = form(e);
                      mutation("manual", d);
                    }}
                  >
                    <label>
                      {t("personality")}
                      {select("type", types, u.type)}
                    </label>
                    <button>{t("free")}</button>
                  </form>
                  <details>
                    <summary>{t("history")}</summary>
                    {home.history.map((v: Data, i: number) => (
                      <p key={i}>
                        {v.type} ·{" "}
                        {t(
                          v.source === "manual"
                            ? "manual"
                            : v.source === "quick"
                              ? "quickSource"
                              : "deepSource",
                        )}{" "}
                        · {v.created_at.slice(0, 10)}
                      </p>
                    ))}
                  </details>
                  <form onSubmit={(e) => mutation("birthday", form(e))}>
                    <label>
                      {t("birthday")}
                      <input
                        type="date"
                        name="birthday"
                        max={dayKey()}
                        defaultValue={u.birthday || ""}
                      />
                    </label>
                    <button>{t("save")}</button>
                  </form>
                  {button(
                    "logout",
                    () =>
                      void work(async () => {
                        await api("logout");
                        setHome({});
                        setNews([]);
                        setLoadedFeed("");
                        setSuggest(null);
                        setLinks([]);
                        await refresh();
                      }),
                  )}
                </>
              )}
            </article>
            {!u ? (
              <article className="box">
                <h2>{t("join")}</h2>
                {home.demo && <p>{t("demoNote")}</p>}
                <form
                  onSubmit={(e) => {
                    const f = e.currentTarget,
                      d = form(e);
                    void work(async () => {
                      if (!d.adult) throw Error("adult");
                      if (home.demo || home.authenticated) {
                        await api(home.demo ? "demo" : "register", {
                          ...d,
                          lang,
                          adult: true,
                          interests: new FormData(f).getAll("interests"),
                        });
                        await refresh();
                        setErr("");
                      } else if (authEmail) {
                        await api("verify", {
                          email,
                          code: d.code,
                          adult: true,
                        });
                        await refresh();
                      } else {
                        await api("email", { email: d.email, adult: true });
                        setEmail(String(d.email));
                        setAuthEmail(true);
                        setErr("sent");
                      }
                    });
                  }}
                >
                  {home.demo || home.authenticated ? (
                    <>
                      <label>
                        {t("nickname")}
                        <input name="nickname" required maxLength={40} />
                      </label>
                      <label>
                        {t("avatar")}
                        {select("avatar", ["✳", "☀", "☁", "✿"])}
                      </label>
                      <label>
                        {t("age")}
                        {select("age", ages)}
                      </label>
                      <label>
                        {t("personality")} · {t("optional")}
                        {select("type", ["", ...types])}
                      </label>
                      {t("interests")}
                      {switches("interests", topics, [], true)}
                    </>
                  ) : (
                    <label>
                      {t(authEmail ? "code" : "email")}
                      <input
                        name={authEmail ? "code" : "email"}
                        required
                        type={authEmail ? "text" : "email"}
                      />
                    </label>
                  )}
                  <label className="inline">
                    <input
                      type="checkbox"
                      name="adult"
                      required
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    {t("adult")}
                  </label>
                  <button disabled={busy} className="primary">
                    {t(
                      home.demo || home.authenticated
                        ? "join"
                        : authEmail
                          ? "verify"
                          : "sendCode",
                    )}
                  </button>
                  {!home.demo && !home.authenticated && (
                    <button
                      type="button"
                      onClick={() =>
                        void work(async () => {
                          const a = await api("google", { adult: consent });
                          location.assign(a.url);
                        })
                      }
                    >
                      {t("google")}
                    </button>
                  )}
                </form>
              </article>
            ) : (
              <article className="box">
                <h2>{t("people")}</h2>
                {home.people.map((v: Data) => (
                  <div className="person" key={v.id}>
                    <b>
                      {v.avatar} {v.alias}
                    </b>
                    <small>
                      {t(v.relation)} · {v.type || "—"}
                    </small>
                    {button("edit", () => {
                      setPerson(v);
                      setPanel("person");
                    })}
                    {button("remove", () =>
                      mutation("remove", { table: "people", id: v.id }),
                    )}
                  </div>
                ))}
                {button("add", () => {
                  setPerson({});
                  setPanel("person");
                })}
                <hr />
                <details>
                  <summary>{t("pref")}</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      mutation(
                        "preferences",
                        Object.fromEntries(
                          ["ages", "types", "topics"].map((v) => [
                            v,
                            fd.getAll(v),
                          ]),
                        ),
                      );
                    }}
                  >
                    {t("prefAges")}
                    {switches("ages", ages, u.preferences.ages)}
                    {t("prefTypes")}
                    {switches("types", types, u.preferences.types)}
                    {t("interests")}
                    {switches("topics", topics, u.preferences.topics, true)}
                    <button>{t("save")}</button>
                  </form>
                </details>
                <hr />
                {button(
                  "shareLinks",
                  () =>
                    void work(async () => {
                      setLinks(await api("links"));
                      setPanel("links");
                    }),
                )}
              </article>
            )}
          </div>
        )}
        {tab === "journal" && (
          <article className="box narrow">
            <div className="sectionTitle">
              <h2>{t("entry")}</h2>
              {button(
                "write",
                () =>
                  requireUser(() => {
                    setJournal({});
                    setPanel("entry");
                  }),
                "primary",
              )}
            </div>
            <small>{t("private")}</small>
            {!home.journals?.length && <p>{t("journalEmpty")}</p>}
            {home.journals?.map((v: Data) => (
              <div className="record" key={v.id}>
                <small>
                  {v.created_at.slice(0, 10)}　{v.emotion}
                </small>
                <p>{v.body}</p>
                {button("edit", () => {
                  setJournal(v);
                  setPanel("entry");
                })}{" "}
                {button("remove", () =>
                  mutation("remove", { table: "journals", id: v.id }),
                )}{" "}
                {button("publish", () => {
                  if (confirm(t("confirmPublish")))
                    mutation("post", { body: v.body, topic: "life" });
                })}
              </div>
            ))}
          </article>
        )}
        {tab === "feed" && (
          <div className="narrow">
            <div className="sectionTitle">
              {selectFeed()}
              {button(
                "post",
                () => requireUser(() => setPanel("post")),
                "primary",
              )}
            </div>
            <div className="feedStack">
              {(feedReady ? news : []).slice(0, 1).map(postCard)}
              {pollCard(featured[0], 0)}
              {(feedReady ? news : []).slice(1, 2).map(postCard)}
              {featuredVote && (
                <article className="box">
                  <small>{t("stats")}</small>
                  <h3>{featured[0].q[k]}</h3>
                  <Insight
                    poll={featured[0]}
                    vote={featuredVote}
                    people={[]}
                    k={k}
                    compact
                  />
                  <button
                    className="textBtn"
                    onClick={() => openPoll(featured[0].id)}
                  >
                    {t("view")} →
                  </button>
                </article>
              )}
              {(feedReady ? news : []).slice(2, 3).map(postCard)}
              {u && actualPeople.length > 0 && (
                <article className="box feedPeople">
                  <h3>{t("people")}</h3>
                  {actualPeople.slice(0, 3).map((person: Data) => (
                    <div key={person.id}>
                      {featuredVote?.types[person.type] ? (
                        <Bar
                          label={person.alias + " · " + person.type}
                          counts={featuredVote.types[person.type]}
                        />
                      ) : (
                        <b>
                          {person.avatar} {person.alias} · {person.type || "—"}
                        </b>
                      )}
                    </div>
                  ))}
                  <small>{t("notActual")}</small>
                  <button
                    className="textBtn"
                    onClick={() => openPoll(featured[0].id)}
                  >
                    {t("question")} →
                  </button>
                </article>
              )}

              {u && (
                <article className="feedCheck">
                  <img src={dailyArt(title)} alt="" />
                  <div>
                    <small>{t("daily")}</small>
                    <h3>{t(home.daily ? title : "mood")}</h3>
                  </div>
                  {button("daily", () => {
                    setDaily([]);
                    setPanel("check");
                  })}
                </article>
              )}
              {(feedReady ? news : []).slice(3).map(postCard)}
              {!feedReady && u ? (
                <p role="status">{t("loading")}</p>
              ) : (
                !news.length && <p className="cohortNote">{t("emptyFeed")}</p>
              )}
            </div>
            {feedReady &&
              hasMore &&
              button(
                "more",
                () =>
                  void work(async () => {
                    const v = await api("feed", { mode: fm, cursor: asOf });
                    setNews([...news, ...v.items]);
                    setAsOf(v.cursor);
                    setHasMore(!!v.cursor);
                  }),
              )}
          </div>
        )}
        {tab === "ai" && (
          <article className="box narrow">
            <small className="kicker">{t("ai")}</small>
            <h2>{t("aiTitle")}</h2>
            <p>{t("aiSub")}</p>
            <small>
              {t(
                home.demo
                  ? "mock"
                  : home.aiAvailable
                    ? "externalAi"
                    : "offline",
              )}
            </small>
            <p>
              {home.remaining ?? 10} {t("remaining")}
            </p>
            <form
              onSubmit={(e) => {
                const d = form(e);
                requireUser(
                  () =>
                    void work(async () => {
                      const text = String(d.text);
                      const pending = pendingReflection.current;
                      const request =
                        pending?.subject === u.id && pending?.text === text
                          ? pending
                          : { subject: u.id, text, key: randomId() };
                      pendingReflection.current = request;
                      const v = await api("ai", {
                        text,
                        key: request.key,
                      }).catch((error) => {
                        if (error.message === "failedReflection")
                          pendingReflection.current = null;
                        throw error;
                      });
                      pendingReflection.current = null;
                      setSuggest(v);
                      setLevel(v.suggestion);
                      await refresh();
                    }),
                );
              }}
            >
              <label>
                {t("entry")}
                <textarea required maxLength={800} name="text" />
              </label>
              <button
                disabled={busy || home.remaining === 0 || !home.aiAvailable}
                className="primary"
              >
                {t("ask")}
              </button>
            </form>
            {suggest && (
              <div className="record">
                <p>{suggest.reflection}</p>
                <p>{t("suggest")}</p>
                <select
                  value={level}
                  onChange={(e) => setLevel(+e.target.value)}
                >
                  {moods.map((m, i) => (
                    <option key={m} value={i}>
                      {t(m)}
                    </option>
                  ))}
                </select>
                {(["accept", "reject"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() =>
                      mutation(
                        "decide",
                        { id: suggest.id, level, decision: v },
                        () => setSuggest(null),
                      )
                    }
                  >
                    {t(v)}
                  </button>
                ))}
              </div>
            )}
          </article>
        )}
      </main>
      <footer>
        <b>{brand.wordmark}</b>　{brand.slogan[lang]}
      </footer>
      <nav className="mobileNav">{nav}</nav>
      <dialog
        aria-label={t(
          panel === "test"
            ? "discover"
            : panel === "poll"
              ? "insight"
              : "introTitle",
        )}
        ref={dialog}
        onCancel={() => setPanel("")}
      >
        <div className="modalTop">
          <small className="kicker">
            {brand.wordmark} /{" "}
            {t(
              panel === "test"
                ? "discover"
                : panel === "poll"
                  ? "insight"
                  : "introTitle",
            )}
          </small>
          <button aria-label={t("close")} onClick={() => setPanel("")}>
            ×
          </button>
        </div>
        <div className="modalBody">
          {err && <p role="alert">{t(err as Key)}</p>}
          {panel === "test" && (
            <>
              <small aria-live="polite">
                {adaptive
                  ? t("followUpLabel")
                  : t(mode === "quick" ? "quick" : "deepName")}
                　{index + 1} / {questions.length}
              </small>
              <progress
                aria-label={t("progressLabel")}
                value={index + 1}
                max={questions.length}
              />
              <div className="questionSlide" key={questions[index].id}>
                <h2 tabIndex={-1}>{questions[index].q[k]}</h2>
                <div className="choices">
                  {questions[index].options.map((option, i) => {
                    return (
                      <button
                        key={i}
                        aria-label={option[k]}
                        disabled={busy}
                        onClick={() => answer(i ? "b" : "a")}
                      >
                        {optionImage(questions[index], i)}
                        {option[k]}
                      </button>
                    );
                  })}
                </div>
              </div>
              {index > 0 && button("prev", () => setIndex(index - 1))}{" "}
              {button("skip", () => answer("skip"))}
            </>
          )}
          {panel === "result" && result && (
            <AssessmentResult
              report={result}
              k={k}
              busy={busy}
              applied={applied}
              canExtend={
                !adaptive && followUpQuestions(mode, answers).length > 0
              }
              onExtend={() => {
                setAdaptive(true);
                setApplied(false);
                setIndex(0);
                setPanel("test");
              }}
              onApply={() =>
                mutation(
                  "applyAssessment",
                  { assessment: result.assessment },
                  () => setApplied(true),
                )
              }
            />
          )}
          {panel === "check" && (
            <>
              <small>{daily.length + 1} / 3</small>
              <h2>{t(checkInSteps[daily.length].id)}</h2>
              {checkInSteps[daily.length].options.map((v, i) => (
                <button
                  className="option"
                  aria-label={t(v as Key)}
                  key={v}
                  onClick={() => {
                    if (daily.length === 2)
                      mutation(
                        "daily",
                        { mood: daily[0], energy: daily[1], social: i },
                        () => setPanel(""),
                      );
                    else setDaily([...daily, i]);
                  }}
                >
                  {checkInImage(checkInSteps[daily.length].id, v)}
                  {t(v as Key)}
                </button>
              ))}
            </>
          )}
          {panel === "poll" && (
            <>
              <h2>{poll.q[k]}</h2>
              {external ? (
                <label className="inline">
                  <input
                    type="checkbox"
                    checked={shareConsent}
                    onChange={(e) => allowShare(e.target.checked)}
                  />
                  {t("compare")}
                </label>
              ) : null}
              <div className="choices">
                {poll.options.map((v, i) => (
                  <button
                    key={i}
                    aria-label={v[k]}
                    disabled={busy || (!external && !!vote)}
                    onClick={() =>
                      external
                        ? mutation(
                            "guestAnswer",
                            {
                              token,
                              choice: i ? "b" : "a",
                              consent: shareConsent,
                            },
                            () => {
                              setPanel("");
                              setErr("saved");
                            },
                          )
                        : requireUser(() =>
                            mutation("vote", {
                              poll: pid,
                              choice: i ? "b" : "a",
                            }),
                          )
                    }
                  >
                    {optionImage(poll, i)}
                    {v[k]}
                  </button>
                ))}
              </div>
              {!vote && !external && <ReferenceBar poll={poll} k={k} />}
              {vote && !external && (
                <>
                  <p>
                    {t("myAnswer")} ·{" "}
                    {poll.options[vote.mine === "a" ? 0 : 1][k]}
                  </p>
                  <Insight
                    poll={poll}
                    vote={vote as Distribution}
                    people={actualPeople}
                    k={k}
                  />
                  <small>
                    {t("time")} {new Date(vote.at).toLocaleTimeString(lang)}
                  </small>
                  <hr />
                  {button(
                    "share",
                    () =>
                      void work(async () => {
                        const v = await api("share", { poll: pid });
                        setToken(v.token);
                      }),
                  )}
                  {token && (
                    <input
                      readOnly
                      aria-label={t("share")}
                      onFocus={(e) => e.target.select()}
                      value={location.origin + withBase("/?q=") + token}
                    />
                  )}
                </>
              )}
            </>
          )}
          {panel === "links" && (
            <>
              <h2>{t("shareLinks")}</h2>
              {links.map((l, i) => (
                <div key={i}>
                  <p>{polls.find((p) => p.id === l.question)?.q[k]}</p>
                  <input readOnly value={location.origin + withBase("/?q=") + l.token} />
                  {l.choice && (
                    <p>
                      {t("actual")} ·{" "}
                      {
                        polls.find((p) => p.id === l.question)?.options[
                          l.choice === "a" ? 0 : 1
                        ][k]
                      }
                    </p>
                  )}
                  {button(
                    "revoke",
                    () =>
                      void work(async () => {
                        await api("revoke", { token: l.token });
                        setLinks(await api("links"));
                      }),
                  )}
                </div>
              ))}
            </>
          )}
          {panel === "person" && (
            <form
              onSubmit={(e) =>
                mutation("person", { ...form(e), id: person.id }, () =>
                  setPanel(""),
                )
              }
            >
              <h2>{t("person")}</h2>
              <label>
                {t("alias")}
                <input
                  name="alias"
                  defaultValue={person.alias}
                  required
                  maxLength={40}
                />
              </label>
              <label>
                {t("relation")}
                {select(
                  "relation",
                  ["friend", "family", "partner", "colleague"],
                  person.relation,
                  true,
                )}
              </label>
              <label>
                {t("personality")}
                {select("type", ["", ...types], person.type)}
              </label>
              <label>
                {t("avatar")}
                {select("avatar", ["✳", "☀", "☁", "✿"], person.avatar)}
              </label>
              <button disabled={busy} className="primary">
                {t("save")}
              </button>
            </form>
          )}
          {(panel === "entry" || panel === "post") && (
            <form
              onSubmit={(e) =>
                mutation(
                  panel === "entry" ? "journal" : "post",
                  {
                    ...form(e),
                    id: panel === "entry" ? journal.id : undefined,
                  },
                  () => setPanel(""),
                )
              }
            >
              <h2>{t(panel === "entry" ? "entry" : "story")}</h2>
              <label>
                {t(panel === "entry" ? "private" : "story")}
                <textarea
                  name="body"
                  defaultValue={panel === "entry" ? journal.body : ""}
                  required
                  maxLength={800}
                />
              </label>
              {panel === "entry" ? (
                select("emotion", ["☀", "☁", "☂"], journal.emotion)
              ) : (
                <>
                  <label>
                    {t("topic")}
                    {select("topic", topics, undefined, true)}
                  </label>
                  <label>
                    {t("badge")}
                    <select name="badge">
                      <option value="">{t("unknown")}</option>
                      {u?.public_type && u?.type && (
                        <option value="type">{u.type}</option>
                      )}
                      {home.daily && (
                        <option value="daily">{t("stateBadge")}</option>
                      )}
                    </select>
                  </label>
                </>
              )}
              <button disabled={busy} className="primary">
                {t("save")}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
  function selectFeed() {
    return (
      <div className="feedTabs" role="group" aria-label={t("feed")}>
        {(
          [
            "forYou",
            "generation",
            "similar",
            "different",
            "myPeople",
            "latest",
          ] as const
        ).map((v) => (
          <button key={v} aria-pressed={fm === v} onClick={() => setFm(v)}>
            {t(v)}
          </button>
        ))}
      </div>
    );
  }
}
