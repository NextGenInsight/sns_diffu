import { z } from "zod";
import { features } from "../config/features";
import { dayKey, type Lang } from "../config/app";
import type { Row, Store } from "./db";
import { Fault } from "./fault";

const suggestion = z.object({
  suggestion: z.number().int().min(0).max(2),
  reflection: z.string().trim().min(1).max(600),
});
type Reply = z.infer<typeof suggestion> & {
  inputTokens: number;
  outputTokens: number;
};
interface Provider {
  respond(text: string, lang: Lang): Promise<Reply>;
}
const isMock = () => features.demo || process.env.NODE_ENV === "test";
const inputPrice = () => Number(process.env.AI_INPUT_USD_PER_MILLION);
const outputPrice = () => Number(process.env.AI_OUTPUT_USD_PER_MILLION);
const price = (input: number, output: number) =>
  (input * inputPrice() + output * outputPrice()) / 1e6;
export function providerAvailable() {
  if (isMock()) return true;
  return (
    process.env.AI_APPROVED === "true" &&
    !!process.env.AI_MODEL &&
    !!process.env.AI_ENDPOINT?.startsWith("https://") &&
    !!process.env.AI_KEY &&
    inputPrice() > 0 &&
    outputPrice() > 0 &&
    Number.isFinite(price(features.maxInputTokens, features.maxOutputTokens)) &&
    features.dailyBudgetUSD > 0
  );
}
const localProvider: Provider = {
  async respond(text, lang) {
    const level = /피곤|지쳤|tired|exhaust/i.test(text)
      ? 0
      : /기뻐|후련|happy|relieved/i.test(text)
        ? 2
        : 1;
    const copy = [
      [
        "피로가 묻어나는 표현이 있어요. 잠시 쉬고 싶은 기분인가요?",
        "You mentioned feeling tired. Would a little rest fit today?",
      ],
      [
        "이 순간을 돌아볼 때, 지금 마음에 가장 가까운 표현은 무엇인가요?",
        "Thinking about that moment, what feeling fits you now?",
      ],
      [
        "가벼워진 마음이 느껴져요. 오늘 기분으로 기록해 볼까요?",
        "Your words suggest relief or joy. Does that fit today?",
      ],
    ];
    return {
      suggestion: level,
      reflection: copy[level][lang === "ko" ? 0 : 1],
      inputTokens: 0,
      outputTokens: 0,
    };
  },
};
const externalProvider: Provider = {
  async respond(text, lang) {
    const prompt =
      "Reflect on only the supplied text in " +
      (lang === "ko" ? "Korean" : "English") +
      '. Ask one gentle clarifying question. No diagnosis. Return JSON {"reflection":"...","suggestion":0|1|2} for low, steady or bright mood.';
    // UTF-8 bytes conservatively bound input tokens for byte-based tokenizers. Allow for message framing.
    if (
      Buffer.byteLength(text) + Buffer.byteLength(prompt) + 100 >
      features.maxInputTokens
    )
      throw new Fault("invalid");
    const res = await fetch(process.env.AI_ENDPOINT!, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(features.providerTimeoutMs),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.AI_KEY,
      },
      body: JSON.stringify({
        model: features.model,
        messages: [
          { role: "system", content: prompt },
          { role: "user", content: text },
        ],
        response_format: { type: "json_object" },
        max_tokens: features.maxOutputTokens,
      }),
    });
    if (!res.ok) throw new Fault("unavailable", 503);
    const data = await res.json();
    const reply = suggestion.parse(JSON.parse(data.choices[0].message.content));
    const usage = z
      .object({
        prompt_tokens: z.number().int().nonnegative(),
        completion_tokens: z.number().int().nonnegative(),
      })
      .parse(data.usage);
    return {
      ...reply,
      inputTokens: usage.prompt_tokens,
      outputTokens: usage.completion_tokens,
    };
  },
};
export async function reflect(db: Store, data: Row, subject: string | null) {
  if (!subject) throw new Fault("login", 401);
  if (!providerAvailable()) throw new Fault("offline", 503);
  const key = z.uuid().parse(data.key),
    text = z.string().trim().min(1).max(features.aiInputChars).parse(data.text);
  const mock = isMock(),
    day = dayKey(),
    reserve = mock
      ? 0
      : price(features.maxInputTokens, features.maxOutputTokens);
  const ticket = await db.tx(async (q) => {
    const [u] = await q(
      "select p.id,p.lang from profiles p join private_profiles v using(id) where auth_subject=$1 for update of p",
      [subject],
    );
    if (!u) throw new Fault("login", 401);
    const [reply] = await q(
      "select id,suggestion,reflection from ai_requests where owner=$1 and id=$2",
      [u.id, key],
    );
    if (reply) return { reply };
    await q(
      "update ai_attempts set status='failed' where owner=$1 and status='pending' and created_at<now()-interval '2 minutes'",
      [u.id],
    );
    const [old] = await q(
      "select status from ai_attempts where owner=$1 and id=$2",
      [u.id, key],
    );
    if (old)
      throw new Fault(
        old.status === "failed" ? "failedReflection" : "pendingReflection",
        409,
      );
    const [usage] = await q(
      "select (select count(*) from ai_requests where owner=$1)+(select count(*) from ai_attempts where owner=$1 and status='pending') as total",
      [u.id],
    );
    if (+usage.total >= features.aiLimit) throw new Fault("limit", 429);
    await q(
      "insert into ai_budget_days(day) values($1) on conflict do nothing",
      [day],
    );
    const [budget] = await q(
      "update ai_budget_days set reserved_usd=reserved_usd+$2 where day=$1 and reserved_usd+$2<=$3 returning day",
      [day, reserve, features.dailyBudgetUSD],
    );
    if (!budget) throw new Fault("offline", 503);
    await q(
      "insert into ai_attempts(owner,id,day,status) values($1,$2,$3,'pending')",
      [u.id, key, day],
    );
    return { user: u };
  });
  if (ticket.reply) return ticket.reply;
  const user = ticket.user!;
  try {
    const reply = await (mock ? localProvider : externalProvider).respond(
      text,
      user.lang,
    );
    const validated = suggestion.parse(reply);
    const cost = mock ? 0 : price(reply.inputTokens, reply.outputTokens);
    await db.tx(async (q) => {
      await q(
        "insert into ai_requests(owner,id,observation,suggestion,lang,model,input_tokens,output_tokens,cost_usd,reflection) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [
          user.id,
          key,
          "daily-mood",
          validated.suggestion,
          user.lang,
          features.model,
          reply.inputTokens,
          reply.outputTokens,
          cost,
          validated.reflection,
        ],
      );
      await q("update ai_attempts set status='done' where owner=$1 and id=$2", [
        user.id,
        key,
      ]);
      await q(
        "update ai_budget_days set reserved_usd=reserved_usd-$2+$3 where day=$1",
        [day, reserve, cost],
      );
    });
    return { id: key, ...validated };
  } catch (e) {
    // A timed-out provider may still charge for the request. Retain its reservation.
    await db.q(
      "update ai_attempts set status='failed' where owner=$1 and id=$2",
      [user.id, key],
    );
    throw new Fault("failedReflection", 503);
  }
}
