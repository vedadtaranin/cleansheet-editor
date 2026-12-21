import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Image as Picture,
  Move,
  Upload,
  X,
  Plus,
  ChevronDown,
  Check,
} from "lucide-react";
import { Landscape } from "./Landscape";
import { PageIcon, IconPicker } from "./IconPicker";
const prints = [
  ["print-4", "Tama River", 56392],
  ["print-5", "Sunset at Ryōgoku", 37319],
  ["print-6", "Mannen Bridge", 55289],
  ["print-8", "Lake Biwa", 36528],
  ["morris-2", "Jasmine", 383485],
  ["morris-3", "Pomegranate", 365338],
  ["morris-6", "Marigold", 384018],
  ["morris-8", "Wild Tulip", 375808],
] as const;
const gradients = [
  "#FF6A00,#EE0979",
  "#8E2DE2,#FF6FD8",
  "#4FACFE,#00F2FE",
  "#A8FF78,#78FFD6",
  "#FFF4E8,#FFE6D6",
  "#d7d2ff,#f9c4a4",
  "#003872,#8cacf7",
  "#e8f1f0,#8eb3a4",
];
const clamp = (v: number) => Math.min(1, Math.max(0, v));
type ImageState = { name: string; src: string; ratio: number };
const initial: ImageState = {
  name: "Alpine sunrise",
  src: "",
  ratio: 960 / 220,
};
const center = { x: 0.5, y: 0.5, zoom: 1 };
export function Cover() {
  const [cover, change] = useState(initial);
  const [icon, setIcon] = useState("🏔️");
  const [mode, show] = useState<"cover" | "icon" | "upload" | null>(null);
  const [frame, setFrame] = useState(center),
    [draft, adjust] = useState<typeof center | null>(null);
  const [error, warn] = useState(""),
    [loading, busy] = useState("");
  const [{ w, h }, resize] = useState({ w: 800, h: 190 });
  const win = useRef<HTMLDialogElement>(null),
    pane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(
    null,
  );
  const attempt = useRef(0),
    blob = useRef("");
  const art = prints.find((p) => p[1] === cover.name);
  const image = cover.src.startsWith("blob:") || !!art;
  const current = draft ?? frame;
  const dx = Math.max(w, h * cover.ratio) * current.zoom - w;
  const dy = Math.max(h, w / cover.ratio) * current.zoom - h;
  useEffect(() => {
    const node = pane.current!;
    const observer = new ResizeObserver(([entry]) =>
      resize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      attempt.current++;
      if (blob.current) URL.revokeObjectURL(blob.current);
    };
  }, []);
  function close() {
    attempt.current++;
    win.current?.close();
    show(null);
    warn("");
    busy("");
  }
  function choose(next: ImageState) {
    if (blob.current && next.src !== blob.current)
      URL.revokeObjectURL(blob.current);
    blob.current = next.src.startsWith("blob:") ? next.src : "";
    change(next);
    setFrame(center);
    adjust(null);
    close();
  }
  async function load(name: string, src: string) {
    const key = ++attempt.current;
    busy(name);
    warn("");
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
      if (key === attempt.current) {
        choose({ name, src, ratio: img.naturalWidth / img.naturalHeight });
        return;
      }
    } catch {
      if (key === attempt.current) {
        warn("This image could not be opened. Try another file.");
        busy("");
      }
    }
    if (src.startsWith("blob:")) URL.revokeObjectURL(src);
  }
  function upload(f?: File) {
    if (!f) return;
    if (
      f.size > 20 * 1024 * 1024 ||
      !["image/jpeg", "image/webp", "image/png"].includes(f.type)
    ) {
      warn("Choose a JPG, PNG or WebP up to 20 MB.");
      return;
    }
    load(f.name, URL.createObjectURL(f));
  }
  function open(next: "cover" | "icon") {
    show(next);
    win.current?.showModal();
  }
  function move(ev: PointerEvent<HTMLDivElement>) {
    if (!draft || !drag.current) return;
    const { x, y, px, py } = drag.current;
    adjust({
      ...draft,
      x: dx ? clamp(x - (ev.clientX - px) / dx) : 0.5,
      y: dy ? clamp(y - (ev.clientY - py) / dy) : 0.5,
    });
  }
  return (
    <div className="page-top">
      <div
        ref={pane}
        className={"cover" + (draft ? " dragging" : "")}
        onPointerDown={(ev) => {
          if (!draft || ev.button !== 0) return;
          ev.currentTarget.setPointerCapture(ev.pointerId);
          drag.current = {
            px: ev.clientX,
            py: ev.clientY,
            x: draft.x,
            y: draft.y,
          };
        }}
        onPointerMove={move}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <div
          className="canvas"
          style={{
            width: w + dx,
            height: h + dy,
            left: -current.x * dx,
            top: -current.y * dy,
            background: !image ? cover.src : undefined,
          }}
        >
          {!cover.src ? (
            <Landscape />
          ) : image ? (
            <img alt={cover.name} src={cover.src} draggable={false} />
          ) : null}
        </div>
        {draft && <span className="drag-label">Drag to reposition</span>}
      </div>
      {draft ? (
        <div className="cover-tools editing">
          <input
            aria-label="Zoom"
            type="range"
            min="1"
            max="2.2"
            step=".04"
            value={draft.zoom}
            onChange={(ev) => adjust({ ...draft, zoom: +ev.target.value })}
          />
          <span>{Math.round(draft.zoom * 100)}%</span>
          <button onClick={() => adjust(null)}>Cancel</button>
          <button
            onClick={() => {
              setFrame(draft);
              adjust(null);
            }}
          >
            Done
          </button>
        </div>
      ) : (
        <div className="cover-tools">
          <button onClick={() => open("cover")}>
            <Picture />
            Change cover
          </button>
          {(image || !cover.src) && (
            <button
              aria-label="Reposition cover"
              title="Reposition cover"
              onClick={() =>
                adjust({ ...frame, zoom: Math.max(frame.zoom, 1.12) })
              }
            >
              <Move />
            </button>
          )}
        </div>
      )}
      {!draft && (
        <button
          className="page-icon"
          aria-label="Change page icon"
          title="Change page icon"
          onClick={() => open("icon")}
        >
          {icon ? <PageIcon name={icon} /> : <Plus />}
          <i>
            <ChevronDown />
          </i>
        </button>
      )}
      {art && (
        <a
          className="credit"
          href={"https://www.metmuseum.org/art/collection/search/" + art[2]}
          target="_blank"
          rel="noreferrer"
        >
          {art[1]} · The Met ↗
        </a>
      )}
      <dialog
        className="picker"
        ref={win}
        aria-label={mode === "icon" ? "Change page icon" : "Change cover"}
        onCancel={close}
        onClick={(ev) => {
          if (ev.target === win.current) close();
        }}
      >
        {mode && (
          <div className="picker-body">
            {mode === "icon" ? (
              <IconPicker
                close={close}
                choose={(s) => {
                  setIcon(s);
                  close();
                }}
              />
            ) : (
              <>
                <div className="picker-head">
                  <button
                    aria-pressed={mode === "cover"}
                    onClick={() => show("cover")}
                  >
                    Gallery
                  </button>
                  <button
                    aria-pressed={mode === "upload"}
                    onClick={() => show("upload")}
                  >
                    Upload
                  </button>
                  <button
                    className="end"
                    aria-label="Close picker"
                    onClick={close}
                  >
                    <X />
                  </button>
                </div>
                {mode === "upload" ? (
                  <label
                    className="upload"
                    onDrop={(ev) => {
                      ev.preventDefault();
                      upload(ev.dataTransfer.files[0]);
                    }}
                    onDragOver={(ev) => ev.preventDefault()}
                  >
                    <Upload />
                    Drop a photo or choose a file
                    <small>
                      JPG, PNG or WebP up to 20 MB. Stays on this device.
                    </small>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(ev) => upload(ev.target.files?.[0])}
                    />
                  </label>
                ) : (
                  <>
                    <h3>Colors & gradients</h3>
                    <div className="swatches">
                      {gradients.map((g, i) => {
                        const src = "linear-gradient(" + g + ")";
                        return (
                          <button
                            key={g}
                            aria-label={"Gradient " + (i + 1)}
                            style={{ background: src }}
                            onClick={() =>
                              choose({ name: "Gradient", src, ratio: w / h })
                            }
                          />
                        );
                      })}
                    </div>
                    <h3>Illustration</h3>
                    <button
                      className="preview-land"
                      onClick={() => choose(initial)}
                      aria-label={initial.name}
                    >
                      <span />
                      {initial.name}
                    </button>
                    {["Japanese prints", "William Morris"].map((title, i) => (
                      <div key={title}>
                        <h3>{title}</h3>
                        <div className="print-grid">
                          {prints.slice(i * 4, i * 4 + 4).map(([id, name]) => (
                            <button
                              key={name}
                              title={name}
                              aria-label={name}
                              onClick={() => load(name, "/art/" + id + ".jpg")}
                            >
                              <img alt="" src={"/art/" + id + ".webp"} />
                              {name === cover.name && <Check />}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <small>
                      Art from{" "}
                      <a
                        href="https://www.metmuseum.org/about-the-met/policies-and-documents/open-access"
                        target="_blank"
                        rel="noreferrer"
                      >
                        The Met Open Access ↗
                      </a>
                    </small>
                  </>
                )}
                {loading && <p role="status">Loading image…</p>}
                {error && <p role="alert">{error}</p>}
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
