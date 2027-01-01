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
import {
  type Tree,
  type Action,
  missingParents,
  full,
  parseDate,
} from "./model";
import { Avatar } from "./Photo";
import {
  bounds,
  layout,
  hiddenNodes,
  W,
  dx,
  type Fold,
  type Direction,
} from "./layout";
import "./chart.css";
export function Chart({
  t,
  focus,
  selected,
  show,
  add,
  clear,
  labels,
  center,
}: {
  t: Tree;
  focus: { id: string; panel?: boolean };
  add: (id: string, action: Action) => void;
  clear: () => void;
  selected: string;
  show: (id: string) => void;
  labels: Map<string, string>;
  center: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const graph = useMemo(() => layout(t), [t]);
  const biological = useMemo(() => {
    const ids = new Map(t.people.map((p) => [p.id, [] as string[]]));
    for (const l of t.links)
      if (l.type === "parent" && l.kind === "Biológica")
        ids.get(l.b)!.push(l.a);
    return ids;
  }, [t]);
  const [folds, fold] = useState<Fold[]>([]);
  useLayoutEffect(() => fold([]), [t]);
  const hidden = useMemo(() => hiddenNodes(graph.rel, folds), [graph, folds]);
  const shown = useMemo(
    () => graph.nodes.filter((n) => !hidden.has(n.p.id)),
    [hidden, graph],
  );
  const box = useMemo(() => bounds(graph.nodes), [graph]);
  const current =
    graph.byId.get(focus.id) || graph.byId.get(t.me) || graph.nodes[0];
  const highlighted =
    graph.byId.has(selected) && !hidden.has(selected) ? selected : "";
  const behavior = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1, w: 1000, h: 700 });
  const [hover, mark] = useState("");
  const trace = hover || highlighted;
  // Las líneas de hermanos comparten un tramo. Dibuja la activa al final.
  const wireGroups = useMemo(() => {
    const groups = new Map<string, typeof graph.wires>();
    for (const wire of graph.wires) {
      if (wire.ids.some((id) => hidden.has(id))) continue;
      const key = wire.pair
        ? "pair-" + wire.ids.join(":")
        : wire.ids.slice(0, -1).join(":");
      const list = groups.get(key) ?? [];
      if (wire.ids.includes(trace)) list.push(wire);
      else list.unshift(wire);
      groups.set(key, list);
    }
    const active = (list: typeof graph.wires) =>
      Number(list.at(-1)!.ids.includes(trace));
    return [...groups].sort((a, b) => active(a[1]) - active(b[1]));
  }, [graph, trace, hidden]);
  const anim = useRef(0);
  function frame(id = "", initial = false) {
    const el = ref.current,
      control = behavior.current;
    if (!el || !control) return;
    const target = graph.byId.get(id);
    const b = bounds(target ? [target] : shown.length ? shown : graph.nodes);
    const inset =
      id && focus.panel && selected && el.clientWidth >= 768 ? 460 : 0;
    const k = target
      ? Math.min(
          focus.panel && !initial && view.k >= 0.5
            ? view.k
            : el.clientWidth < 650
              ? 1
              : 1.05,
          (el.clientWidth - inset - 52) / W,
        )
      : Math.max(
          0.001,
          Math.min(
            1.08,
            (el.clientWidth - 78) / b.width,
            (el.clientHeight - 70) / b.height,
          ),
        );

    let x = (el.clientWidth - inset) / 2 - (b.left + b.width / 2) * k,
      y = el.clientHeight / 2 - (b.top + b.height / 2) * k;
    // Al abrir junto a un extremo, deja sitio para la generación contigua.
    if (initial && target) {
      const roomX = Math.max(0, (el.clientWidth - W * k) / 2 - 42);
      const roomY = Math.max(0, (el.clientHeight - target.height * k) / 2 - 40);
      if (target.x === box.left && box.width > W)
        x -= Math.min(roomX, (dx * k) / 2);
      if (target.x + W === box.left + box.width && box.width > W)
        x += Math.min(roomX, (dx * k) / 2);
      const shiftY = Math.min(roomY, ((box.height - target.height) * k) / 2);
      if (target.y === box.top) y -= shiftY;
      if (target.y + target.height === box.top + box.height) y += shiftY;
    }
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
      t.people.length > 30 ||
        (el.clientWidth - 78) / box.width < 0.72 ||
        (el.clientHeight - 70) / box.height < 0.65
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
    if (focus.id && graph.byId.has(focus.id)) {
      if (hidden.has(focus.id)) fold([]);
      frame(focus.id);
    }
  }, [focus]);
  useEffect(() => {
    const resize = () => {
      const el = ref.current;
      if (!el) return;
      if (el.clientWidth !== view.w) frame(highlighted || current.p.id, true);
      else if (el.clientHeight !== view.h)
        setView((v) => ({ ...v, h: el.clientHeight }));
    };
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
          const y = a.y + a.height + 65;
          return {
            key: id + ":" + child.p.id,
            ids: [id, child.p.id],
            d:
              "M" +
              (a.x + W / 2) +
              " " +
              (a.y + a.height) +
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
        (n.y + n.height) * view.k + view.y > -200 &&
        n.y * view.k + view.y < view.h + 200),
  );

  function toggle(
    id: string,
    d: Direction,
    targets: string[],
    cls: string,
    Icon: typeof ChevronUp,
    style?: React.CSSProperties,
    name = full(graph.byId.get(id)!.p),
    key = d + cls,
  ) {
    if (!targets.length) return null;
    const closed = folds.find(
      ([owner, dir, ids]) =>
        dir === d &&
        (owner === id || d === "Descendientes") &&
        ids?.join(":") === targets.join(":"),
    );
    const title =
      (closed ? "Mostrar " : "Ocultar ") + d.toLowerCase() + " de " + name;
    return (
      <button
        key={key}
        style={style}
        title={title}
        aria-label={title}
        aria-expanded={!closed}
        className={"toggle " + cls + (closed ? " closed" : "")}
        onClick={() =>
          fold(
            closed
              ? folds.filter((f) => f !== closed)
              : [...folds, [id, d, targets]],
          )
        }
      >
        <Icon />
      </button>
    );
  }
  function scale(amount: number) {
    cancelAnimationFrame(anim.current);
    select(ref.current!).call(behavior.current!.scaleBy, amount);
  }
  return (
    <div className="canvas">
      <div
        className="viewport"
        ref={ref}
        aria-label="Árbol familiar"
        onClick={(e) => {
          if (!(e.target as Element).closest("button")) clear();
        }}
      >
        <div className={view.k < 0.18 ? "stage overview" : "stage"} ref={stage}>
          <svg
            className="wires"
            width="1"
            height="1"
            fill="none"
            style={{ strokeWidth: Math.max(2, 0.9 / view.k) }}
          >
            {partial.map((w) => (
              <path
                key={w.key}
                className={w.ids.includes(trace) ? "lit" : ""}
                d={w.d}
                strokeDasharray={w.adopted ? "7 5" : undefined}
              />
            ))}
            {wireGroups.map(([key, list]) => (
              <g key={key}>
                {view.k >= 0.18 && (
                  <path
                    className="under"
                    d={list.map((w) => w.path).join("")}
                  />
                )}
                {list.map((w) => (
                  <g
                    key={w.ids.join(":")}
                    className={
                      (w.pair ? "couple " : "") +
                      (w.ids.includes(trace) ? "lit" : "")
                    }
                  >
                    <title>{w.label}</title>
                    <path
                      d={w.path}
                      strokeDasharray={
                        w.adopted || w.former ? "7 5" : undefined
                      }
                    />
                  </g>
                ))}
              </g>
            ))}
          </svg>
          {view.k >= 0.18 &&
            Array.from(graph.families, ([key, kids]) => {
              const ids = key.split(":");
              const parents = ids
                .map((id) => graph.byId.get(id)!)
                .filter((n) => !hidden.has(n.p.id))
                .sort((a, b) => a.x - b.x);
              if (!parents.length) return null;
              const anchor = parents[0];
              const targets = kids.map((k) => k.p.id);
              const [left, top] =
                parents.length === ids.length
                  ? graph.junctions.get(key)!
                  : [anchor.x + W / 2, anchor.y + anchor.height + 32];
              if (
                left * view.k + view.x < -40 ||
                left * view.k + view.x > view.w + 40 ||
                top * view.k + view.y < -40 ||
                top * view.k + view.y > view.h + 40
              )
                return null;
              return toggle(
                anchor.p.id,
                "Descendientes",
                targets,
                "children",
                ChevronDown,
                { left, top },
                parents.map((n) => full(n.p)).join(" y "),
                key,
              );
            })}
          {visible.map(({ p, x, y, height }) => {
            const mine = p.id === t.me,
              active = p.id === highlighted;
            const name = full(p);
            const birth = parseDate(p.birth)?.year;
            const death = parseDate(p.death)?.year;
            const status = [
              birth,
              p.status === "dead"
                ? death && birth
                  ? death
                  : death
                    ? "† " + death
                    : "†"
                : null,
            ]
              .filter(Boolean)
              .join(" – ");
            const label = labels.get(p.id);
            const r = graph.rel.get(p.id)!;
            const missing = missingParents(
              biological.get(p.id)!.map((id) => graph.byId.get(id)!.p),
            );
            const toLeft = (id: string) => graph.byId.get(id)!.x < x;
            const freeLeft = r.Parejas.size
              ? ![...r.Parejas].some(toLeft)
              : p.sex !== "F";
            const quick = (a: Action, cls: string) => {
              const title = "Añadir " + a.toLowerCase() + " a " + name;
              return (
                <button
                  key={a}
                  className={"toggle quick " + cls}
                  aria-label={title}
                  title={title}
                  onClick={() => add(p.id, a)}
                >
                  <Plus />
                </button>
              );
            };
            return (
              <div
                key={p.id}
                className={
                  "node" + (active ? " chosen" : "") + (mine ? " mine" : "")
                }
                style={{ left: x, top: y, width: W, height }}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") mark(p.id);
                }}
                onPointerLeave={() => mark("")}
              >
                <button
                  className={"card " + p.sex}
                  title={name}
                  aria-label={name}
                  aria-current={active ? "true" : undefined}
                  onClick={(e) => {
                    if (
                      (e.nativeEvent as PointerEvent).pointerType === "touch" &&
                      !active
                    )
                      center(p.id);
                    else show(p.id);
                  }}
                >
                  {view.k >= 0.18 && (
                    <>
                      <Avatar p={p} />
                      <div>
                        <strong
                          className={name.length > 42 ? "long" : undefined}
                        >
                          {name}
                        </strong>
                        {label && (
                          <span className="kin" title={label}>
                            {/* La ficha conserva la ruta de parentesco completa. */}
                            {
                              label.split(
                                / \((?:progenitor|descendiente|expareja|pareja) de /,
                                1,
                              )[0]
                            }
                          </span>
                        )}
                        {status && <small>{status}</small>}
                      </div>
                    </>
                  )}
                </button>
                {view.k >= 0.18 && (
                  <>
                    {toggle(
                      p.id,
                      "Ascendientes",
                      [...r.Ascendientes],
                      "up",
                      ChevronUp,
                    )}
                    {missing.map((a) => quick(a, "up " + a))}
                    {[true, false].map((left) => {
                      const side = left ? "left" : "right",
                        Icon = left ? ChevronLeft : ChevronRight;
                      const partners = [...r.Parejas].filter(
                        (id) => toLeft(id) === left,
                      );
                      const siblings = [...r.Hermanos].filter(
                        (id) => toLeft(id) === left,
                      );
                      const plus = left === freeLeft;
                      const controls = [
                        partners.length &&
                          toggle(p.id, "Parejas", partners, side, Icon),
                        siblings.length &&
                          toggle(p.id, "Hermanos", siblings, side, Icon),
                        plus && quick("Hermano", side),
                      ].filter(Boolean);
                      return (
                        <div key={side} className={"side " + side}>
                          {controls}
                        </div>
                      );
                    })}
                  </>
                )}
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
        <small>{view.k < 0.01 ? "<1" : Math.round(view.k * 100)}%</small>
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
