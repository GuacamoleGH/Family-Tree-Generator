import { Place } from "./Place";
import { useState, type FormEvent } from "react";
import { ArrowDownUp } from "lucide-react";
import {
  fresh,
  eligibleChildren,
  addRelative,
  family,
  full,
  parseDate,
  pairs,
  filiations,
  suggest,
  reversed,
  type Tree,
  type Action,
  type Person,
} from "./model";
import { Crop, upload } from "./Photo";
import { errorText, pb } from "./api";
export function Editor({
  t,
  base,
  action,
  save,
}: {
  t: Tree;
  base?: Person;
  action: Action;
  save: (tree: Tree, id: string) => Promise<void>;
}) {
  const {
    biological: parents,
    parents: allParents,
    partners,
    byId,
  } = family(t, base?.id || "");
  const [p, set] = useState<Person>(() =>
    action === "Editar"
      ? { ...base!, placeholder: false }
      : {
          ...fresh(),
          status:
            !t.people.length && action === "Persona" ? "alive" : "unknown",
          sex:
            action === "Pareja" && base
              ? ({ F: "M", M: "F", U: "U" } as const)[base.sex]
              : action === "Madre"
                ? "F"
                : action === "Padre"
                  ? "M"
                  : "U",
        },
  );
  const [photo, blob] = useState<Blob | null>(null);
  const [existing, link] = useState("");
  const [kind, K] = useState(action === "Pareja" ? pairs[0] : filiations[0]);
  const [couple, setCouple] = useState(true);
  const [excluded, exclude] = useState<string[]>([]);
  const partner = byId.get(existing) ?? p;
  const children =
    action === "Pareja" ? eligibleChildren(t, base!, partner) : [];
  const [adoptive, adopt] = useState<Person>(() => fresh());
  const [adoptId, setAdoptId] = useState("");
  const [other, O] = useState(
    partners.length === 1 ? partners[0].id : partners.length ? "" : "none",
  );
  const [shared, S] = useState(parents.map((x) => x.id));
  const [swap, flip] = useState<boolean>();
  const [busy, B] = useState(false),
    [error, E] = useState("");
  const actual =
    action === "Hijo"
      ? [base!, ...(byId.has(other) ? [byId.get(other)!] : [])]
      : action === "Hermano"
        ? parents.filter((x) => shared.includes(x.id))
        : parents;
  const inverse =
    swap ?? reversed(t, actual, action === "Hijo" ? undefined : base);
  const names = suggest(
    action,
    base,
    actual,
    inverse,
    shared.length === parents.length,
  );
  const choices = t.people
    .filter(
      (x) =>
        x.id !== base?.id &&
        (!(action === "Madre" || action === "Padre") ||
          !allParents.includes(x)),
    )
    .sort((a, b) => full(a).localeCompare(full(b), "es"));
  const options = choices.map((x) => (
    <option key={x.id} value={x.id}>
      {full(x)} {x.birth}
    </option>
  ));
  function input(field: keyof Person, label: string, fallback = "", hint = "") {
    return (
      <label>
        {label}
        <input
          autoFocus={field === "name" && matchMedia("(pointer:fine)").matches}
          required={field === "name"}
          maxLength={150}
          value={String(p[field] ?? fallback)}
          onChange={(e) => set({ ...p, [field]: e.target.value })}
          placeholder={hint}
        />
      </label>
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    B(true);
    E("");
    let photoId = "";
    try {
      let item = byId.get(existing);
      if (!item) {
        item = {
          ...p,
          name: p.name.trim(),
          first: (p.first ?? names[0]).trim(),
          second: (p.second ?? names[1]).trim(),
        };
        if (!item.name) throw Error("Escribe un nombre.");
        if (item.status !== "dead") {
          delete item.death;
          delete item.deathPlace;
        }
        for (const s of [item.birth, item.death])
          if (s && !parseDate(s))
            throw Error("Revisa las fechas. Usa año, mes/año o día/mes/año.");
        if (photo) {
          item.photo = await upload(photo);
          photoId = item.photo.id;
        }
      }
      if (action === "Hermano" && parents.length && !shared.length)
        throw Error("Selecciona al menos un progenitor común.");
      let next = addRelative(t, item, action, base, kind, actual, {
        couple,
        children: children.filter((c) => !excluded.includes(c.id)),
      });
      if (action === "Editar" && adoptId) {
        const parent = byId.get(adoptId) ?? {
          ...adoptive,
          name: adoptive.name.trim(),
        };
        if (!parent.name)
          throw Error("Escribe el nombre del progenitor adoptivo.");
        next = addRelative(
          next,
          parent,
          parent.sex === "F" ? "Madre" : "Padre",
          item,
          "Adoptiva",
          [],
        );
      }
      await save(next, item.id);
    } catch (err) {
      if (photoId)
        await pb
          .collection("photos")
          .delete(photoId)
          .catch(() => {});
      E(errorText(err));
    } finally {
      B(false);
    }
  }
  return (
    <form className="stack" onSubmit={submit} aria-busy={busy}>
      {base && action !== "Editar" && (
        <>
          <p>
            {action} de <strong>{full(base)}</strong>
          </p>
          {!!options.length && (
            <label>
              Vincular con
              <select value={existing} onChange={(e) => link(e.target.value)}>
                <option value="">Una persona nueva</option>
                {options}
              </select>
            </label>
          )}
          {action === "Hijo" && (
            <label>
              Otro progenitor
              <select
                required
                value={other}
                onChange={(e) => O(e.target.value)}
              >
                <option disabled value="">
                  Selecciona un progenitor
                </option>
                <option value="none">Sin especificar</option>
                {options}
              </select>
            </label>
          )}
          {action === "Hermano" &&
            (parents.length ? (
              <fieldset>
                <legend>Progenitores comunes</legend>
                {parents.map((x) => (
                  <label className="row" key={x.id}>
                    <input
                      type="checkbox"
                      checked={shared.includes(x.id)}
                      onChange={(e) =>
                        S(
                          e.target.checked
                            ? [...shared, x.id]
                            : shared.filter((id) => id !== x.id),
                        )
                      }
                    />
                    {full(x)}
                  </label>
                ))}
              </fieldset>
            ) : (
              <p>
                Se creará un progenitor desconocido en común. Podrás completar
                su ficha más adelante.
              </p>
            ))}
          {(action === "Madre" || action === "Padre") &&
            parents.length === 1 && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={couple}
                  onChange={(e) => setCouple(e.target.checked)}
                />
                Vincular como pareja de {full(parents[0])}
              </label>
            )}
          {!!children.length && (
            <fieldset className="checkList">
              <legend>
                También es{" "}
                {{ M: "padre", F: "madre", U: "progenitor" }[partner.sex]} de:
              </legend>
              {children.map((c) => (
                <label key={c.id} className="row">
                  <input
                    type="checkbox"
                    checked={!excluded.includes(c.id)}
                    onChange={(e) =>
                      exclude(
                        e.target.checked
                          ? excluded.filter((x) => x !== c.id)
                          : [...excluded, c.id],
                      )
                    }
                  />
                  {full(c)}
                </label>
              ))}
            </fieldset>
          )}
          {action !== "Madre" && action !== "Padre" && (
            <label>
              {action === "Pareja" ? "Tipo de pareja" : "Filiación"}
              <select value={kind} onChange={(e) => K(e.target.value)}>
                {(action === "Pareja" ? pairs : filiations).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {!existing && (
        <>
          {input("name", "Nombre *")}
          <div className="two">
            {input("first", "Primer apellido", names[0])}
            {input("second", "Segundo apellido", names[1])}
          </div>
          {action === "Hijo" && (
            <button
              type="button"
              className="link"
              onClick={() => flip(!inverse)}
            >
              <ArrowDownUp />
              Invertir sugerencias de apellidos
            </button>
          )}
          <div className="two">
            <label>
              Sexo
              <select
                value={p.sex}
                onChange={(e) =>
                  set({ ...p, sex: e.target.value as Person["sex"] })
                }
              >
                <option value="U">Sin especificar</option>
                <option value="M">Hombre</option>
                <option value="F">Mujer</option>
              </select>
            </label>
            <label>
              Estado
              <select
                value={p.status}
                onChange={(e) =>
                  set({ ...p, status: e.target.value as Person["status"] })
                }
              >
                <option value="unknown">Desconocido</option>
                <option value="alive">Vivo</option>
                <option value="dead">Fallecido</option>
              </select>
            </label>
          </div>
          <div className="stack dates">
            {input("birth", "Nacimiento", "", "DD/MM/AAAA o solo año")}
            <small className="dateHint">
              Si no la sabes exacta, escribe «hacia 1950»
            </small>
            <Place
              label="Lugar de nacimiento"
              value={p.birthPlace ?? ""}
              change={(birthPlace) => set({ ...p, birthPlace })}
            />
          </div>

          {p.status === "dead" && (
            <div className="stack dates">
              {input("death", "Defunción", "", "DD/MM/AAAA o solo año")}
              <small className="dateHint">
                Si no la sabes exacta, escribe «hacia 1950»
              </small>
              <Place
                label="Lugar de defunción"
                value={p.deathPlace ?? ""}
                change={(deathPlace) => set({ ...p, deathPlace })}
              />
            </div>
          )}
          <small className="source">
            Lugares adaptados de{" "}
            <a
              href="https://www.geonames.org/"
              target="_blank"
              rel="noreferrer"
            >
              GeoNames
            </a>{" "}
            (
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            )
          </small>
          {action === "Editar" && (
            <details>
              <summary>Añadir progenitor adoptivo</summary>
              <div className="stack">
                <label>
                  Progenitor adoptivo
                  <select
                    value={adoptId}
                    onChange={(e) => setAdoptId(e.target.value)}
                  >
                    <option value="">Sin cambios</option>
                    <option value="+">Una persona nueva</option>
                    {choices
                      .filter((x) => !allParents.includes(x))
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {full(x)}
                        </option>
                      ))}
                  </select>
                </label>
                {adoptId === "+" && (
                  <>
                    <label>
                      Nombre completo
                      <input
                        required
                        maxLength={150}
                        value={adoptive.name}
                        onChange={(e) =>
                          adopt({ ...adoptive, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Sexo del progenitor
                      <select
                        value={adoptive.sex}
                        onChange={(e) =>
                          adopt({
                            ...adoptive,
                            sex: e.target.value as Person["sex"],
                          })
                        }
                      >
                        <option value="U">Sin especificar</option>
                        <option value="M">Hombre</option>
                        <option value="F">Mujer</option>
                      </select>
                    </label>
                  </>
                )}
              </div>
            </details>
          )}
          <Crop onChange={blob} person={p} />
          {p.photo && (
            <button
              type="button"
              onClick={() => set({ ...p, photo: undefined })}
            >
              Quitar foto anterior
            </button>
          )}
          <label className="notes">
            Notas
            <textarea
              rows={3}
              value={p.notes || ""}
              onChange={(e) => set({ ...p, notes: e.target.value })}
            />
          </label>
        </>
      )}
      <div className="saveBar">
        {error && <div role="alert">{error}</div>}
        <button disabled={busy} className="primary">
          {busy
            ? "Guardando…"
            : existing
              ? "Vincular persona"
              : action === "Editar"
                ? "Guardar cambios"
                : "Añadir " + action.toLowerCase()}
        </button>
      </div>
    </form>
  );
}
