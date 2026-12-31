import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import {
  Maximize,
  Minus,
  Plus,
  Crosshair,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Expand,
} from "lucide-react";
import { type Tree, full, parseDate } from "./model";
import { Avatar } from "./Photo";
import { bounds, layout, hiddenNodes, W, H, type Direction } from "./layout";
import "./chart.css";
const directions = [
  ["Ascendientes", ChevronUp],
  ["Descendientes", ChevronDown],
  ["Hermanos", ChevronLeft],
  ["Parejas", ChevronRight],
] as const;
export function Chart({
  t,
  focus,
  show,
  labels,
  center,
}: {
  t: Tree;
  focus: { id: string };
  show: (id: string) => void;
  labels: Map<string, string>;
  center: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const graph = useMemo(() => layout(t), [t]);
  const [folds, fold] = useState<[string, Direction][]>([]);
  const hidden = useMemo(() => hiddenNodes(graph.rel, folds), [graph, folds]);
  const shown = useMemo(
    () => graph.nodes.filter((n) => !hidden.has(n.p.id)),
    [hidden, graph],
  );
  const current =
    graph.byId.get(focus.id) || graph.byId.get(t.me) || graph.nodes[0];
  const behavior = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1, w: 1000, h: 700 });
  const [hover, mark] = useState("");
  const anim = useRef(0);
  function frame(id = "", initial = false) {
    const el = ref.current,
      control = behavior.current;
    if (!el || !control) return;
    const target = graph.byId.get(id);
    const b = bounds(target ? [target] : shown.length ? shown : graph.nodes);
    const k = target
      ? Math.min(el.clientWidth < 650 ? 0.94 : 1.05, (el.clientWidth - 60) / W)
      : Math.max(
          0.001,
          Math.min(
            1.08,
            (el.clientWidth - 78) / b.width,
            (el.clientHeight - 146) / b.height,
          ),
        );
    const x = el.clientWidth / 2 - (b.left + b.width / 2) * k,
      y = el.clientHeight / 2 - 18 - (b.top + b.height / 2) * k;
    const before = view,
      now = performance.now();
    cancelAnimationFrame(anim.current);
    function tick(time: number) {
      const r =
        initial || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : Math.min(1, (time - now) / 260);
      const v = 1 - (1 - r) ** 3;
      select(el!).call(
        control!.transform,
        zoomIdentity
          .translate(
            before.x + (x - before.x) * v,
            before.y + (y - before.y) * v,
          )
          .scale(before.k + (k - before.k) * v),
      );
      if (r < 1) anim.current = requestAnimationFrame(tick);
    }
    tick(now);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    let raf = 0;
    const ctrl = zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.001, 2.4])
      .clickDistance(5)
      .on("zoom", (e) => {
        if (e.sourceEvent) cancelAnimationFrame(anim.current);
        const { x, y, k } = e.transform;
        stage.current!.style.transform =
          "translate(" + x + "px," + y + "px) scale(" + k + ")";
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() =>
          setView({ x, y, k, w: el.clientWidth, h: el.clientHeight }),
        );
      });
    behavior.current = ctrl;
    select(el).call(ctrl).on("dblclick.zoom", null);
    frame(
      t.people.length > 30 || (el.clientWidth < 650 && t.people.length > 3)
        ? current.p.id
        : "",
      true,
    );
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(anim.current);
      select(el).on(".zoom", null);
    };
  }, []);
  useEffect(() => {
    if (focus.id) {
      fold([]);
      frame(focus.id);
    }
  }, [focus]);
  useEffect(() => {
    const resize = () => frame(current.p.id, true);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  });
  const partial = useMemo(() => {
    if (!hidden.size) return [];
    return graph.wires.flatMap((w) => {
      const child = graph.byId.get(w.ids.at(-1)!)!;
      if (
        w.pair ||
        hidden.has(child.p.id) ||
        !w.ids.some((id) => hidden.has(id))
      )
        return [];
      return w.ids
        .slice(0, -1)
        .filter((id) => !hidden.has(id))
        .map((id) => {
          const a = graph.byId.get(id)!;
          const y = a.y + H + 65;
          return {
            key: id + ":" + child.p.id,
            d:
              "M" +
              (a.x + W / 2) +
              " " +
              (a.y + H) +
              "V" +
              y +
              "H" +
              (child.x + W / 2) +
              "V" +
              child.y,
            adopted: w.adopted,
          };
        });
    });
  }, [graph, hidden]);
  const visible = shown.filter(
    (n) =>
      view.k < 0.18 ||
      ((n.x + W) * view.k + view.x > -280 &&
        n.x * view.k + view.x < view.w + 280 &&
        (n.y + H) * view.k + view.y > -200 &&
        n.y * view.k + view.y < view.h + 200),
  );
  const visibleIds = new Set(visible.map((n) => n.p.id));
  function scale(amount: number) {
    select(ref.current!).call(behavior.current!.scaleBy, amount);
  }
  return (
    <div className="canvas">
      <div className="viewport" ref={ref} aria-label="Árbol familiar">
        <div className="stage" ref={stage}>
          <svg className="wires" width="1" height="1" fill="none">
            {partial.map((w) => (
              <path
                key={w.key}
                d={w.d}
                strokeDasharray={w.adopted ? "7 5" : undefined}
              />
            ))}
            {graph.wires.map((w, i) =>
              w.ids.some((id) => hidden.has(id)) ||
              !w.ids.some((id) => visibleIds.has(id)) ? null : (
                <g
                  key={i}
                  className={
                    (w.pair ? "couple " : "") +
                    (hover && w.ids.includes(hover) ? "lit" : "")
                  }
                >
                  <title>{w.label}</title>
                  <path
                    d={w.path}
                    strokeDasharray={w.adopted ? "7 5" : undefined}
                  />
                  {w.dot && <circle cx={w.dot[0]} cy={w.dot[1]} r="4" />}
                </g>
              ),
            )}
          </svg>
          {visible.map(({ p, x, y }) => {
            const mine = p.id === t.me,
              active = p.id === current.p.id;
            const status = [
              parseDate(p.birth)?.year,
              p.status === "dead" ? parseDate(p.death)?.year || "†" : null,
            ]
              .filter(Boolean)
              .join(" – ");
            const label = labels.get(p.id);
            return (
              <div
                key={p.id}
                className={
                  "node" + (active ? " chosen" : "") + (mine ? " mine" : "")
                }
                style={{ left: x, top: y, width: W, height: H }}
                onMouseEnter={() => mark(p.id)}
                onMouseLeave={() => mark("")}
              >
                <button
                  className="card"
                  title={full(p)}
                  onClick={() => show(p.id)}
                >
                  {view.k >= 0.18 && (
                    <>
                      <Avatar p={p} />
                      <div>
                        <strong>{full(p)}</strong>
                        {label && <span className="kin">{label}</span>}
                        {status && <small>{status}</small>}
                      </div>
                    </>
                  )}
                </button>
                {view.k >= 0.35 &&
                  directions.map(([d, Icon]) => {
                    if (!graph.rel.get(p.id)![d].size) return null;
                    const closed = folds.some(
                      ([id, k]) => id === p.id && d === k,
                    );
                    const title =
                      (closed ? "Mostrar " : "Ocultar ") +
                      d.toLowerCase() +
                      " de " +
                      full(p);
                    return (
                      <button
                        key={d}
                        title={title}
                        aria-label={title}
                        className={"toggle " + d + (closed ? " closed" : "")}
                        onClick={() =>
                          fold(
                            closed
                              ? folds.filter(
                                  ([id, k]) => id !== p.id || d !== k,
                                )
                              : [...folds, [p.id, d]],
                          )
                        }
                      >
                        {closed ? <Plus /> : <Icon />}
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </div>
      </div>
      <div className="zoomBar">
        <button
          className="icon"
          title="Alejar"
          aria-label="Alejar"
          onClick={() => scale(0.8)}
        >
          <Minus />
        </button>
        <small>{Math.round(view.k * 100)}%</small>
        <button
          className="icon"
          title="Acercar"
          aria-label="Acercar"
          onClick={() => scale(1.25)}
        >
          <Plus />
        </button>
        <button
          className="icon"
          title="Ajustar a pantalla"
          aria-label="Ajustar a pantalla"
          onClick={() => frame()}
        >
          <Maximize />
        </button>
        <button
          title="Volver a mí"
          aria-label="Volver a mí"
          disabled={!t.me}
          onClick={() => center(t.me)}
        >
          <Crosshair />
          <span className="wide">Volver a mí</span>
        </button>
        {!!folds.length && (
          <button
            title="Expandir todo"
            className="icon"
            aria-label="Expandir todo"
            onClick={() => fold([])}
          >
            <Expand />
          </button>
        )}
      </div>
    </div>
  );
}
