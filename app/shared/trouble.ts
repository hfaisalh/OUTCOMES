/**
 * trouble.ts
 *
 * What it does: tells a person, in one line at the top of the screen, when the product cannot do its job for a reason outside the page they are on (DECISIONS 543): the connection is gone, the server could not be reached, or the page itself has broken.
 * Who calls it: app/main.ts, once (installTrouble). Depends on: nothing but the browser. The decision of what to say is pure and tested.
 * Data flow: the browser's own signals (offline, online, an error, a failed request nobody handled) -> troubleOf -> one bar on the page, outside the shell so a redraw does not remove it.
 *
 * Rules:
 * - Rule: say what happened and what to do, in plain words. Never show the error's own text: it means nothing to the person and may hold an address or a name.
 * - Rule: one bar, one message. A broken page outranks a lost connection, because reloading is the only way on.
 * - Rule: nothing is said about errors that are not the product's own (a browser extension, a script from another site) or that mean nothing to a person (a resize notice the browser raises by itself).
 * - Rule: a person can close the message about a broken page or an unreachable server and carry on, in case what broke does not matter to what they are doing. The offline message goes by itself when the connection is back.
 * - Rule: the bar is read out politely by a screen reader and never takes focus.
 */

// --- What to say ---
export type Trouble = "" | "offline" | "unreachable" | "broken";

export const TROUBLE_WORDS: Record<Exclude<Trouble, "">, string> = {
  offline: "You are offline. Nothing can be saved until the connection is back.",
  unreachable: "The server could not be reached. Check your connection, then try again.",
  broken: "Something went wrong on this page. What you saved is safe. Reload the page to carry on.",
};

export interface Signal {
  kind: "offline" | "online" | "error" | "rejection";
  message?: string; // the error's own words, used only to tell the kinds apart, never shown
  ours?: boolean; // an error from the product's own files (same address as the page)
}

const NETWORK = /failed to fetch|networkerror|load failed|network request failed|err_internet|err_network/i;
const NOISE = /resizeobserver loop|script error\.?$|aborterror|the user aborted|^cancell?ed$/i;

/** What the bar should say after this signal, given what it says now. Pure. */
export function troubleOf(now: Trouble, s: Signal): Trouble {
  if (now === "broken") return "broken"; // only a reload clears a broken page
  if (s.kind === "offline") return "offline";
  if (s.kind === "online") return ""; // back: whatever was said about the connection no longer holds
  const m = s.message ?? "";
  if (NOISE.test(m)) return now;
  if (NETWORK.test(m)) return now === "offline" ? "offline" : "unreachable";
  if (s.kind === "error") return s.ours ? "broken" : now;
  return now; // a refused promise that is not about the network: logged by the browser, not shown
}

// --- The bar ---
let now: Trouble = "";

function show(next: Trouble): void {
  if (next === now) return;
  now = next;
  let bar = document.getElementById("trouble");
  if (next === "") { bar?.remove(); return; }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "trouble";
    bar.setAttribute("role", "status");
    bar.setAttribute("aria-live", "polite");
    document.body.prepend(bar);
  }
  bar.className = `trouble ${next}`;
  // Built from fixed words only, so nothing from an error can reach the page.
  bar.innerHTML = `<span class="trouble-words">${TROUBLE_WORDS[next]}</span>${next === "broken" ? '<button type="button" data-trouble="reload">Reload</button>' : ""}${next === "offline" ? "" : '<button type="button" data-trouble="close" aria-label="Close this message">Close</button>'}`;
}

export function installTrouble(): void {
  if (typeof window === "undefined") return;
  if (navigator.onLine === false) show("offline");
  window.addEventListener("offline", () => show(troubleOf(now, { kind: "offline" })));
  window.addEventListener("online", () => show(troubleOf(now, { kind: "online" })));
  window.addEventListener("error", (e) => {
    const ours = typeof e.filename === "string" && e.filename.startsWith(location.origin) && e.error instanceof Error;
    show(troubleOf(now, { kind: "error", message: e.message, ours }));
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason as { message?: unknown; name?: unknown } | undefined;
    show(troubleOf(now, { kind: "rejection", message: `${typeof r?.name === "string" ? r.name : ""} ${typeof r?.message === "string" ? r.message : ""}` }));
  });
  document.addEventListener("click", (e) => {
    const what = (e.target as HTMLElement).closest?.<HTMLElement>("[data-trouble]")?.dataset["trouble"];
    if (what === "reload") location.reload();
    else if (what === "close") show("");
  });
}
