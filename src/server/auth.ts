import { createClient } from "@supabase/supabase-js";
import { basePath } from "../config/app";

export function authClient(initialVerifier?: string) {
  let verifier = initialVerifier ?? null;
  const storage = {
    getItem: (key: string) =>
      key.endsWith("-code-verifier") ? verifier : null,
    setItem: (key: string, value: string) => {
      if (key.endsWith("-code-verifier")) verifier = value;
    },
    removeItem: (key: string) => {
      if (key.endsWith("-code-verifier")) verifier = null;
    },
  };
  const client = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        flowType: "pkce",
        storage,
      },
    },
  );
  return { client, getVerifier: () => verifier };
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: basePath || "/",
  maxAge: 7 * 86400,
};
