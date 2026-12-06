import { useRef, type JSX, type KeyboardEvent } from "react";
import type { Theme } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { atLevel, type LevelChoice } from "../../lib/filters";
import { usePreviewed } from "../../lib/usePreviewed";
import { MapKey } from "./MapKey";
import { ThemePreview } from "./ThemePreview";
import { WorldMap } from "./WorldMap";

/** The map of the territories with, beneath it, the fiches of the one pointed at and the key to the drawing. */
export function WorldView({ level, suffix }: { level: LevelChoice; suffix: string }): JSX.Element {
  const { previewed: theme, show, point, leave: stop } = usePreviewed<Theme>();
  const root = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);

  const enter = (event: KeyboardEvent) => {
    const first = preview.current?.querySelector("a");
    if (!first) return;
    event.preventDefault(); // the arrow would otherwise scroll the page too
    first.focus();
  };
  const leave = (left: Theme) => root.current?.querySelector<SVGAElement>(`a[data-theme="${left}"]`)?.focus();

  return (
    <div className="atlas" ref={root}>
      <WorldMap level={level} suffix={suffix} onFocus={show} onPoint={point} onLeave={stop} onEnter={enter} />
      <div className="atlas-foot">
        <ThemePreview ref={preview} theme={theme} fiches={atLevel(level).filter((f) => f.theme === theme)} onLeave={leave} />
        <MapKey route={tr("Parcours conseillé, d’un territoire au suivant", "Suggested route, from one territory to the next")} />
      </div>
    </div>
  );
}
