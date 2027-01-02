import { type Person, type Tree } from "./model";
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
  if (down === 1 && up <= 4)
    return [
      ,
      ,
      noun("Tío", "Tía", "Tío/a"),
      noun("Tío abuelo", "Tía abuela", "Tío/a abuelo/a"),
      noun("Tío bisabuelo", "Tía bisabuela", "Tío/a bisabuelo/a"),
    ][up];
  if (up === 1 && down <= 4)
    return [
      ,
      ,
      noun("Sobrino", "Sobrina", "Sobrino/a"),
      noun("Sobrino nieto", "Sobrina nieta", "Sobrino/a nieto/a"),
      noun("Sobrino bisnieto", "Sobrina bisnieta", "Sobrino/a bisnieto/a"),
    ][down];
  if (up === 2 && down === 3)
    return noun("Sobrino segundo", "Sobrina segunda", "Sobrino/a segundo/a");
  if (up === 3 && down === 2)
    return noun("Tío segundo", "Tía segunda", "Tío/a segundo/a");
  if (up === down && up <= 4)
    return [
      ,
      ,
      noun("Primo hermano", "Prima hermana", "Primo/a hermano/a"),
      noun("Primo segundo", "Prima segunda", "Primo/a segundo/a"),
      noun("Primo tercero", "Prima tercera", "Primo/a tercero/a"),
    ][up];
  return noun("Primo", "Prima", "Primo/a");
}
export function kinship(t: Tree) {
  const result = new Map<string, string>();
  const byId = new Map(t.people.map((p) => [p.id, p]));
  if (!byId.has(t.me)) return result;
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
      offer(e.id, 2, word(byId.get(e.id)!, "Suegro", "Suegra", "Suegro/a"));
    for (const e of edges(id, "down"))
      offer(
        e.id,
        2,
        word(byId.get(e.id)!, "Hijastro", "Hijastra", "Hijastro/a"),
      );
    for (const s of siblings(id)) inLaw(s);
  }
  for (const s of siblings(t.me)) for (const e of partners(s)) inLaw(e.id);
  for (const d of edges(t.me, "down"))
    for (const e of partners(d.id))
      offer(e.id, 2, word(byId.get(e.id)!, "Yerno", "Nuera", "Yerno o nuera"));
  for (const [ancestor, depth] of ancestors) {
    if (depth !== 1 && depth !== 2) continue;
    for (const sibling of siblings(ancestor))
      for (const partner of partners(sibling)) {
        const p = byId.get(partner.id)!;
        offer(
          partner.id,
          depth + 3,
          depth === 1
            ? word(p, "Tío político", "Tía política", "Tío/a político/a")
            : word(
                p,
                "Tío abuelo político",
                "Tía abuela política",
                "Tío/a abuelo/a político/a",
              ),
        );
      }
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
            "Padrastro o madrastra",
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
              "Hermanastro/a",
            ),
          );
      }
  // Sin término habitual por afinidad, se omite la etiqueta.
  return result;
}
