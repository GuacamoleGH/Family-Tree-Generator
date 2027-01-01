import { useEffect, useRef, useState } from "react";
import { pb } from "./api";
import { type Person } from "./model";
let cached:
  { owner: string; until: number; token: Promise<string> } | undefined;
export async function picture(
  photo: NonNullable<Person["photo"]>,
  thumb = false,
) {
  const owner = pb.authStore.record!.id;
  if (!cached || cached.owner !== owner || cached.until < Date.now())
    cached = { owner, until: Date.now() + 60000, token: pb.files.getToken() };
  const token = await cached.token;
  return pb.files.getURL(
    { collectionName: "photos", id: photo.id },
    photo.file,
    { token, thumb: thumb ? "160x160" : "" },
  );
}
export function Avatar({ p }: { p: Person }) {
  const [url, set] = useState("");
  useEffect(() => {
    let mounted = true;
    set("");
    if (p.photo)
      picture(p.photo, true)
        .then((u) => {
          if (mounted) set(u);
        })
        .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [p.photo?.id]);
  return url ? (
    <img className="avatar" alt="" src={url} onError={() => set("")} />
  ) : (
    <span className={"avatar " + p.sex}>
      {(p.name[0] + (p.first?.[0] || "")).toUpperCase()}
    </span>
  );
}
export async function upload(blob: Blob) {
  const data = new FormData();
  data.set("image", blob, "retrato.jpg");
  data.set("owner", pb.authStore.record!.id);
  const photo = await pb.collection("photos").create(data);
  return { id: photo.id, file: photo.image as string };
}
export function Crop({
  onChange,
  person,
}: {
  onChange: (b: Blob | null) => void;
  person: Person;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [image, set] = useState<ImageBitmap>();
  const [zoom, Z] = useState(1),
    [x, X] = useState(50),
    [y, Y] = useState(50);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => () => image?.close(), [image]);
  useEffect(() => {
    if (!image || !ref.current) return;
    const c = ref.current,
      ctx = c.getContext("2d")!,
      s = Math.min(image.width, image.height) / zoom;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(
      image,
      ((image.width - s) * x) / 100,
      ((image.height - s) * y) / 100,
      s,
      s,
      0,
      0,
      c.width,
      c.height,
    );
    let live = true;
    c.toBlob(
      (b) => {
        if (live) onChange(b);
      },
      "image/jpeg",
      0.86,
    );
    return () => {
      live = false;
    };
  }, [image, x, y, zoom, onChange]);
  return (
    <>
      <div className="row">
        {!image && person.photo && <Avatar p={person} />}
        <button type="button" onClick={() => picker.current?.click()}>
          Elegir foto
        </button>
        <input
          hidden
          ref={picker}
          aria-label="Foto"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            if (
              f.size > 10000000 ||
              !["image/png", "image/jpeg", "image/webp"].includes(f.type)
            ) {
              alert("Elige un JPG, PNG o WebP de hasta 10 MB.");
              return;
            }
            try {
              set(await createImageBitmap(f));
            } catch {
              alert("No se puede leer esta imagen.");
            }
          }}
        />
      </div>
      {image && (
        <div className="crop">
          <canvas
            aria-label="Vista previa de la foto"
            width="640"
            height="640"
            ref={ref}
          />
          <div>
            <label>
              Zoom
              <input
                type="range"
                min="1"
                max="4"
                step=".05"
                value={zoom}
                onChange={(e) => Z(+e.target.value)}
              />
            </label>
            <label>
              Horizontal
              <input
                type="range"
                value={x}
                onChange={(e) => X(+e.target.value)}
              />
            </label>
            <label>
              Vertical
              <input
                type="range"
                value={y}
                onChange={(e) => Y(+e.target.value)}
              />
            </label>
          </div>
        </div>
      )}
    </>
  );
}
