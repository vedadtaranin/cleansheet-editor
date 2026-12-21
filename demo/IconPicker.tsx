import { useState } from "react";
import {
  MountainSnow,
  Compass,
  MapPin,
  Camera,
  Stars,
  Tent,
  Sunrise,
  Trees,
  Feather,
  BookOpen,
  Plane,
  TrainFront,
  Bike,
  Footprints,
  Flame,
  Heart,
  Globe,
  CloudSun,
  NotebookPen,
  Flag,
  Leaf,
  Flower2,
  Mountain,
  Music,
  Moon,
  Sun,
  Palmtree,
  Shell,
  Ship,
  Backpack,
  Coffee,
  Bird,
  House,
  Star,
  Folder,
  Lightbulb,
  Pen,
  Smile,
  Cat,
  Dog,
  X,
  Search,
} from "lucide-react";
import emojiData from "@emoji-mart/data/sets/15/native.json";
import type { EmojiMartData } from "@emoji-mart/data";
const data = emojiData as EmojiMartData;
const icons = {
  MountainSnow,
  Compass,
  MapPin,
  Camera,
  Stars,
  Tent,
  Sunrise,
  Trees,
  Feather,
  BookOpen,
  Plane,
  TrainFront,
  Bike,
  Footprints,
  Flame,
  Heart,
  Globe,
  CloudSun,
  NotebookPen,
  Flag,
  Leaf,
  Flower2,
  Mountain,
  Music,
  Moon,
  Sun,
  Palmtree,
  Shell,
  Ship,
  Backpack,
  Coffee,
  Bird,
  House,
  Star,
  Folder,
  Lightbulb,
  Pen,
  Smile,
  Cat,
  Dog,
};
export function PageIcon({ name }: { name: string }) {
  const Icon = icons[name as keyof typeof icons];
  return Icon ? <Icon strokeWidth={1.6} /> : <span>{name}</span>;
}
export function IconPicker({
  choose,
  close,
}: {
  choose: (s: string) => void;
  close: () => void;
}) {
  const [tab, set] = useState("Emoji"),
    [query, search] = useState(""),
    [category, group] = useState("places"),
    [tone, skin] = useState(0);
  const q = query.toLowerCase().trim();
  const emojis = q
    ? Object.values(data.emojis).filter((item) =>
        [item.id, item.name, ...item.keywords]
          .join(" ")
          .toLowerCase()
          .includes(q),
      )
    : (data.categories
        .find((item) => item.id === category)
        ?.emojis.map((id) => data.emojis[id]) ?? []);
  const names = Object.keys(icons).filter((s) =>
    s.toLowerCase().includes(q.replaceAll(" ", "")),
  );
  return (
    <>
      <div className="picker-head">
        {["Emoji", "Icons"].map((s) => (
          <button
            key={s}
            onClick={() => {
              set(s);
              search("");
            }}
            aria-pressed={tab === s}
          >
            {s}
          </button>
        ))}
        <button className="end" aria-label="Close picker" onClick={close}>
          <X />
        </button>
      </div>
      <label className="search">
        <Search />
        <input
          placeholder={"Search " + tab.toLowerCase()}
          value={query}
          onChange={(ev) => search(ev.target.value)}
        />
      </label>
      {tab === "Emoji" && (
        <div className="categories">
          <select
            value={category}
            aria-label="Category"
            onChange={(ev) => {
              group(ev.target.value);
              search("");
            }}
          >
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id === "places"
                  ? "Travel & places"
                  : c.id[0].toUpperCase() + c.id.slice(1)}
              </option>
            ))}
          </select>
          <select
            aria-label="Skin tone"
            value={tone}
            onChange={(ev) => skin(+ev.target.value)}
          >
            {["👋", "👋🏻", "👋🏼", "👋🏽", "👋🏾", "👋🏿"].map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="emoji-grid" key={tab + q + category}>
        {tab === "Emoji"
          ? emojis.map((item) => {
              const s = (item.skins[tone] ?? item.skins[0]).native;
              return (
                <button
                  key={item.id}
                  title={item.name}
                  aria-label={item.name}
                  onClick={() => choose(s)}
                >
                  {s}
                </button>
              );
            })
          : names.map((name) => (
              <button
                title={name}
                aria-label={name}
                key={name}
                onClick={() => choose(name)}
              >
                <PageIcon name={name} />
              </button>
            ))}
        {(tab === "Emoji" ? !emojis.length : !names.length) && (
          <span>No matches</span>
        )}
      </div>
      <button onClick={() => choose("")}>Remove icon</button>
    </>
  );
}
