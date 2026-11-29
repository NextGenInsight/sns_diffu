import manifest from "../../IMAGE_MANIFEST.json";

type Artwork = {
  thumbnail?: string;
  src: string;
  status: string;
  alt: { ko: string; en: string };
};
type Scene = {
  src: string;
  status: string;
  options: Record<string, Artwork>;
};

const scenes: Record<string, Scene> = manifest.questions;

export function sceneCover(id: string) {
  const scene = scenes[id];
  return scene?.status === "ready" ? scene.src : undefined;
}

export function sceneOption(id: string, option: string) {
  const item = scenes[id]?.options[option];
  return item?.status === "ready" ? item : undefined;
}

export function choiceArt(q: { id: string; art: string[] }, index: number) {
  const fallback = "/art/" + q.art[index] + ".svg";
  const option = sceneOption(q.id, index === 0 ? "a" : "b");
  return { src: option?.src ?? fallback, alt: option?.alt, fallback };
}
