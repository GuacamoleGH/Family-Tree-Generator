import { useEffect, useMemo, useState } from "react";
import {
  X,
  Search,
  Plus,
  TreePine,
  Trash2,
  Pencil,
  Undo2,
  Focus,
  Star,
} from "lucide-react";
import { pb, errorText } from "./api";
import {
  active,
  empty,
  family,
  full,
  normalize,
  warnings,
  pairs,
  filiations,
  type Action,
  type Tree,
  type Person,
} from "./model";
import { Editor } from "./Editor";
import { Avatar } from "./Photo";
import "./work.css";
import { Import } from "./Import";
import { exportData, formats } from "./exports";
import { FolderOpen, Upload, Download } from "lucide-react";
import { kinship } from "./kinship";
import { Chart } from "./Chart";
type Panel = Action | "Ficha" | "Papelera" | "Importar";
export function Workspace() {
  const [tree, set] = useState<Tree>(empty),
    [rev, R] = useState(-1),
    [canUndo, U] = useState(false);
  const [panel, P] = useState<Panel>(),
    [selected, select] = useState(""),
    [query, Q] = useState(""),
    [notice, N] = useState("");
  const [menu, M] = useState(false);
  const [focus, F] = useState({ id: "" });
  const t = useMemo(() => active(tree), [tree]);
  const labels = useMemo(() => kinship(t), [t]);
  const problems = useMemo(() => warnings(t), [t]);
  const base = t.people.find((p) => p.id === selected);
  const { near, byId } = family(t, selected);
  function center(id: string) {
    F({ id });
    P(undefined);
    Q("");
  }
  function show(id: string) {
    select(id);
    P("Ficha");
  }
  async function load() {
    const rec = (await pb.collection("trees").getFullList())[0];
    const data: Tree = rec ? JSON.parse(rec.state) : empty();
    set(data);
    R(rec?.revision || 0);
    U(!!rec?.canUndo);
  }
  useEffect(() => {
    load().catch((e) => N(errorText(e)));
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        P(undefined);
        Q("");
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  async function save(next?: Tree, id?: string) {
    const result = await pb.send<{ revision: number }>("/api/raices/tree", {
      method: "PUT",
      body: { revision: rev, tree: next, undo: !next },
    });
    if (next) {
      set(next);
      R(result.revision);
      U(true);
    } else await load();
    N("");
    P(undefined);
    if (id) center(id);
    else if (!next || !next.people.some((p) => !p.deleted && p.id === focus.id))
      F({ id: next?.me || "" });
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
  const matches = query
    ? t.people
        .filter((p) => normalize(full(p)).includes(normalize(query)))
        .slice(0, 20)
    : [];
  return (
    <main onClick={() => M(false)}>
      <div className="tools">
        <div className="search">
          <div className="field">
            <Search />
            <input
              placeholder="Buscar persona"
              value={query}
              onChange={(e) => Q(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches.length) center(matches[0].id);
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
                    {full(p)} {p.birth}
                  </button>
                ))
              ) : (
                <p>Sin resultados</p>
              )}
            </div>
          )}
        </div>
        <small className="wide">
          {t.people.length} {t.people.length === 1 ? "persona" : "personas"}
        </small>
        <div className="spacer" />
        <div
          style={{ position: "relative" }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            disabled={rev < 0}
            title="Importar y exportar"
            aria-label="Archivos"
            className="icon"
            onClick={() => M(!menu)}
          >
            <FolderOpen />
          </button>
          {menu && (
            <div
              className="dropdown"
              style={{ width: 222, left: "auto", right: "-60px" }}
            >
              <button
                onClick={() => {
                  P("Importar");
                  M(false);
                }}
              >
                <Upload />
                Importar GEDCOM
              </button>
              {formats.map((f) => (
                <button
                  key={f}
                  onClick={async () => {
                    M(false);
                    N("Preparando descarga…");
                    try {
                      await exportData(f, tree);
                      N("");
                    } catch (e) {
                      N(errorText(e));
                    }
                  }}
                >
                  <Download />
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          className="icon"
          disabled={!canUndo}
          aria-label="Deshacer"
          title="Deshacer última acción"
          onClick={() => commit()}
        >
          <Undo2 />
        </button>
        <button
          className="icon"
          aria-label="Papelera"
          title="Papelera"
          onClick={() => P("Papelera")}
        >
          <Trash2 />
        </button>
        <button
          className="primary"
          aria-label="Añadir persona"
          disabled={rev < 0}
          onClick={add}
        >
          <Plus />
          <span className="wide">Añadir persona</span>
        </button>
      </div>
      {rev < 0 ? (
        <div className="center">Cargando árbol…</div>
      ) : !t.people.length ? (
        <section className="empty stack">
          <TreePine size={60} strokeWidth={1.4} />
          <h2>Empieza tu árbol familiar</h2>
          <p>
            Añade tu ficha y conecta a tus familiares. Puedes empezar solo con
            un nombre.
          </p>
          <button className="primary" onClick={add}>
            <Plus />
            Crear mi ficha
          </button>
        </section>
      ) : (
        <Chart
          center={center}
          t={t}
          focus={focus}
          show={show}
          labels={labels}
        />
      )}
      {panel && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) P(undefined);
          }}
        >
          <aside role="dialog" className="panel stack" key={panel + selected}>
            <div className="row">
              <h2>
                {panel === "Importar"
                  ? "Importar GEDCOM"
                  : panel === "Ficha"
                    ? "Ficha personal"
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
                onClick={() => P(undefined)}
              >
                <X />
              </button>
            </div>
            {panel === "Importar" ? (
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
                  <div className="row">
                    <Avatar p={base} />
                    <h2>{full(base)}</h2>
                    <p style={{ color: "var(--accent)" }}>
                      {labels.get(base.id)}
                    </p>
                  </div>
                  <p>
                    {
                      { M: "Hombre", F: "Mujer", U: "Sexo sin especificar" }[
                        base.sex
                      ]
                    }{" "}
                    ·{" "}
                    {
                      {
                        alive: "Vivo",
                        dead: "Fallecido",
                        unknown: "Estado desconocido",
                      }[base.status]
                    }
                  </p>
                  {(base.birth || base.birthPlace) && (
                    <p>
                      Nacimiento ·{" "}
                      {[base.birth, base.birthPlace].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {base.status === "dead" && (
                    <p>
                      Defunción ·{" "}
                      {[base.death, base.deathPlace].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {base.notes && <p>{base.notes}</p>}
                  <div className="two">
                    <button onClick={() => P("Editar")}>
                      <Pencil />
                      Editar
                    </button>
                    <button onClick={() => center(base.id)}>
                      <Focus />
                      Centrar
                    </button>
                  </div>
                  {t.me !== base.id && (
                    <button onClick={() => commit({ ...tree, me: base.id })}>
                      <Star />
                      Marcar como «Yo»
                    </button>
                  )}
                  <h3>Añadir o vincular</h3>
                  <div className="two">
                    {(
                      [
                        "Padre",
                        "Madre",
                        "Hermano",
                        "Pareja",
                        "Hijo",
                      ] as Action[]
                    ).map((action) => (
                      <button key={action} onClick={() => P(action)}>
                        <Plus />
                        {action}
                      </button>
                    ))}
                  </div>
                  {!!near.length && <h3>Relaciones directas</h3>}
                  {near.map((l) => {
                    const relative = byId.get(l.a === base.id ? l.b : l.a)!;
                    return (
                      <div key={l.a + l.b + l.type} className="stack">
                        <button onClick={() => show(relative.id)}>
                          {l.type === "pair"
                            ? "Pareja"
                            : l.a === base.id
                              ? "Descendiente"
                              : "Progenitor"}{" "}
                          · {full(relative)}
                        </button>
                        <div className="row">
                          <select
                            aria-label="Modificar relación"
                            style={{ flex: 1 }}
                            value={l.kind}
                            onChange={(e) =>
                              commit({
                                ...tree,
                                links: tree.links.map((x) =>
                                  x === l ? { ...x, kind: e.target.value } : x,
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
