import type { MetadataRoute } from "next";
import { withBase, type Lang } from "./app";
import { brand } from "./brand";
export function appManifest(lang: Lang): MetadataRoute.Manifest {
  return {
    id: withBase("/"),
    name: brand.pwa[lang],
    short_name: brand.wordmark,
    description: brand.description[lang],
    lang,
    start_url: withBase("/"),
    scope: withBase("/"),
    display: "standalone",
    background_color: brand.colors.paper,
    theme_color: brand.colors.purple,
    icons: brand.icons,
  };
}
