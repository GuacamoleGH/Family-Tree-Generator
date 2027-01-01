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
      <svg viewBox="0 0 64 64" aria-hidden="true">
        {p.sex === "U" ? (
          <g fill="currentColor">
            <circle cx="32" cy="24" r="13" />
            <path d="M7 64Q8 41 32 41T57 64Z" />
          </g>
        ) : (
          <>
            {p.sex === "F" && (
              <path d="M9 55Q6 6 32 6Q58 6 55 55" fill="#46332e" />
            )}
            <path
              d="M5 68Q8 47 32 47T59 68"
              fill={p.sex === "M" ? "#284569" : "#7d3458"}
            />
            <path d="M26 40v10q6 8 12 0V40" fill="#ce8764" />
            <rect x="17" y="12" width="30" height="34" rx="15" fill="#f3bd95" />
            <path
              d={
                p.sex === "M"
                  ? "M16 28Q10 4 34 7T48 32L43 19Q28 24 20 20Z"
                  : "M14 32Q10 8 32 8T50 33Q35 23 31 16Q27 24 14 32"
              }
              fill="#46332e"
            />
            <path
              d="M25 29v1m14-1v1m-11 6q4 4 8 0"
              stroke="#573025"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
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
