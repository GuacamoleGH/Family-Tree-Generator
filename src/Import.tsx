import { useRef, useState } from "react";
import { decodeGed, importGed } from "./gedcom";
import { type Tree, warnings, full } from "./model";
import { errorText } from "./api";
export function Import({
  tree,
  save,
}: {
  tree: Tree;
  save: (next: Tree, id: string) => Promise<void>;
}) {
  const [report, set] = useState<ReturnType<typeof importGed>>();
  const [error, E] = useState(""),
    [busy, B] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState("");
  const [reading, setReading] = useState(false);
  const [skip, S] = useState(false);
  const issues = report ? [...report.warnings, ...warnings(report.tree)] : [];
  return (
    <div className="stack" aria-busy={busy || reading}>
      <p>
        Selecciona un GEDCOM 5.5.1 o 7. Las fichas se añadirán al árbol actual.
        Podrás deshacer la importación hasta el siguiente cambio.
      </p>
      <div className="row">
        <button
          type="button"
          disabled={reading || busy}
          onClick={() => picker.current?.click()}
        >
          Elegir archivo GEDCOM
        </button>
        {filename && <p>{filename}</p>}
        <input
          hidden
          ref={picker}
          aria-label="Archivo GEDCOM"
          type="file"
          accept=".ged,.gedcom"
          disabled={reading || busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setFilename(file.name);
            e.target.value = "";
            setReading(true);
            set(undefined);
            E("");
            S(false);
            try {
              if (file.size > 25000000) throw Error("El archivo supera 25 MB.");
              const text = decodeGed(new Uint8Array(await file.arrayBuffer()));
              set(importGed(text, tree.people));
            } catch (err) {
              E(errorText(err));
            } finally {
              setReading(false);
            }
          }}
        />
      </div>
      {reading && <div role="status">Leyendo GEDCOM…</div>}
      {report && (
        <>
          <h3>GEDCOM {report.version}</h3>
          <p>
            {report.tree.people.length}{" "}
            {report.tree.people.length === 1 ? "persona" : "personas"} ·{" "}
            {report.tree.links.length}{" "}
            {report.tree.links.length === 1 ? "relación" : "relaciones"} ·{" "}
            {report.review.size}{" "}
            {report.review.size === 1 ? "apellido" : "apellidos"} para revisar
          </p>
          {!!report.duplicates.length && (
            <details open>
              <summary>
                Posibles duplicados ({report.duplicates.length})
              </summary>
              <p>
                {report.duplicates.join(", ")}. Se crearán fichas separadas.
              </p>
            </details>
          )}
          {!!issues.length && (
            <details open>
              <summary>Avisos ({issues.length})</summary>
              {issues.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </details>
          )}
          {!!report.review.size && (
            <details>
              <summary>Revisar apellidos</summary>
              {report.tree.people
                .filter((p) => report.review.has(p.id))
                .map((p) => (
                  <fieldset key={p.id}>
                    <legend>{p.name}</legend>
                    <div className="two">
                      {(["first", "second"] as const).map((k) => (
                        <label key={k}>
                          {k === "first"
                            ? "Primer apellido"
                            : "Segundo apellido"}
                          <input
                            value={p[k] || ""}
                            onChange={(e) => {
                              p[k] = e.target.value;
                              set({ ...report });
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
            </details>
          )}
          <label>
            Persona que marcarás como «Yo»
            <select
              value={report.tree.me}
              onChange={(e) =>
                set({ ...report, tree: { ...report.tree, me: e.target.value } })
              }
            >
              <option value="">
                {tree.me ? "Conservar «Yo» actual" : "Seleccionar más adelante"}
              </option>
              {report.tree.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {full(p)}
                </option>
              ))}
            </select>
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={skip}
              onChange={(e) => S(e.target.checked)}
            />
            He revisado el resumen
          </label>
          <button
            className="primary"
            disabled={!skip || busy}
            onClick={async () => {
              if (busy || !skip) return;
              E("");
              const data = report.tree;
              B(true);
              try {
                await save(
                  {
                    people: [...tree.people, ...data.people],
                    links: [...tree.links, ...data.links],
                    me: data.me || tree.me,
                  },
                  data.me || data.people[0].id,
                );
              } catch (e) {
                E(errorText(e));
              } finally {
                B(false);
              }
            }}
          >
            {busy ? "Importando…" : "Importar GEDCOM"}
          </button>
        </>
      )}
      {error && <div role="status">{error}</div>}
    </div>
  );
}
