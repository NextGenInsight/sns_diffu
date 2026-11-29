export const features = {
  aiLimit: 10,
  manualUpdates: true,
  social: true,
  ads: false,
  payments: false,
  minCohort: 30,
  statsSeconds: 60,
  adultOnly: true,
  demo:
    (process.env.NODE_ENV === "development" ||
      process.env.ALLOW_PUBLIC_DEMO === "true") &&
    !process.env.SUPABASE_URL &&
    !process.env.DATABASE_URL,
  aiInputChars: 800,
  contextMessages: 1,
  maxOutputTokens: 160,
  maxInputTokens: 1400,
  providerTimeoutMs: 12000,
  maxRetries: 0,
  dailyBudgetUSD: Number(process.env.AI_DAILY_BUDGET_USD ?? 0),
  model: process.env.AI_MODEL || "reflection-v1",
} as const;
