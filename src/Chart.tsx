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
  Heart,
  Shrink,
} from "lucide-react";
import { type Tree, type Action, missingParents, full } from "./model";
import { Avatar } from "./Photo";
import {
  bounds,
  lifeYears,
  layout,
  hiddenNodes,
  foldedLayout,
  directLine,
  siblingsBeside,
  parentsOnly,
  liveFolds,
  reveal,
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
  const original = useMemo(() => layout(t), [t]);
  const biological = useMemo(() => {
    const ids = new Map(t.people.map((p) => [p.id, [] as string[]]));
    for (const l of t.links)
      if (l.type === "parent" && l.kind === "Biológica")
        ids.get(l.b)!.push(l.a);
    return ids;
  }, [t]);
  const [menu, openMenu] = useState<{
    id: string;
    left: number;
    top: number;
    actions: Action[];
  } | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".quick,.addMenu")) openMenu(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") openMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", escape);
    };
  }, [menu]);
  const line = useMemo(() => directLine(original.rel, t.me), [original, t]);
  // Los pliegues se conservan al editar el árbol.
  const [allFolds, fold] = useState<Fold[]>([]);
  const folds = useMemo(
    () => liveFolds(original.rel, allFolds),
    [original, allFolds],
  );
  const hidden = useMemo(
    () => hiddenNodes(original.rel, folds),
    [original, folds],
  );
  const graph = useMemo(
    () => (hidden.size ? foldedLayout(t, hidden, original.rel) : original),
    [t, hidden, original],
  );
  const shown = graph.nodes;
  // Cada hermano puede plegar a los que tiene a un lado. En el hueco entre dos
  // tarjetas coinciden las flechas de ambas, así que se apilan sin taparse.
  const sideArrows = useMemo(() => {
    type Arrow = {
      id: string;
      d: Direction;
      ids: string[];
      left: boolean;
      x: number;
      top: number;
    };
    const arrows = new Map<string, Arrow[]>();
    const gaps = new Map<string, Arrow[]>();
    const foldsOf = new Map<string, Fold[]>();
    for (const f of folds) foldsOf.set(f[0], [...(foldsOf.get(f[0]) ?? []), f]);
    const first = graph.nodes
      .filter((n) => n.members[0] === n.p.id)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    for (const [i, start] of first.entries()) {
      const end = graph.byId.get(start.members.at(-1)!)!;
      const next = first[i + 1];
      const touching =
        next && next.y === start.y && next.x - end.x - W < 2 * 42;
      for (const id of start.members) {
        const add = (d: Direction, ids: string[], left: boolean) => {
          const arrow: Arrow = {
            id,
            d,
            ids,
            left,
            x: left ? start.x - 22 : end.x + W + 22,
            top: start.height / 2,
          };
          arrows.set(id, [...(arrows.get(id) ?? []), arrow]);
          const gap = left
            ? start.p.id
            : touching
              ? next.p.id
              : start.p.id + ":right";
          gaps.set(gap, [...(gaps.get(gap) ?? []), arrow]);
        };
        const own = foldsOf.get(id) ?? [];
        for (const [, d, ids] of own)
          if (d === "Hermanos")
            add(
              d,
              ids!,
              original.byId.get(ids!.find((k) => original.byId.has(k))!)!.x <
                original.byId.get(id)!.x,
            );
        if (graph.rel.get(id)!.Ascendientes.size) {
          // El lado sale del árbol dibujado: puede variar al plegar ramas.
          for (const left of [true, false]) {
            const ids = siblingsBeside(graph, line, id, left);
            if (ids.length) add("Hermanos", ids, left);
          }
        }
        // Solo el botón de comprimir pliega parejas; la flecha las recupera.
        for (const [, d, ids] of own) if (d === "Parejas") add(d, ids!, false);
      }
    }
    for (const [key, list] of gaps) {
      const node = graph.byId.get(key.replace(/:right$/, ""))!;
      const step = Math.min(42, node.height / list.length);
      for (const [i, arrow] of list.entries())
        arrow.top += step * (i - (list.length - 1) / 2);
    }
    return arrows;
  }, [graph, folds, original, line]);
  const anchor = useRef<{ id: string; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!a || !ref.current || !behavior.current) return;
    const n = graph.byId.get(a.id);
    if (n)
      select(ref.current).call(
        behavior.current.translateBy,
        a.x - n.x,
        a.y - n.y,
      );
  }, [graph]);
  const fit = useRef(false);
  useLayoutEffect(() => {
    if (!fit.current) return;
    fit.current = false;
    frame();
  }, [folds]);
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
  }, [graph, trace]);
  const anim = useRef(0);
  function frame(id = "", initial = false) {
    const el = ref.current,
      control = behavior.current;
    if (!el || !control) return;
    const target = graph.byId.get(id);
    const b = bounds(target ? [target] : shown.length ? shown : graph.nodes);
    const panel =
      id && focus.panel && selected
        ? document
            .querySelector(".detailOverlay .panel")
            ?.getBoundingClientRect()
        : null;
    const rect = el.getBoundingClientRect();
    const availableWidth =
      panel && panel.left - rect.left >= 180
        ? panel.left - rect.left
        : rect.width;
    const availableHeight =
      panel && panel.top - rect.top >= 120
        ? Math.min(rect.height, panel.top - rect.top)
        : rect.height;
    const k = target
      ? Math.min(
          focus.panel && !initial && view.k >= 0.5
            ? view.k
            : el.clientWidth < 650
              ? 1
              : 1.05,
          (availableWidth - 36) / W,
          Math.max(0.45, (availableHeight - 28) / b.height),
        )
      : Math.max(
          0.65,
          Math.min(
            1.08,
            (el.clientWidth - 78) / b.width,
            (el.clientHeight - 70) / b.height,
          ),
        );

    let x = availableWidth / 2 - (b.left + b.width / 2) * k,
      y = availableHeight / 2 - (b.top + b.height / 2) * k;
    if (
      !target &&
      (b.width * k > el.clientWidth || b.height * k > el.clientHeight)
    ) {
      const n = graph.byId.get(highlighted) || current;
      if (b.width * k > el.clientWidth)
        x = el.clientWidth / 2 - (n.x + W / 2) * k;
      if (b.height * k > el.clientHeight)
        y = el.clientHeight / 2 - (n.y + n.height / 2) * k;
    }
    // Al abrir junto a un extremo, deja sitio para la generación contigua.
    if (initial && target && !panel) {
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
      .scaleExtent([0.45, 2.4])
      .clickDistance(5)
      .on("zoom", (e) => {
        if (e.sourceEvent) {
          cancelAnimationFrame(anim.current);
          openMenu(null);
        }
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
  const pending = useRef(false);
  useLayoutEffect(() => {
    if (!focus.id) return;
    if (hidden.has(focus.id)) {
      pending.current = true;
      fold(reveal(original.rel, folds, focus.id));
    } else if (graph.byId.has(focus.id)) frame(focus.id);
  }, [focus]);
  useLayoutEffect(() => {
    if (pending.current && graph.byId.has(focus.id)) {
      pending.current = false;
      frame(focus.id);
    }
  }, [graph]);
  useEffect(() => {
    const resize = () => {
      const el = ref.current;
      if (!el) return;
      if (
        el.clientWidth !== view.w ||
        (el.clientHeight !== view.h && focus.panel && selected)
      )
        frame(highlighted || current.p.id, true);
      else if (el.clientHeight !== view.h)
        setView((v) => ({ ...v, h: el.clientHeight }));
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  });
  const visible = shown.filter(
    (n) =>
      (n.x + W) * view.k + view.x > -280 &&
      n.x * view.k + view.x < view.w + 280 &&
      (n.y + n.height) * view.k + view.y > -200 &&
      n.y * view.k + view.y < view.h + 200,
  );

  function closedFold(id: string, d: Direction, targets: string[]) {
    return folds.find(
      ([owner, dir, ids]) =>
        dir === d &&
        (owner === id || d === "Descendientes") &&
        // Puede haber familiares añadidos después de plegar.
        ids?.some((k) => targets.includes(k)),
    );
  }
  function toggle(
    id: string,
    d: Direction,
    targets: string[],
    cls: string,
    Icon: typeof ChevronUp,
    style?: React.CSSProperties,
    name = full(graph.byId.get(id)!.p),
    key = d + cls,
    where = "",
  ) {
    if (!targets.length) return null;
    const closed = closedFold(id, d, targets);
    if (!closed && targets.every((k) => hidden.has(k))) return null;
    const title =
      (closed ? "Mostrar " : "Ocultar ") +
      d.toLowerCase() +
      where +
      " de " +
      name;
    return (
      <button
        key={key}
        style={style}
        title={title}
        aria-label={title}
        aria-expanded={!closed}
        className={"toggle " + cls + (closed ? " closed" : "")}
        onClick={() => {
          cancelAnimationFrame(anim.current);
          const n = graph.byId.get(id)!;
          anchor.current = { id, x: n.x, y: n.y };
          mark("");
          fold(
            closed
              ? folds.filter(
                  (f) =>
                    f !== closed &&
                    // Los hermanos cuelgan de los padres: ábrelos a la vez.
                    !(
                      d === "Hermanos" &&
                      f[0] === id &&
                      f[1] === "Ascendientes"
                    ),
                )
              : [...folds, [id, d, targets]],
          );
        }}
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
        <div className="stage" ref={stage}>
          <svg
            className="wires"
            width="1"
            height="1"
            fill="none"
            style={{ strokeWidth: Math.max(2, 0.9 / view.k) }}
          >
            {wireGroups.map(([key, list]) => (
              <g key={key}>
                <path className="under" d={list.map((w) => w.path).join("")} />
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
                        w.former ? "3 3" : w.adopted ? "7 5" : undefined
                      }
                    />
                  </g>
                ))}
              </g>
            ))}
          </svg>
          {Array.from(original.families, ([key, kids]) => {
            const ids = key.split(":");
            const parents = ids
              .map((id) => graph.byId.get(id)!)
              .filter(Boolean)
              .sort((a, b) => a.x - b.x);
            if (!parents.length) return null;
            const anchor = parents[0];
            const targets = kids.map((k) => k.p.id);
            const shownKey = parents
              .map((n) => n.p.id)
              .sort()
              .join(":");
            const [left, top] = graph.junctions.get(shownKey) ?? [
              parents.reduce((sum, n) => sum + n.x + W / 2, 0) / parents.length,
              anchor.y + anchor.height + 18,
            ];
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
            const status = lifeYears(p);
            const label = labels.get(p.id);
            const r = original.rel.get(p.id)!;
            const missing = missingParents(
              biological.get(p.id)!.map((id) => original.byId.get(id)!.p),
            );
            const surname = [p.first, p.second].filter(Boolean).join(" ");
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
                  aria-label={name}
                  aria-current={active ? "true" : undefined}
                  onClick={(e) => {
                    openMenu(null);
                    if (
                      (e.nativeEvent as PointerEvent).pointerType === "touch" &&
                      !active
                    )
                      center(p.id);
                    else show(p.id);
                  }}
                >
                  <Avatar p={p} />
                  <strong>
                    {p.name}
                    {surname && (
                      <>
                        {" "}
                        <span>{surname}</span>
                      </>
                    )}
                  </strong>
                  {label && <span className="kin">{label}</span>}
                  {status && <small>{status}</small>}
                </button>
                <button
                  className="quick"
                  aria-label={"Añadir familiar a " + name}
                  aria-expanded={menu?.id === p.id}
                  onClick={(e) => {
                    if (menu?.id === p.id) {
                      openMenu(null);
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    const box = ref.current!.getBoundingClientRect();
                    openMenu({
                      id: p.id,
                      left: Math.max(
                        6,
                        Math.min(box.width - 206, rect.right - box.left),
                      ),
                      top: Math.max(
                        6,
                        Math.min(box.height - 242, rect.bottom - box.top),
                      ),
                      actions: [...missing, "Hermano", "Pareja", "Hijo"],
                    });
                  }}
                >
                  <Plus />
                </button>
                {toggle(
                  p.id,
                  "Ascendientes",
                  [...r.Ascendientes],
                  "up",
                  ChevronUp,
                )}
                {sideArrows
                  .get(p.id)
                  ?.map((arrow, _, all) =>
                    toggle(
                      p.id,
                      arrow.d,
                      arrow.ids,
                      arrow.left ? "left" : "right",
                      arrow.d === "Parejas"
                        ? Heart
                        : arrow.left
                          ? ChevronLeft
                          : ChevronRight,
                      { left: arrow.x - x, top: arrow.top },
                      name,
                      arrow.d + arrow.left + arrow.ids.join(":"),
                      all.filter((a) => a.d === "Hermanos").length > 1 &&
                        arrow.d === "Hermanos"
                        ? " a la " + (arrow.left ? "izquierda" : "derecha")
                        : "",
                    ),
                  )}
              </div>
            );
          })}
        </div>
      </div>
      {menu && (
        <div
          className="dropdown addMenu"
          style={{ left: menu.left, top: menu.top }}
        >
          {menu.actions.map((action) => (
            <button
              key={action}
              onClick={() => {
                openMenu(null);
                add(menu.id, action);
              }}
            >
              Añadir {action.toLowerCase()}
            </button>
          ))}
        </div>
      )}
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
        <button
          className="icon"
          title="Ver solo a mí y a mis padres"
          aria-label="Ver solo a mí y a mis padres"
          disabled={!t.me}
          onClick={() => {
            mark("");
            openMenu(null);
            fit.current = true;
            fold(parentsOnly(original, t.me));
          }}
        >
          <Shrink />
        </button>
        {!!folds.length && (
          <button
            title="Expandir todo"
            className="icon"
            aria-label="Expandir todo"
            onClick={() => {
              // Mantén a la vista la tarjeta actual al recuperar el árbol.
              const n = graph.byId.get(highlighted) ?? current;
              anchor.current = { id: n.p.id, x: n.x, y: n.y };
              fold([]);
            }}
          >
            <Expand />
          </button>
        )}
      </div>
    </div>
  );
}
