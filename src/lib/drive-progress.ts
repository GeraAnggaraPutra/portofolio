/** What a rider keeps between visits: score, rank, stamps and bike paint. Stored only on the device. */
export type Save = { points: number; xp: number; trips: number; stamps: string[]; paint: number };
export const RANKS: { at: number; name: string }[] = [
  { at: 0, name: "Budak Anyar" }, { at: 800, name: "Tukang Ulin" }, { at: 2500, name: "Ojeg Jagoan" }, { at: 6000, name: "Raja Jalanan" }, { at: 12000, name: "Juragan Dago" }, { at: 25000, name: "Legenda Bandung" },
];
/** One paint is unlocked per rank. */
export const PAINTS: [name: string, hex: string][] = [["Hideung", "#24272b"], ["Biru Persib", "#3f8cff"], ["Beureum", "#ff4b3a"], ["Héjo", "#46d07f"], ["Emas", "#ffc53d"], ["Wungu", "#b98cff"]];
export const rankOf = (xp: number) => { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1].at) i++; return i; };
/** Time allowed for a full-star trip of `metres`, in seconds. */
export const parTime = (metres: number) => 15 + metres / 7;
export function fare(metres: number, seconds: number, combo: number) {
  const late = seconds / parTime(metres), stars = late <= 1 ? 3 : late <= 1.5 ? 2 : 1;
  return { stars, gain: Math.round((60 + metres * 0.12) * (0.4 + stars * 0.2) * (1 + (Math.min(combo, 5) - 1) * 0.25)) };
}
const KEY = "drive-save", FRESH: Save = { points: 0, xp: 0, trips: 0, stamps: [], paint: 0 };
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
export function parseSave(raw: string | null): Save {
  try {
    const v = JSON.parse(raw ?? "") as Partial<Save>, xp = count(v.xp);
    return { points: count(v.points), xp, trips: count(v.trips), stamps: Array.isArray(v.stamps) ? [...new Set(v.stamps.filter((s): s is string => typeof s === "string"))] : [], paint: Math.min(count(v.paint), rankOf(xp)) };
  } catch { return { ...FRESH, stamps: [] }; }
}
export const loadSave = () => { try { return parseSave(localStorage.getItem(KEY)); } catch { return parseSave(null); } };
export const storeSave = (s: Save) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: progress lasts for this ride */ } };
