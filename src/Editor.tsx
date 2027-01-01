import { useState, type FormEvent } from "react";
import { ArrowDownUp } from "lucide-react";
import {
  fresh,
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
  const { parents, partners, byId } = family(t, base?.id || "");
  const [p, set] = useState<Person>(() =>
    action === "Editar"
      ? { ...base!, placeholder: false }
      : {
          ...fresh(),
          status:
            !t.people.length && action === "Persona" ? "alive" : "unknown",
          sex: action === "Madre" ? "F" : action === "Padre" ? "M" : "U",
        },
  );
  const [photo, blob] = useState<Blob | null>(null);
  const [existing, link] = useState("");
  const [kind, K] = useState(action === "Pareja" ? pairs[0] : filiations[0]);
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
    .filter((x) => x.id !== base?.id)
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
      await save(addRelative(t, item, action, base, kind, actual), item.id);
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
          <label>
            {action === "Pareja" ? "Tipo de pareja" : "Filiación"}
            <select value={kind} onChange={(e) => K(e.target.value)}>
              {(action === "Pareja" ? pairs : filiations).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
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
          <div className="two">
            {input("birth", "Nacimiento")}
            {input("birthPlace", "Lugar de nacimiento")}
          </div>
          <small className="dateHint">Ej.: 1890, 03/1890 o hacia 1890</small>
          {p.status === "dead" && (
            <div className="two">
              {input("death", "Defunción")}
              {input("deathPlace", "Lugar de defunción")}
            </div>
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
