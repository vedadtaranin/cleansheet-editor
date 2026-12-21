import emojiMartData from "@emoji-mart/data";
type EmojiGroupKey =
  | "smileys"
  | "animals"
  | "food"
  | "activities"
  | "travel"
  | "objects"
  | "symbols"
  | "flags";

type EmojiMartCategory = { id: string; emojis: string[] };
type EmojiMartEntry = {
  id: string;
  name?: string;
  keywords?: string[];
  emoticons?: string[];
  skins?: Array<{ native?: string }>;
};
type EmojiMartDataset = {
  categories: EmojiMartCategory[];
  emojis: Record<string, EmojiMartEntry>;
};

export type EmojiSkinTone = 0 | 1 | 2 | 3 | 4 | 5;

const MART_TO_APP_CATEGORY: Record<string, EmojiGroupKey | undefined> = {
  people: "smileys",
  nature: "animals",
  foods: "food",
  activity: "activities",
  places: "travel",
  objects: "objects",
  symbols: "symbols",
  flags: "flags",
};

const CATEGORY_ORDER: EmojiGroupKey[] = [
  "smileys",
  "animals",
  "food",
  "activities",
  "travel",
  "objects",
  "symbols",
  "flags",
];

const dataset = emojiMartData as EmojiMartDataset;
const normalizeEmojiLookupKey = (value: string) => value.replace(/\uFE0F/g, "");

const buildEmojiCategories = (): Record<EmojiGroupKey, string[]> => {
  const result: Record<EmojiGroupKey, string[]> = {
    smileys: [],
    animals: [],
    food: [],
    activities: [],
    travel: [],
    objects: [],
    symbols: [],
    flags: [],
  };

  for (const category of dataset.categories || []) {
    const mapped = MART_TO_APP_CATEGORY[category.id];
    if (!mapped) continue;

    for (const emojiId of category.emojis || []) {
      const native = dataset.emojis?.[emojiId]?.skins?.[0]?.native;
      if (!native) continue;
      result[mapped].push(native);
    }
  }

  for (const key of CATEGORY_ORDER) {
    result[key] = Array.from(new Set(result[key]));
  }

  return result;
};

const buildEmojiNames = (): Record<string, string> => {
  const map: Record<string, string> = {};

  for (const emoji of Object.values(dataset.emojis || {})) {
    const native = emoji.skins?.[0]?.native;
    if (!native) continue;
    if (emoji.name) {
      map[native] = emoji.name.toLowerCase();
    }
  }

  return map;
};

const buildEmojiSkinMaps = () => {
  const optionsByBase: Record<string, string[]> = {};
  const variantToBase: Record<string, string> = {};

  for (const emoji of Object.values(dataset.emojis || {})) {
    const skins = (emoji.skins || [])
      .map((skin) => skin?.native)
      .filter((native): native is string => Boolean(native));
    if (!skins.length) continue;

    const uniqueSkins = Array.from(new Set(skins));
    const base = uniqueSkins[0];
    const baseKey = normalizeEmojiLookupKey(base);

    optionsByBase[baseKey] = uniqueSkins;

    uniqueSkins.forEach((variant) => {
      const variantKey = normalizeEmojiLookupKey(variant);
      variantToBase[variantKey] = baseKey;
    });
  }

  return { optionsByBase, variantToBase };
};

const buildEmojiVersionMap = (): Record<string, number> => {
  const map: Record<string, number> = {};
  for (const emoji of Object.values(dataset.emojis || {})) {
    const native = emoji.skins?.[0]?.native;
    if (!native) continue;
    if ((emoji as Record<string, unknown>).version != null) {
      map[native] = (emoji as Record<string, unknown>).version as number;
    }
  }
  return map;
};

export const EMOJI_CATEGORIES = buildEmojiCategories();
export const EMOJI_VERSION_MAP = buildEmojiVersionMap();

const BASE_EMOJI_NAMES = buildEmojiNames();
const BASE_EMOJI_SKIN_MAPS = buildEmojiSkinMaps();

export function getEmojiDisplayName(emoji: string) {
  const key = normalizeEmojiLookupKey(emoji);
  return (
    BASE_EMOJI_NAMES[BASE_EMOJI_SKIN_MAPS.variantToBase[key] || key] ||
    BASE_EMOJI_NAMES[emoji] ||
    emoji
  );
}
export const EMOJI_SKIN_TONE_OPTIONS: Array<{
  value: EmojiSkinTone;
  label: string;
  preview: string;
}> = [
  { value: 0, label: "Standard", preview: "👍" },
  { value: 1, label: "Light", preview: "👍🏻" },
  { value: 2, label: "Medium-light", preview: "👍🏼" },
  { value: 3, label: "Medium", preview: "👍🏽" },
  { value: 4, label: "Medium-dark", preview: "👍🏾" },
  { value: 5, label: "Dark", preview: "👍🏿" },
];

export function emojiSupportsSkinTone(emoji: string): boolean {
  const key = normalizeEmojiLookupKey(emoji);
  const baseKey = BASE_EMOJI_SKIN_MAPS.variantToBase[key] || key;
  const options = BASE_EMOJI_SKIN_MAPS.optionsByBase[baseKey];
  return Array.isArray(options) && options.length > 1;
}

export function applyEmojiSkinTone(emoji: string, tone: EmojiSkinTone): string {
  const key = normalizeEmojiLookupKey(emoji);
  const baseKey = BASE_EMOJI_SKIN_MAPS.variantToBase[key] || key;
  const options = BASE_EMOJI_SKIN_MAPS.optionsByBase[baseKey];

  if (!options || options.length <= 1) return emoji;
  if (tone === 0) return options[0] || emoji;
  return options[tone] || options[0] || emoji;
}

export const DEFAULT_RECENT_EMOJIS = ["😁", "👍", "✅", "❤️", "🎉", "🔥", "💯"];

export const EMOJI_CATEGORY_TABS = [
  { id: "smileys", icon: "😊", title: "People" },
  { id: "animals", icon: "🐶", title: "Animals" },
  { id: "food", icon: "🍕", title: "Food" },
  { id: "activities", icon: "⚽", title: "Activities" },
  { id: "travel", icon: "✈️", title: "Travel" },
  { id: "objects", icon: "💡", title: "Objects" },
  { id: "symbols", icon: "❤️", title: "Symbols" },
  { id: "flags", icon: "🏁", title: "Flags" },
];
