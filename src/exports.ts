import { type Tree, active } from "./model";
import { exportGed } from "./gedcom";
import { layout, bounds, W, lifeYears, nameLines, wrap } from "./layout";
import { kinship } from "./kinship";
import { picture } from "./Photo";
export const formats = [
  "GEDCOM 5.5.1",
  "GEDCOM 7",
  "ZIP con fotos",
  "Imagen PNG",
  "Documento PDF",
] as const;
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.download = "raices-" + new Date().toISOString().slice(0, 10) + name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function archive(tree: Tree) {
  const { strToU8, zip } = await import("fflate");
  const files: Record<string, Uint8Array> = {
    "arbol.json": strToU8(JSON.stringify(tree, null, 2)),
    "arbol.ged": strToU8(exportGed(active(tree), "7.0")),
  };
  const photos = tree.people.flatMap((p) => (p.photo ? [p.photo] : []));
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (photos.length) {
        const photo = photos.pop()!;
        const res = await fetch(await picture(photo));
        if (!res.ok)
          throw Error(
            "Falta una foto. No se ha generado una copia incompleta.",
          );
        files["fotos/" + photo.id + "/" + photo.file] = new Uint8Array(
          await res.arrayBuffer(),
        );
      }
    }),
  );
  const data = await new Promise<Uint8Array>((resolve, reject) =>
    zip(files, { level: 1 }, (err, data) =>
      err ? reject(err) : resolve(data),
    ),
  );
  download(
    new Blob([new Uint8Array(data)], { type: "application/zip" }),
    ".zip",
  );
}
async function printTree(t: Tree, pdf: boolean) {
  const { nodes, wires } = layout(t),
    box = bounds(nodes),
    labels = kinship(t);
  const width = box.width + 110,
    height = box.height + 120;
  const scale = Math.min(
    2,
    15000 / width,
    15000 / height,
    Math.sqrt(30000000 / (width * height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#f1f5f9";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.scale(scale, scale);
  c.translate(55 - box.left, 65 - box.top);
  c.font = "bold 20px sans-serif";
  c.fillStyle = "#047857";
  c.fillText("Raíces · Árbol familiar", box.left, box.top - 29);
  for (const w of wires) {
    c.lineWidth = 2;
    c.strokeStyle = "#60758b";
    c.setLineDash(w.adopted || w.former ? [6, 4] : []);
    c.stroke(new Path2D(w.path));
    if (w.dot) {
      c.fillStyle = c.strokeStyle;
      c.beginPath();
      c.arc(...w.dot, 4, 0, 2 * Math.PI);
      c.fill();
    }
  }
  c.setLineDash([]);
  for (const { x, y, p, height } of nodes) {
    c.fillStyle = "white";
    c.strokeStyle = p.id === t.me ? "#047857" : "#b3c3cf";
    c.beginPath();
    c.roundRect(x, y, W, height, 14);
    c.fill();
    c.stroke();
    c.fillStyle = "#11202e";
    c.save();
    c.textAlign = "center";
    c.font = '650 14px "Inter Variable", sans-serif';
    let line = y + 30;
    for (const text of nameLines(p)) {
      c.fillText(text, x + W / 2, line, W - 16);
      line += 18;
    }
    c.font = '13px "Inter Variable", sans-serif';
    c.fillStyle = "#047857";
    for (const text of wrap(labels.get(p.id) || "", 13)) {
      c.fillText(text, x + W / 2, line + 8, W - 16);
      line += 16;
    }
    c.fillStyle = "#546373";
    c.fillText(lifeYears(p), x + W / 2, y + height - 18, W - 12);
    c.restore();
  }
  if (pdf) {
    const { jsPDF } = await import("jspdf");
    const a = Math.max(1, canvas.width / 11000, canvas.height / 11000),
      w = canvas.width / a,
      h = canvas.height / a;
    const doc = new jsPDF({
      orientation: w >= h ? "landscape" : "portrait",
      unit: "pt",
      format: [w, h],
      compress: true,
    });
    doc.addImage(canvas, "PNG", 0, 0, w, h, undefined, "FAST");
    download(doc.output("blob"), ".pdf");
  } else
    download(
      await new Promise<Blob>((ok, no) =>
        canvas.toBlob((b) =>
          b ? ok(b) : no(Error("La imagen es demasiado grande.")),
        ),
      ),
      ".png",
    );
}
export async function exportData(format: (typeof formats)[number], tree: Tree) {
  if (format === "ZIP con fotos") return archive(tree);
  const t = active(tree);
  if (format.startsWith("GEDCOM")) {
    const v = format.endsWith("7") ? "7.0" : "5.5.1";
    return download(
      new Blob([exportGed(t, v)], { type: "text/plain;charset=utf-8" }),
      "-" + v + ".ged",
    );
  }
  if (!t.people.length) throw Error("Añade una persona antes de exportar.");
  return printTree(t, format === "Documento PDF");
}
