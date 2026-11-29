import { copy, type Key } from "@/lib/copy";
import { useEffect, useState } from "react";
import { withBase } from "@/config/app";
import { brand } from "@/config/brand";
import { axisLabels } from "@/lib/daily";
import { characters } from "@/lib/characters";
import { score } from "@/lib/bank";

export type Report = ReturnType<typeof score> & {
  assessment?: string;
  previousType?: string;
  selfReported?: string;
};
export function AssessmentResult({
  report,
  k,
  canExtend,
  onExtend,
  onApply,
  busy,
  applied,
}: {
  report: Report;
  k: 0 | 1;
  canExtend: boolean;
  onExtend: () => void;
  onApply: () => void;
  busy: boolean;
  applied: boolean;
}) {
  const t = (key: Key) => copy[key][k];
  const character = characters[report.type],
    art = withBase(
      character ? "/art/characters/" + report.type + ".svg" : "/art/idea.svg",
    );
  const name = character ? character[k] : t("explorer");
  const description = character ? character[2 + k] : t("unresolved");
  const previous = report.selfReported || report.previousType;
  const changed = previous
    ? report.axes.filter((a, i) => a.letter !== "X" && a.letter !== previous[i])
    : [];
  const compare = previous
    ? t(report.selfReported ? "selfReported" : "currentProfile") +
      " " +
      previous +
      " · " +
      t("thisResult") +
      " " +
      report.type
    : "";
  const [file, setFile] = useState<File | null>(null),
    [message, setMessage] = useState("");
  useEffect(() => {
    let live = true;
    setFile(null);
    setMessage("");
    async function render() {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 1070;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const img = new Image();
      img.src = art;
      await img.decode();
      ctx.fillStyle = "#eee8fb";
      ctx.fillRect(0, 0, 800, 940);
      ctx.fillStyle = brand.colors.ink;
      ctx.font = "bold 40px sans-serif";
      ctx.fillText(brand.wordmark, 48, 78);
      ctx.drawImage(img, 474, 62, 255, 222);
      ctx.font = "bold 66px sans-serif";
      ctx.fillText(report.type, 48, 200);
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(name, 48, 257, 690);
      ctx.font = "25px sans-serif";
      ctx.fillText(
        t("provisional") +
          " · " +
          report.answered +
          "/" +
          report.asked +
          " " +
          t("answered"),
        48,
        318,
      );
      report.axes.forEach((a, i) => {
        const y = 379 + i * 89;
        ctx.fillStyle = brand.colors.ink;
        ctx.font = "23px sans-serif";
        ctx.fillText(
          axisLabels[i][0][k] +
            " " +
            (a.leftPercent ?? "—") +
            (a.answered ? "%" : ""),
          48,
          y,
        );
        ctx.textAlign = "right";
        ctx.fillText(
          axisLabels[i][1][k] +
            " " +
            (a.rightPercent ?? "—") +
            (a.answered ? "%" : ""),
          752,
          y,
        );
        ctx.textAlign = "left";
        ctx.fillStyle = a.answered ? brand.colors.mint : "#ddd7e3";
        ctx.fillRect(48, y + 16, 704, 16);
        ctx.fillStyle = brand.colors.purple;
        ctx.fillRect(48, y + 16, (704 * (a.leftPercent || 0)) / 100, 16);
      });
      ctx.fillStyle = brand.colors.ink;
      ctx.font = "26px sans-serif";
      let line = "",
        y = 770;
      for (const word of description.split(" ")) {
        const next = line ? line + " " + word : word;
        if (line && ctx.measureText(next).width > 700) {
          ctx.fillText(line, 48, y);
          y += 37;
          line = word;
        } else line = next;
      }
      ctx.fillText(line, 48, y);
      ctx.font = "24px sans-serif";
      ctx.fillText(compare, 48, 930);
      ctx.fillText(brand.slogan[k ? "en" : "ko"], 48, 1000);
      canvas.toBlob((blob) => {
        if (live && blob)
          setFile(
            new File([blob], report.type + "-result.png", {
              type: "image/png",
            }),
          );
      }, "image/png");
    }
    render().catch(() => {
      if (live) setMessage(t("cardFailed"));
    });
    return () => {
      live = false;
    };
  }, [report, k, art, name, compare, description]);
  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function share() {
    if (!file) return;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return;
      }
      download();
      setMessage(t("imageSaved"));
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setMessage(t("shareFallback"));
    }
  }
  return (
    <section className="report">
      <div className="resultHero">
        <div>
          <small>
            {t("provisional")} · {report.answered}/{report.asked}{" "}
            {t("answered")}
          </small>
          <h2>{report.type}</h2>
          <h3>{name}</h3>
        </div>
        <img src={art} alt="" />
      </div>
      <p>{description}</p>
      {report.axes.map((a, i) => (
        <div className="axisRow" key={a.letters}>
          <div>
            <span>
              {a.letters[0]} · {axisLabels[i][0][k]}{" "}
              <b>{a.leftPercent === null ? "—" : a.leftPercent + "%"}</b>
            </span>
            <span>
              <b>{a.rightPercent === null ? "—" : a.rightPercent + "%"}</b>{" "}
              {axisLabels[i][1][k]} · {a.letters[1]}
            </span>
          </div>
          <div className={"axisTrack" + (!a.answered ? " unknown" : "")}>
            <i style={{ width: (a.leftPercent || 0) + "%" }} />
          </div>
          <small>
            {a.answered}/{a.asked} {t("answered")}
            {a.letter === "X" ? " · " + t("openAxis") : ""}
          </small>
        </div>
      ))}
      {previous && (
        <div className="comparison">
          <b>{compare}</b>
          <p>
            {report.type === "XXXX"
              ? t("moreToCompare")
              : changed.length
                ? t("comparisonDiffers").replace(
                    "{axes}",
                    changed.map((a) => a.letters).join(" · "),
                  )
                : t("comparisonMatches")}
          </p>
          {report.previousType && report.previousType !== previous && (
            <small>
              {t("currentProfile")} · {report.previousType}
            </small>
          )}
        </div>
      )}
      <div className="resultActions">
        {canExtend && <button onClick={onExtend}>{t("adaptiveTest")}</button>}
        {report.assessment && character && (
          <button
            className="primary"
            disabled={busy || applied}
            onClick={onApply}
          >
            {applied ? t("appliedProfile") : t("applyProfile")}
          </button>
        )}
        <button disabled={!file} onClick={download}>
          {t("shareCard")}
        </button>
        <button disabled={!file} onClick={share}>
          {t("shareImage")}
        </button>
      </div>
      {message && <small role="status">{message}</small>}
    </section>
  );
}
