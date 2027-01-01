import { full, type Person, type Tree } from "./model";
type Step = { id: string; way: "up" | "down" | "partner"; kind: string };
const former = (s: string) => s === "Divorcio" || s === "Separación";
function word(p: Person, m: string, f: string, u: string) {
  return p.sex === "M" ? m : p.sex === "F" ? f : u;
}
function kin(p: Person, up: number, down: number, half: boolean) {
  const noun = (m: string, f: string, u: string) => word(p, m, f, u);
  if (!down)
    return (
      [
        "Yo",
        noun("Padre", "Madre", "Progenitor"),
        noun("Abuelo", "Abuela", "Ascendiente de 2.º grado"),
        noun("Bisabuelo", "Bisabuela", "Ascendiente de 3.er grado"),
        noun("Tatarabuelo", "Tatarabuela", "Ascendiente de 4.º grado"),
      ][up] || "Ascendiente de " + up + ".º grado"
    );
  if (!up)
    return (
      [
        "Yo",
        noun("Hijo", "Hija", "Descendiente directo"),
        noun("Nieto", "Nieta", "Descendiente de 2.º grado"),
        noun("Bisnieto", "Bisnieta", "Descendiente de 3.er grado"),
        noun("Tataranieto", "Tataranieta", "Descendiente de 4.º grado"),
      ][down] || "Descendiente de " + down + ".º grado"
    );
  if (up === 1 && down === 1)
    return half
      ? noun("Medio hermano", "Media hermana", "Un progenitor en común")
      : noun("Hermano", "Hermana", "Hermano/a");
  if (down === 1)
    return [
      "",
      "",
      noun("Tío", "Tía", "Hermano/a de un progenitor"),
      noun("Tío abuelo", "Tía abuela", "Hermano/a de un abuelo"),
      noun("Tío bisabuelo", "Tía bisabuela", "Hermano/a de un bisabuelo"),
    ][up];
  if (up === 1)
    return [
      "",
      "",
      noun("Sobrino", "Sobrina", "Descendiente de un hermano/a"),
      noun("Sobrino nieto", "Sobrina nieta", "Nieto/a de un hermano/a"),
      noun(
        "Sobrino bisnieto",
        "Sobrina bisnieta",
        "Bisnieto/a de un hermano/a",
      ),
    ][down];
  if (up === down)
    return [
      "",
      "",
      noun("Primo hermano", "Prima hermana", "Primo/a de primer grado"),
      noun("Primo segundo", "Prima segunda", "Primo/a de segundo grado"),
      noun("Primo tercero", "Prima tercera", "Primo/a de tercer grado"),
    ][up];
}
export function kinship(t: Tree) {
  const result = new Map<string, string>();
  const byId = new Map(t.people.map((p) => [p.id, p]));
  if (!byId.has(t.me)) {
    for (const p of t.people) result.set(p.id, "Marca tu ficha como «Yo»");
    return result;
  }
  const graph = new Map(t.people.map((p) => [p.id, [] as Step[]]));
  for (const { a, b, type, kind } of t.links) {
    graph
      .get(a)!
      .push({ id: b, kind, way: type === "parent" ? "down" : "partner" });
    graph
      .get(b)!
      .push({ id: a, kind, way: type === "parent" ? "up" : "partner" });
  }
  const edges = (id: string, d: Step["way"]) =>
    graph.get(id)!.filter((e) => e.way === d);
  const mine = edges(t.me, "up").map((e) => e.id);
  const siblings = (id: string) =>
    new Set(
      edges(id, "up")
        .flatMap((e) => edges(e.id, "down").map((s) => s.id))
        .filter((i) => i !== id),
    );
  const best = new Map<string, number>();
  function offer(id: string, n: number, label: string | undefined) {
    if (label && n < (best.get(id) ?? Infinity)) {
      best.set(id, n);
      result.set(id, label);
    }
  }
  // Primero se obtiene la distancia mínima a cada antepasado de «Yo».
  const ancestors = new Map([[t.me, 0]]);
  for (const [id, d] of ancestors)
    for (const e of edges(id, "up"))
      if (!ancestors.has(e.id)) ancestors.set(e.id, d + 1);
  // Cada descendiente comparte ese antepasado. Se compara la suma de ambos recorridos.
  for (const [root, up] of ancestors) {
    const distances = new Map([[root, 0]]);
    for (const [id, down] of distances) {
      const other = edges(id, "up").map((e) => e.id);
      const half =
        mine.filter((k) => other.includes(k)).length === 1 &&
        mine.some((k) => !other.includes(k)) &&
        other.some((k) => !mine.includes(k));
      offer(id, up + down, kin(byId.get(id)!, up, down, half));
      for (const e of edges(id, "down"))
        if (!distances.has(e.id)) distances.set(e.id, down + 1);
    }
  }
  const partners = (id: string) =>
    edges(id, "partner").filter((e) => !former(e.kind));
  const inLaw = (id: string) =>
    offer(id, 3, word(byId.get(id)!, "Cuñado", "Cuñada", "Cuñado/a"));
  for (const { id, kind } of edges(t.me, "partner"))
    offer(
      id,
      1,
      former(kind)
        ? "Expareja"
        : kind === "Matrimonio"
          ? "Cónyuge"
          : kind === "Viudedad"
            ? "Pareja (viudedad)"
            : "Pareja",
    );
  for (const { id } of partners(t.me)) {
    for (const e of edges(id, "up"))
      offer(
        e.id,
        2,
        word(byId.get(e.id)!, "Suegro", "Suegra", "Progenitor de mi pareja"),
      );
    for (const e of edges(id, "down"))
      offer(
        e.id,
        2,
        word(
          byId.get(e.id)!,
          "Hijastro",
          "Hijastra",
          "Descendiente de mi pareja",
        ),
      );
    for (const s of siblings(id)) inLaw(s);
  }
  for (const s of siblings(t.me)) for (const e of partners(s)) inLaw(e.id);
  for (const d of edges(t.me, "down"))
    for (const e of partners(d.id))
      offer(
        e.id,
        2,
        word(byId.get(e.id)!, "Yerno", "Nuera", "Pareja de mi descendiente"),
      );
  for (const parent of mine)
    for (const sibling of siblings(parent))
      for (const partner of partners(sibling)) {
        offer(
          partner.id,
          4,
          word(
            byId.get(partner.id)!,
            "Tío político",
            "Tía política",
            "Pareja de un tío/a",
          ),
        );
      }
  for (const id of mine)
    for (const e of partners(id))
      if (e.id !== t.me) {
        offer(
          e.id,
          2,
          word(
            byId.get(e.id)!,
            "Padrastro",
            "Madrastra",
            "Pareja de mi progenitor",
          ),
        );
        for (const child of edges(e.id, "down"))
          offer(
            child.id,
            3,
            word(
              byId.get(child.id)!,
              "Hermanastro",
              "Hermanastra",
              "Descendiente de la pareja de mi progenitor",
            ),
          );
      }
  // Una ruta más corta puede incluir parejas o relaciones sin término habitual.
  const paths = new Map([[t.me, { d: 0, via: "Yo" }]]);
  for (const [id, path] of paths) {
    for (const e of graph.get(id)!) {
      if (paths.has(e.id)) continue;
      const label =
        e.way === "up"
          ? "Progenitor"
          : e.way === "down"
            ? "Descendiente"
            : former(e.kind)
              ? "Expareja"
              : "Pareja";
      const via =
        label +
        " de " +
        full(byId.get(id)!) +
        (path.d > 1 ? " (" + path.via.toLowerCase() + ")" : "");
      paths.set(e.id, { d: path.d + 1, via });
      offer(e.id, path.d + 1, via);
    }
  }
  for (const p of t.people)
    if (!result.has(p.id)) result.set(p.id, "Sin vínculo conocido");
  return result;
}
