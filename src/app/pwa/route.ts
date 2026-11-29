import { appManifest } from "@/config/manifest";
export function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "en" ? "en" : "ko";
  return Response.json(appManifest(lang), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
