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
import { type Tree, type Action, missingParents, full } from "./model";
import { Avatar } from "./Photo";
import {
  bounds,
  lifeYears,
  layout,
  hiddenNodes,
  foldedLayout,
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
  // Un único origen para los controles laterales de cada grupo de hermanos.
  const siblingBranches = useMemo(() => {
    const order = new Set<string>(t.me ? [t.me] : []);
    for (const id of order)
      for (const parent of original.rel.get(id)!.Ascendientes)
        order.add(parent);
    for (const p of t.people) order.add(p.id);
    const claimed = new Set<string>(),
      branches = new Map<string, Set<string>>();
    for (const id of order)
      for (const parent of original.rel.get(id)!.Ascendientes) {
        if (claimed.has(parent)) continue;
        claimed.add(parent);
        const subset = branches.get(id) ?? new Set<string>();
        for (const kid of original.rel.get(parent)!.Descendientes)
          if (kid !== id) subset.add(kid);
        branches.set(id, subset);
      }
    return branches;
  }, [original, t]);
  const [folds, fold] = useState<Fold[]>([]);
  useLayoutEffect(() => fold([]), [t]);
  const hidden = useMemo(
    () => hiddenNodes(original.rel, folds),
    [original, folds],
  );
  const graph = useMemo(
    () => (hidden.size ? foldedLayout(t, hidden, original.rel) : original),
    [t, hidden, original],
  );
  const shown = graph.nodes;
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
      fold([]);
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
    if (
      !targets.length ||
      (d === "Hermanos" && !graph.rel.get(id)?.Ascendientes.size)
    )
      return null;
    const closed = folds.find(
      ([owner, dir, ids]) =>
        dir === d &&
        (owner === id || d === "Descendientes") &&
        ids?.join(":") === targets.join(":"),
    );
    if (!closed && targets.every((k) => hidden.has(k))) return null;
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
        onClick={() => {
          cancelAnimationFrame(anim.current);
          const n = graph.byId.get(id)!;
          anchor.current = { id, x: n.x, y: n.y };
          mark("");
          fold(
            closed
              ? folds.filter((f) => f !== closed)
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
          {visible.map(({ p, x, y, height, members }) => {
            const mine = p.id === t.me,
              active = p.id === highlighted;
            const name = full(p);
            const status = lifeYears(p);
            const label = labels.get(p.id);
            const r = original.rel.get(p.id)!;
            const missing = missingParents(
              biological.get(p.id)!.map((id) => original.byId.get(id)!.p),
            );
            const toLeft = (id: string) =>
              original.byId.get(id)!.x < original.byId.get(p.id)!.x;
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
                {[true, false].map((left) => {
                  const ids = [...(siblingBranches.get(p.id) ?? [])].filter(
                    (id) => toLeft(id) === left,
                  );
                  if (!ids.length) return null;
                  // Dos coprogenitores pueden tener hermanos en el mismo lado.
                  const owners = members.filter((member) =>
                    [...(siblingBranches.get(member) ?? [])].some(
                      (id) => toLeft(id) === left,
                    ),
                  );
                  const edge = left ? members[0] : members.at(-1)!;
                  const offset =
                    graph.byId.get(edge)!.x - x + (left ? -22 : W + 22);
                  const top =
                    height / 2 +
                    42 * (owners.indexOf(p.id) - (owners.length - 1) / 2);
                  return toggle(
                    p.id,
                    "Hermanos",
                    ids,
                    left ? "left" : "right",
                    left ? ChevronLeft : ChevronRight,
                    { left: offset, top },
                  );
                })}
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
