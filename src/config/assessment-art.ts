// Keys are canonical question IDs. Either option may be replaced independently.
export const assessmentArt: Record<
  string,
  Partial<Record<"a" | "b", string>>
> = {
  s1: { a: "/art/scenes/call.svg", b: "/art/scenes/walk.svg" },
  s2: { a: "/art/scenes/menu.svg", b: "/art/scenes/window.svg" },
};
export function choiceArt(q: { id: string; art: string[] }, index: number) {
  const fallback = "/art/" + q.art[index] + ".svg";
  return {
    src: assessmentArt[q.id]?.[index === 0 ? "a" : "b"] || fallback,
    fallback,
  };
}
