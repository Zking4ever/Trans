import { Fragment } from "react";
import { useText } from "@/lib/i18n";
import type { Segment } from "@/lib/useLiveSession";

interface Turn {
  speaker: string;
  language: string;
  segments: Segment[];
  interim?: string;
}

/** Joins what one person says in a row, so that it reads as one paragraph. */
function turnsOf(segments: Segment[], interim?: Omit<Turn, "segments">): Turn[] {
  const turns: Turn[] = [];
  const turnFor = (speaker: string, language: string) => {
    const last = turns.at(-1);
    if (last?.speaker === speaker && last.language === language) return last;
    const turn: Turn = { speaker, language, segments: [] };
    turns.push(turn);
    return turn;
  };
  for (const segment of segments) {
    turnFor(segment.speaker, segment.language).segments.push(segment);
  }
  if (interim?.interim) turnFor(interim.speaker, interim.language).interim = interim.interim;
  return turns;
}

/** One paragraph in `language`. Captions without a translation yet show as "…". */
function Translated({
  segments,
  language,
  live,
}: {
  segments: Segment[];
  language: string;
  live: boolean;
}) {
  const { t } = useText();
  const textOf = (segment: Segment) =>
    segment.language === language ? segment.text : segment.translation;
  const isPending = (segment?: Segment) =>
    segment !== undefined && !textOf(segment) && !segment.translationFailed;

  return (
    <p dir="auto" lang={language}>
      {segments.map((segment, index) => {
        if (!isPending(segment)) {
          return (
            <Fragment key={segment.id}>
              {textOf(segment) ?? (
                <em className="text-on-surface-variant">[{t("session.translationFailed")}]</em>
              )}{" "}
            </Fragment>
          );
        }
        if (isPending(segments[index + 1])) return null;
        return (
          <span key={segment.id} className="text-on-surface-variant">
            {live && index === segments.length - 1 ? t("listener.translating") : "…"}{" "}
          </span>
        );
      })}
    </p>
  );
}

export function CaptionText({
  segments,
  hostName,
  interim,
  show,
  language,
  live,
}: {
  segments: Segment[];
  hostName: string;
  /** Words still being said. */
  interim?: { speaker: string; language: string; interim: string };
  /** "both" adds a translation under anything not said in `language`. */
  show: "original" | "translation" | "both";
  language: string;
  /** Translations can still arrive. */
  live: boolean;
}) {
  const turns = turnsOf(segments, interim);
  return (
    <div className="flex flex-col gap-4">
      {turns.map((turn, index) => (
        <div key={index} className="flex flex-col gap-1">
          {(turns.length > 1 || turn.speaker !== hostName) && (
            <span className="font-body text-label-sm text-primary">{turn.speaker}</span>
          )}
          {show !== "translation" && (
            <p
              dir="auto"
              lang={turn.language}
              className={
                show === "both" && turn.language !== language ? "text-on-surface-variant" : ""
              }
            >
              {turn.segments.map((segment) => `${segment.text} `)}
              {turn.interim && <span className="text-on-surface-variant">{turn.interim}</span>}
            </p>
          )}
          {turn.segments.length > 0 &&
            (show === "translation" || (show === "both" && turn.language !== language)) && (
              <Translated segments={turn.segments} language={language} live={live} />
            )}
        </div>
      ))}
    </div>
  );
}
