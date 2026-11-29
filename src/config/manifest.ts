import type { MetadataRoute } from "next";
import type { Lang } from "./app";
import { brand } from "./brand";
export function appManifest(lang: Lang): MetadataRoute.Manifest {
  return {
    id: "/",
    name: brand.pwa[lang],
    short_name: brand.wordmark,
    description: brand.description[lang],
    lang,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: brand.colors.paper,
    theme_color: brand.colors.purple,
    icons: brand.icons,
  };
}
