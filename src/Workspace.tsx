import {
  Ellipsis,
  Download,
  Upload,
  Settings,
  UserRound,
  LogOut,
} from "lucide-react";
import { logout } from "./session";
import { useEffect, useMemo, useRef, useState } from "react";
import { X, Search, Plus, Trash2, Pencil, Undo2, Star } from "lucide-react";
import { pb, errorText } from "./api";
import {
  active,
  age,
  displayDate,
  empty,
  family,
  missingParents,
  full,
  normalize,
  warnings,
  pairs,
  filiations,
  type Action,
  type Tree,
} from "./model";
import { Editor } from "./Editor";
import { Avatar } from "./Photo";
import "./work.css";
import { Import } from "./Import";
import { exportData, formats } from "./exports";

import { kinship } from "./kinship";
import { Chart } from "./Chart";
type Panel = Action | "Ajustes" | "Ficha" | "Papelera" | "Importar";
export function Workspace({ account }: { account: () => void }) {
  const key = "raices-" + pb.authStore.record?.id;
  const [longDates, setLong] = useState(
    localStorage.getItem(key + "-dates") === "long",
  );
  const [dots, setDots] = useState(
    localStorage.getItem(key + "-dots") === "true",
  );
  const [tree, set] = useState<Tree>(empty),
    [rev, R] = useState(-1),
    [canUndo, U] = useState(false);
  const [panel, P] = useState<Panel>(),
    [selected, select] = useState(""),
    [query, Q] = useState(""),
    [notice, N] = useState("");
  const [options, expand] = useState("");
  const [menu, M] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadError, setLoadError] = useState("");
  const overlay = useRef<HTMLDivElement>(null);
  const [focus, F] = useState<{ id: string; panel?: boolean }>({ id: "" });
  const t = useMemo(() => active(tree), [tree]);
  const labels = useMemo(() => kinship(t), [t]);
  const problems = useMemo(() => warnings(t), [t]);
  const base = t.people.find((p) => p.id === selected);
  const { near, byId, biological } = family(t, selected);
  function center(id: string) {
    select(id);
    F({ id });
    P(undefined);
    Q("");
  }
  function show(id: string) {
    expand("");
    select(id);
    F({ id, panel: true });
    P("Ficha");
  }
  async function load() {
    const rec = (await pb.collection("trees").getFullList())[0];
    const data: Tree = rec ? JSON.parse(rec.state) : empty();
    set(data);
    R(rec?.revision || 0);
    U(!!rec?.canUndo);
  }
  function retry() {
    setLoadError("");
    load().catch((e) => setLoadError(errorText(e)));
  }
  useEffect(retry, []);
  useEffect(() => {
    if (!saved) return;
    const timeout = setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(timeout);
  }, [saved]);
  useEffect(() => {
    const viewport = window.visualViewport;
    const el = overlay.current;
    if (!panel || !viewport || !el) return;
    function fit() {
      el!.style.top = viewport!.offsetTop + "px";
      el!.style.height = viewport!.height + "px";
    }
    function resize() {
      fit();
      if (el!.contains(document.activeElement))
        document.activeElement?.scrollIntoView({ block: "nearest" });
    }
    fit();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", fit);
    };
  }, [panel]);
  function dismiss() {
    if (!overlay.current?.querySelector('[aria-busy="true"]')) {
      P(undefined);
      select("");
    }
  }
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismiss();
        Q("");
        M(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  async function save(next?: Tree, id?: string) {
    if (saving) return;
    setSaving(true);
    setSaved(false);
    N("");
    try {
      const result = await pb.send<{ revision: number }>("/api/raices/tree", {
        method: "PUT",
        body: { revision: rev, tree: next, undo: !next },
      });
      if (next) {
        set(next);
        R(result.revision);
        U(true);
      } else await load();
      setSaved(true);
      P(undefined);
      select("");
      if (id) center(id);
      else if (
        !next ||
        !next.people.some((p) => !p.deleted && p.id === focus.id)
      )
        F({ id: next?.me || "" });
    } finally {
      setSaving(false);
    }
  }
  function commit(next?: Tree) {
    save(next).catch((e) => N(errorText(e)));
  }
  async function apply(data: Tree, id: string) {
    const deleted = tree.people.filter((x) => x.deleted),
      ids = new Set(deleted.map((x) => x.id));
    const next = {
      ...data,
      people: [...data.people, ...deleted],
      links: [
        ...data.links,
        ...tree.links.filter((l) => ids.has(l.a) || ids.has(l.b)),
      ],
    };
    await save(next, id);
    const issues = warnings(data).filter((x) => !problems.includes(x));
    if (issues.length) N(issues.join(" "));
  }
  function add() {
    select("");
    P("Persona");
  }
  const hasPeople = t.people.length > 0;
  const matches = query
    ? t.people
        .filter((p) => normalize(full(p)).includes(normalize(query)))
        .slice(0, 20)
    : [];
  return (
    <main
      className={"workspace" + (dots ? " dotted" : "")}
      onClick={() => {
        M(false);
        Q("");
      }}
    >
      <div
        className="userMenu dropdown"
        id="user-menu"
        popover="auto"
        onClick={(e) => e.currentTarget.hidePopover()}
      >
        <button onClick={account}>
          <UserRound />
          Mi cuenta
        </button>
        <button onClick={() => P("Ajustes")}>
          <Settings />
          Ajustes
        </button>
        {hasPeople && (
          <button
            className="mobileOnly"
            disabled={!canUndo}
            onClick={() => commit()}
          >
            <Undo2 />
            Deshacer
          </button>
        )}
        {(hasPeople || tree.people.some((p) => p.deleted)) && (
          <button
            className={hasPeople ? "mobileOnly" : ""}
            onClick={() => P("Papelera")}
          >
            <Trash2 />
            Papelera
          </button>
        )}
        <button onClick={logout}>
          <LogOut />
          Cerrar sesión
        </button>
      </div>
      <div
        className={"tools" + (hasPeople ? "" : " emptyTools")}
        inert={!!panel || saving}
      >
        {hasPeople && (
          <div
            className="search"
            onClick={(e) => {
              e.stopPropagation();
              M(false);
            }}
          >
            <div className="field">
              <Search />
              <input
                aria-label="Buscar persona"
                placeholder="Buscar persona"
                value={query}
                onChange={(e) => {
                  M(false);
                  Q(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && matches.length)
                    center(matches[0].id);
                }}
              />
              {query && (
                <button
                  className="icon"
                  aria-label="Borrar búsqueda"
                  onClick={() => Q("")}
                >
                  <X />
                </button>
              )}
            </div>
            {query && (
              <div className="results">
                {matches.length ? (
                  matches.map((p) => (
                    <button key={p.id} onClick={() => center(p.id)}>
                      <span>{full(p)}</span>{" "}
                      <small>{displayDate(p.birth, longDates)}</small>
                    </button>
                  ))
                ) : (
                  <p>Sin resultados</p>
                )}
              </div>
            )}
          </div>
        )}
        <div className="spacer" />
        {hasPeople && (
          <div className="fileMenu" onClick={(e) => e.stopPropagation()}>
            <button
              className="fileTrigger"
              aria-label="Importar"
              title="Importar GEDCOM"
              onClick={() => {
                M(false);
                Q("");
                P("Importar");
              }}
            >
              <Upload />
              <span>Importar</span>
            </button>
            <button
              disabled={rev < 0 || exporting || !hasPeople}
              aria-expanded={menu}
              title="Exportar"
              aria-label="Exportar"
              className="fileTrigger"
              onClick={() => {
                Q("");
                M(!menu);
              }}
            >
              <Download />
              <span>Exportar</span>
            </button>
            {menu && (
              <div className="dropdown">
                {formats.map((f) => (
                  <button
                    key={f}
                    disabled={!hasPeople}
                    onClick={async () => {
                      M(false);
                      setExporting(true);
                      N("");
                      try {
                        await exportData(f, tree);
                      } catch (e) {
                        N(errorText(e));
                      } finally {
                        setExporting(false);
                      }
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {hasPeople && (
          <>
            <button
              className="toolAction"
              disabled={!canUndo}
              aria-label="Deshacer"
              title="Deshacer última acción"
              onClick={() => commit()}
            >
              <Undo2 />
              <span>Deshacer</span>
            </button>
            <button
              className="toolAction"
              aria-label="Papelera"
              title="Ver y recuperar personas eliminadas"
              onClick={() => P("Papelera")}
            >
              <Trash2 />
              <span>Papelera</span>
            </button>
            <button
              className="addPerson"
              aria-label="Añadir persona"
              disabled={rev < 0}
              onClick={add}
            >
              <Plus />
              <span className="wide">Añadir persona</span>
            </button>
          </>
        )}
      </div>
      {loadError ? (
        <section className="empty stack">
          <p role="alert">{loadError}</p>
          <button onClick={retry}>Volver a intentar</button>
        </section>
      ) : rev < 0 ? (
        <div className="center">Cargando árbol…</div>
      ) : !t.people.length ? (
        <section className="empty stack">
          <h2>Tu árbol está vacío</h2>
          <button className="primary" onClick={add}>
            Crear mi ficha
          </button>
          <button className="link" onClick={() => P("Importar")}>
            Importar GEDCOM
          </button>
        </section>
      ) : (
        <Chart
          center={center}
          clear={() => select("")}
          add={(id, action) => {
            select(id);
            P(action);
          }}
          t={t}
          focus={focus}
          selected={selected}
          show={show}
          labels={labels}
        />
      )}
      {panel && (
        <div
          ref={overlay}
          className={"overlay" + (panel === "Ficha" ? " detailOverlay" : "")}
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) dismiss();
          }}
        >
          <aside
            role="dialog"
            aria-labelledby="panel-title"
            aria-busy={saving}
            className="panel stack"
            key={panel + selected}
          >
            <div className="row">
              <h2 id="panel-title">
                {panel === "Ajustes"
                  ? "Ajustes"
                  : panel === "Persona" && !hasPeople
                    ? "Crear mi ficha"
                    : panel === "Importar"
                      ? "Importar GEDCOM"
                      : panel === "Ficha"
                        ? "Ficha"
                        : panel === "Editar"
                          ? "Editar persona"
                          : panel === "Papelera"
                            ? "Papelera"
                            : "Añadir " + panel.toLowerCase()}
              </h2>
              <div className="spacer" />
              <button
                className="icon"
                aria-label="Cerrar panel"
                disabled={saving}
                onClick={dismiss}
              >
                <X />
              </button>
            </div>
            {panel === "Ajustes" ? (
              <>
                <label>
                  Fondo del árbol
                  <select
                    value={dots ? "dots" : "plain"}
                    onChange={(e) => {
                      const on = e.target.value === "dots";
                      setDots(on);
                      localStorage.setItem(key + "-dots", String(on));
                    }}
                  >
                    <option value="plain">Sin puntos</option>
                    <option value="dots">Con puntos</option>
                  </select>
                </label>
                <label>
                  Formato de fecha
                  <select
                    value={longDates ? "long" : "short"}
                    onChange={(e) => {
                      setLong(e.target.value === "long");
                      localStorage.setItem(key + "-dates", e.target.value);
                    }}
                  >
                    <option value="short">10/11/2006</option>
                    <option value="long">10 de noviembre de 2006</option>
                  </select>
                </label>
                <small>Estos ajustes se guardan en este navegador.</small>
              </>
            ) : panel === "Importar" ? (
              <Import tree={tree} save={save} />
            ) : panel === "Papelera" ? (
              <>
                {!tree.people.some((p) => p.deleted) && (
                  <p>La papelera está vacía.</p>
                )}
                {tree.people
                  .filter((p) => p.deleted)
                  .map((p) => (
                    <button
                      key={p.id}
                      disabled={saving}
                      onClick={() =>
                        commit({
                          ...tree,
                          people: tree.people.map((x) =>
                            x === p ? { ...x, deleted: false } : x,
                          ),
                        })
                      }
                    >
                      Recuperar a {full(p)}
                    </button>
                  ))}
              </>
            ) : panel === "Ficha" ? (
              base && (
                <>
                  <div className="profile">
                    <Avatar p={base} />
                    <div>
                      <h2>{full(base)}</h2>
                      {labels.has(base.id) && (
                        <p style={{ color: "var(--accent)" }}>
                          {labels.get(base.id)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="facts">
                    <span>
                      {
                        { M: "Hombre", F: "Mujer", U: "Sexo sin especificar" }[
                          base.sex
                        ]
                      }
                    </span>
                    <span>
                      {base.status === "unknown"
                        ? "Estado desconocido"
                        : base.status === "alive"
                          ? base.sex === "F"
                            ? "Viva"
                            : "Vivo"
                          : base.sex === "F"
                            ? "Fallecida"
                            : "Fallecido"}
                    </span>
                    {age(base) && <strong>{age(base)}</strong>}
                  </div>
                  {(base.birth || base.birthPlace) && (
                    <div className="event">
                      <small>Nacimiento</small>
                      <span>{displayDate(base.birth, longDates)}</span>
                      <p>{base.birthPlace}</p>
                    </div>
                  )}
                  {base.status === "dead" &&
                    (base.death || base.deathPlace) && (
                      <div className="event">
                        <small>Defunción</small>
                        <span>{displayDate(base.death, longDates)}</span>
                        <p>{base.deathPlace}</p>
                      </div>
                    )}
                  {base.notes && <p>{base.notes}</p>}
                  <div className="stack">
                    <button className="primary" onClick={() => P("Editar")}>
                      <Pencil />
                      Editar
                    </button>
                  </div>
                  {t.me !== base.id && (
                    <button onClick={() => commit({ ...tree, me: base.id })}>
                      <Star />
                      Marcar como «Yo»
                    </button>
                  )}
                  <div className="two">
                    {(
                      [
                        ...missingParents(biological),
                        "Hermano",
                        "Pareja",
                        "Hijo",
                      ] as Action[]
                    ).map((action) => (
                      <button key={action} onClick={() => P(action)}>
                        Añadir {action.toLowerCase()}
                      </button>
                    ))}
                  </div>
                  {!!near.length && <h3>Relaciones directas</h3>}
                  {near.map((l) => {
                    const relative = byId.get(l.a === base.id ? l.b : l.a)!;
                    const key = [l.a, l.b, l.type].join(":");
                    return (
                      <div key={key} className="relative">
                        <button
                          className="link"
                          onClick={() => show(relative.id)}
                        >
                          <small>
                            {l.type === "pair"
                              ? "Pareja"
                              : l.a === base.id
                                ? { M: "Hijo", F: "Hija", U: "Hijo/a" }[
                                    relative.sex
                                  ]
                                : {
                                    M: "Padre",
                                    F: "Madre",
                                    U: "Padre o madre",
                                  }[relative.sex]}
                          </small>
                          <span>{full(relative)}</span>
                        </button>
                        <button
                          className="icon"
                          aria-label={
                            "Opciones de relación con " + full(relative)
                          }
                          aria-expanded={options === key}
                          onClick={() => expand(options === key ? "" : key)}
                        >
                          <Ellipsis />
                        </button>
                        {options === key && (
                          <div className="row">
                            <select
                              aria-label="Modificar relación"
                              style={{ flex: 1 }}
                              value={l.kind}
                              onChange={(e) =>
                                commit({
                                  ...tree,
                                  links: tree.links.map((x) =>
                                    x === l
                                      ? { ...x, kind: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            >
                              {(l.type === "pair" ? pairs : filiations).map(
                                (k) => (
                                  <option key={k}>{k}</option>
                                ),
                              )}
                            </select>
                            <button
                              className="danger"
                              onClick={() => {
                                if (
                                  confirm(
                                    "¿Quitar solo este vínculo? Las fichas se conservarán.",
                                  )
                                )
                                  commit({
                                    ...tree,
                                    links: tree.links.filter((x) => x !== l),
                                  });
                              }}
                            >
                              Desvincular
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Se enviará a " +
                            full(base) +
                            " y sus " +
                            near.length +
                            " vínculos a la papelera. Las demás personas se conservan. ¿Continuar?",
                        )
                      )
                        commit({
                          ...tree,
                          me: tree.me === base.id ? "" : tree.me,
                          people: tree.people.map((p) =>
                            p === base ? { ...p, deleted: true } : p,
                          ),
                        });
                    }}
                  >
                    <Trash2 />
                    Eliminar persona
                  </button>
                </>
              )
            ) : (
              <Editor t={t} action={panel} base={base} save={apply} />
            )}
          </aside>
        </div>
      )}
      {!notice && (exporting || (!panel && (saving || saved))) && (
        <div className="feedback" role="status">
          {exporting
            ? "Preparando descarga…"
            : saving
              ? "Guardando…"
              : "Cambios guardados"}
        </div>
      )}
      {notice && (
        <div role="status" className="notice row">
          <span style={{ flex: 1 }}>{notice}</span>
          <button
            aria-label="Cerrar aviso"
            className="icon"
            onClick={() => N("")}
          >
            <X />
          </button>
        </div>
      )}
    </main>
  );
}
