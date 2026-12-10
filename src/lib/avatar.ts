// Guest avatar: chosen at check-in and used for the guest's 3D figure in the cabin.
import type { Title } from "./names";

export const HAIR_STYLES = [
  { id: "short", label: "Short" },
  { id: "sidepart", label: "Side part" },
  { id: "long", label: "Long" },
  { id: "bun", label: "Bun" },
  { id: "ponytail", label: "Ponytail" },
  { id: "curly", label: "Curly" },
  { id: "bald", label: "Bald" },
] as const;

/** Natural colours first, then special ones. "grad:" entries are multi-colour (ombré) hair. */
export const HAIR_COLORS = [
  "#16110f", "#3b2618", "#6e4527", "#c99a55", "#8f3a1d", "#a9a9a9",
  // special
  "#e07aa8", "#2f6fe0", "#8a4fd8", "#1fb58f", "#eef0f6", "#ff7a2f", "#e0245e",
  "grad:#ff5fa2,#a55cff,#3fa9ff",
  "grad:#ff4b4b,#ffb830,#3ddc84,#3fa9ff,#a55cff",
];
export const NATURAL_HAIR = 6;
/** CSS background for a hair colour swatch */
export const hairSwatch = (c: string) => (c.startsWith("grad:") ? `linear-gradient(135deg,${c.slice(5)})` : c);
export const SKIN_TONES = ["#f6d7bd", "#eec19c", "#dca47d", "#c68a62", "#a56b48", "#7a4a2f"];

export const OUTFITS = [
  { id: "suit", label: "Suit" },
  { id: "blazer", label: "Blazer" },
  { id: "dress", label: "Dress" },
  { id: "aodai", label: "Áo dài" },
  { id: "shirt", label: "Shirt" },
] as const;

export const OUTFIT_COLORS = ["#1f2a44", "#2b2b2e", "#5b6670", "#7a1f3d", "#b0303f", "#c9a24b", "#2f6d6a", "#e6e0d4", "#6c4f9c", "#e98aa9"];

export const SHOES = [
  { id: "shoes", label: "Shoes" },
  { id: "heels", label: "Heels" },
  { id: "sneakers", label: "Sneakers" },
] as const;

export const SHOE_COLORS = ["#d0121b", "#151515", "#e2c3a4", "#f6f6f4", "#d4a640", "#1f2a44", "#e86aa6", "#2f9e8f"];

export const HATS = [
  { id: "none", label: "No hat" },
  { id: "nonla", label: "Nón lá" },
  { id: "fedora", label: "Fedora" },
  { id: "cap", label: "Cap" },
  { id: "beret", label: "Beret" },
  { id: "santa", label: "Santa hat" },
  { id: "party", label: "Party hat" },
] as const;

export const BEARDS = [
  { id: "none", label: "None" },
  { id: "stubble", label: "Stubble" },
  { id: "mustache", label: "Moustache" },
  { id: "handlebar", label: "Handlebar" },
  { id: "goatee", label: "Goatee" },
  { id: "full", label: "Full beard" },
] as const;

export const FACES = [
  { id: "happy", label: "Happy", emoji: "😊" },
  { id: "neutral", label: "Neutral", emoji: "😐" },
  { id: "laughing", label: "Laughing", emoji: "😆" },
  { id: "shocked", label: "Panicked", emoji: "😱" },
  { id: "crying", label: "Crying", emoji: "😭" },
  { id: "wink", label: "Wink", emoji: "😉" },
  { id: "love", label: "In love", emoji: "😍" },
  { id: "cool", label: "Cool", emoji: "😎" },
  { id: "sleepy", label: "Sleepy", emoji: "😴" },
  { id: "starstruck", label: "Star-struck", emoji: "🤩" },
] as const;

export type HairStyle = (typeof HAIR_STYLES)[number]["id"];
export type Outfit = (typeof OUTFITS)[number]["id"];
export type Shoes = (typeof SHOES)[number]["id"];
export type Face = (typeof FACES)[number]["id"];
export type Hat = (typeof HATS)[number]["id"];
export type Beard = (typeof BEARDS)[number]["id"];

export type Avatar = {
  hair: HairStyle;
  hairColor: number;
  skin: number;
  outfit: Outfit;
  color: number;
  shoes: Shoes;
  shoeColor: number;
  hat: Hat;
  beard: Beard;
  face: Face;
};

export function defaultAvatar(title: Title): Avatar {
  return title === "Ms"
    ? { hair: "long", hairColor: 0, skin: 1, outfit: "dress", color: 4, shoes: "heels", shoeColor: 0, hat: "none", beard: "none", face: "happy" }
    : { hair: "short", hairColor: 0, skin: 1, outfit: "suit", color: 0, shoes: "shoes", shoeColor: 1, hat: "none", beard: "none", face: "happy" };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Random avatar. With a seed it is deterministic (used for guests who have no avatar saved). */
export function randomAvatar(title: Title, seed?: string): Avatar {
  let h = seed ? hash(seed) : Math.floor(Math.random() * 2 ** 32);
  const next = (n: number) => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return (h >>> 0) % n;
  };
  const pick = <T,>(a: readonly T[]) => a[next(a.length)];
  const male = title === "Mr";
  const hair: HairStyle = male ? pick(["short", "short", "short", "curly", "bald"] as const) : pick(["long", "long", "bun", "ponytail", "curly", "short"] as const);
  const outfit: Outfit = male ? pick(["suit", "suit", "shirt"] as const) : pick(["dress", "blazer", "aodai", "dress"] as const);
  const shoes: Shoes = male ? pick(["shoes", "shoes", "sneakers"] as const) : pick(["heels", "heels", "shoes", "sneakers"] as const);
  return {
    hair,
    hairColor: pick([0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 14]),
    skin: next(SKIN_TONES.length),
    outfit,
    color: next(OUTFIT_COLORS.length),
    shoes,
    shoeColor: shoes === "shoes" ? pick([1, 1, 1, 5]) : shoes === "heels" ? pick([0, 0, 1, 2, 4, 6]) : pick([0, 3, 5, 7]),
    hat: pick(["none", "none", "none", "none", "none", "none", "nonla", "fedora", "cap", "beret", "santa", "party"] as const),
    beard: male ? pick(["none", "none", "none", "none", "stubble", "mustache", "handlebar", "goatee", "full"] as const) : "none",
    face: pick(FACES.map((f) => f.id)),
  };
}

const IDS = {
  hair: HAIR_STYLES.map((x) => x.id) as string[],
  outfit: OUTFITS.map((x) => x.id) as string[],
  shoes: SHOES.map((x) => x.id) as string[],
  face: FACES.map((x) => x.id) as string[],
  hat: HATS.map((x) => x.id) as string[],
  beard: BEARDS.map((x) => x.id) as string[],
};

/** Accepts anything (e.g. from the database) and returns a valid avatar. */
export function sanitizeAvatar(a: unknown, title: Title, seed: string): Avatar {
  const base = randomAvatar(title, seed);
  if (!a || typeof a !== "object") return base;
  const o = a as Record<string, unknown>;
  const idx = (v: unknown, n: number, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : d);
  const one = <T extends string>(v: unknown, list: string[], d: T) => (typeof v === "string" && list.includes(v) ? (v as T) : d);
  return {
    hair: one(o.hair, IDS.hair, base.hair),
    hairColor: idx(o.hairColor, HAIR_COLORS.length, base.hairColor),
    skin: idx(o.skin, SKIN_TONES.length, base.skin),
    outfit: one(o.outfit, IDS.outfit, base.outfit),
    color: idx(o.color, OUTFIT_COLORS.length, base.color),
    shoes: one(o.shoes, IDS.shoes, base.shoes),
    shoeColor: idx(o.shoeColor, SHOE_COLORS.length, base.shoeColor),
    hat: one(o.hat, IDS.hat, "none"),
    beard: one(o.beard, IDS.beard, "none"),
    face: one(o.face, IDS.face, base.face),
  };
}
