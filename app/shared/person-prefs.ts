/**
 * person-prefs.ts
 *
 * What it does: remembers how each person likes their lists (DECISIONS 494): which columns are hidden, how each list is sorted, how wide each column
 * was dragged, and whether rows are compact or comfortable. A list opens the way that person left it.
 * Who calls it: app/draw/draw.ts calls `syncPrefs` after every draw; the account menu shows `densityOf()`; app/shared/col-resize.ts reads and writes widths.
 * Depends on: the screen state (the list tools) and the browser's own store.
 * Data flow: on the first draw for a person, what was kept is put into the list tools. After that, any change is written back.
 *
 * Rules:
 * - Rule: kept for each person in each organisation, in this browser. Two people who share a computer do not share each other's choices. It does not yet follow a person to another computer (roadmap UP11).
 * - Rule: only how a list looks is kept. Never a filter: a list that opens with rows silently hidden would mislead.
 * - Rule: a blocked or full store is not an error. The lists simply open in the usual way.
 */

export type Density = "comfortable" | "compact";
export interface PersonPrefs { density: Density; hidden: Record<string, number[]>; sort: Record<string, { col: number; dir: "asc" | "desc" } | undefined>; widths: Record<string, Record<string, number>> }
type Tools = { sort: PersonPrefs["sort"]; hidden: PersonPrefs["hidden"] };
type Who = { org?: string; email?: string; name?: string } | null | undefined;

const blank = (): PersonPrefs => ({ density: "comfortable", hidden: {}, sort: {}, widths: {} });
let prefs = blank(), loadedFor = "", lastSaved = "";

// --- The store ---
const store = (): Storage | undefined => { try { return (globalThis as { localStorage?: Storage }).localStorage; } catch { return undefined; } };
export const prefsKey = (who: Who): string => `outcomes.prefs.${who?.org ?? "demo"}.${(who?.email ?? who?.name ?? "demo").toLowerCase()}`;
/** What is kept, made safe: anything unexpected in the store gives the usual settings. */
export function readPrefs(raw: string | null | undefined): PersonPrefs {
  try {
    const p = JSON.parse(raw ?? "") as Partial<PersonPrefs>;
    const obj = (x: unknown): boolean => typeof x === "object" && x !== null && !Array.isArray(x);
    return { density: p.density === "compact" ? "compact" : "comfortable", hidden: obj(p.hidden) ? (p.hidden as PersonPrefs["hidden"]) : {}, sort: obj(p.sort) ? (p.sort as PersonPrefs["sort"]) : {}, widths: obj(p.widths) ? (p.widths as PersonPrefs["widths"]) : {} };
  } catch { return blank(); }
}
const write = (): void => {
  const text = JSON.stringify(prefs);
  if (text === lastSaved) return;
  lastSaved = text;
  try { store()?.setItem(loadedFor, text); } catch { /* not kept this time */ }
};
const applyDensity = (): void => { (globalThis as { document?: Document }).document?.documentElement?.setAttribute?.("data-density", prefs.density); };

// --- Called after every draw ---
export function syncPrefs(who: Who, tools: Tools): void {
  const key = prefsKey(who);
  if (key !== loadedFor) {
    // A person has just signed in (or changed organisation): their lists open as they left them.
    loadedFor = key;
    prefs = readPrefs(store()?.getItem(key));
    lastSaved = JSON.stringify(prefs);
    tools.hidden = { ...prefs.hidden };
    tools.sort = { ...prefs.sort };
    applyDensity();
    return;
  }
  prefs = { ...prefs, hidden: tools.hidden, sort: tools.sort };
  write();
}

// --- Rows compact or comfortable ---
export const densityOf = (): Density => prefs.density;
export function setDensity(d: Density): void { prefs = { ...prefs, density: d }; applyDensity(); write(); }

// --- Column widths ---
export const widthsOf = (list: string): Record<string, number> => prefs.widths[list] ?? {};
export function setWidth(list: string, col: number, px: number | null): void {
  const mine = { ...(prefs.widths[list] ?? {}) };
  if (px === null) delete mine[String(col)]; else mine[String(col)] = Math.round(px);
  prefs = { ...prefs, widths: { ...prefs.widths, [list]: mine } };
  write();
}

/** The account menu's "Compact rows" item. `redraw` draws the page again so the tick shows. */
export function installDensity(redraw: () => void): void {
  const doc = (globalThis as { document?: Document }).document;
  doc?.addEventListener?.("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-set-density]") as HTMLElement | null; // not data-density: the page itself carries that one
    if (!b) return;
    setDensity(b.dataset["setDensity"] === "compact" ? "compact" : "comfortable");
    redraw();
  });
}
