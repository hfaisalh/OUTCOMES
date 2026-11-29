/**
 * outbox.ts
 *
 * What it does: the instructions an organisation has (DECISIONS 352) and the requests that change them: add what was built (never twice), mark some as sent or failed, remove a queued one, and set where the report page and giving page live. It also keeps the outbox to its cap.
 * Who calls it: the server (modules/00-platform/outcomes/outbox.ts), the demo (app/communications/communications-demo.ts), upload.ts and the tests. Depends on: types.ts. Pure: no database, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the saved Outbox and a request in; the new Outbox, or an error in plain words, out.
 *
 * Rules:
 * - Rule: adding is idempotent. An instruction whose ID is already there is left exactly as it is, so a status is never overwritten by building again.
 * - Rule: only a queued instruction can be removed. One that was exported, sent or failed is a record of what happened and stays.
 * - Rule: a status changes only one way a person can see: queued to exported to sent or failed, and a failed one can be marked sent. Marking something already sent changes nothing.
 * - Rule: the outbox keeps the latest 5000. When it is over, instructions that were sent more than 12 months ago go first, then the oldest sent, so a queued or failed one is never dropped to make room.
 */

import { emptyOutbox, MAX_RECORDS, type Instruction, type Outbox, type Settings, type Status } from "./types.js";

export type Result = { value: Outbox; message: string; changed: number } | { error: string };
const DAY = 86_400_000;

// --- The cap ---
export function capOutbox(records: Instruction[], nowIso: string): Instruction[] {
  if (records.length <= MAX_RECORDS) return records;
  const old = (i: Instruction): boolean => i.status === "sent" && Date.parse(nowIso) - Date.parse(i.statusAt) > 365 * DAY;
  const droppable = [...records].filter((i) => i.status === "sent").sort((x, y) => Number(old(y)) - Number(old(x)) || x.statusAt.localeCompare(y.statusAt));
  const drop = new Set(droppable.slice(0, records.length - MAX_RECORDS).map((i) => i.id));
  return records.filter((i) => !drop.has(i.id));
}

// --- Adding what was built ---
export function addInstructions(box: Outbox, fresh: Instruction[], nowIso: string): { value: Outbox; added: number } {
  const have = new Set(box.records.map((i) => i.id));
  const add = fresh.filter((i, n) => !have.has(i.id) && fresh.findIndex((x) => x.id === i.id) === n);
  return { value: { ...box, records: capOutbox([...box.records, ...add], nowIso) }, added: add.length };
}

// --- Changing a status ---
export function markStatus(box: Outbox, ids: string[], status: Status, at: string, note = ""): { value: Outbox; changed: number; unknown: string[] } {
  const want = new Set(ids);
  const known = new Set(box.records.map((i) => i.id));
  let changed = 0;
  const records = box.records.map((i) => {
    if (!want.has(i.id) || i.status === status || (i.status === "sent" && status !== "sent")) return i;
    if (status === "queued") return i;
    changed++;
    return { ...i, status, statusAt: at, statusNote: note === "" ? i.statusNote : note.slice(0, 300) };
  });
  return { value: { ...box, records }, changed, unknown: ids.filter((id) => !known.has(id)) };
}

// Rows that were downloaded: a queued one becomes exported. One already exported, sent or failed keeps its status.
export function markExported(box: Outbox, ids: string[], at: string): Outbox {
  const want = new Set(ids);
  return { ...box, records: box.records.map((i) => (want.has(i.id) && i.status === "queued" ? { ...i, status: "exported", statusAt: at } : i)) };
}

// --- The requests that need nothing but the outbox ---
const text = (b: Record<string, unknown>, k: string): string => (typeof b[k] === "string" ? (b[k] as string) : "");
const idsOf = (b: Record<string, unknown>): string[] => (Array.isArray(b["ids"]) ? (b["ids"] as unknown[]).filter((x): x is string => typeof x === "string") : []);
const web = (s: string): string => s.trim();

export function applyOutboxAction(box: Outbox, body: Record<string, unknown>, at: string): Result | null {
  const action = text(body, "action");
  if (action === "obx-mark") {
    const status = text(body, "status");
    if (status !== "sent" && status !== "failed") return { error: "A message can be marked sent or failed." };
    const ids = idsOf(body);
    if (ids.length === 0) return { error: "Choose at least one message." };
    const r = markStatus(box, ids, status, at, text(body, "note"));
    return { value: r.value, changed: r.changed, message: r.changed === 0 ? "Nothing changed." : `${r.changed} marked ${status}.` };
  }
  if (action === "obx-remove") {
    const ids = idsOf(body);
    const gone = box.records.filter((i) => ids.includes(i.id) && i.status === "queued");
    if (gone.length === 0) return { error: "Only a queued message can be removed. One that was exported, sent or failed is kept as a record." };
    const drop = new Set(gone.map((i) => i.id));
    return { value: { ...box, records: box.records.filter((i) => !drop.has(i.id)) }, changed: gone.length, message: `${gone.length} removed.` };
  }
  if (action === "obx-settings") {
    const asked = text(body, "protection");
    const s: Settings = { baseUrl: web(text(body, "baseUrl")), givingUrl: web(text(body, "givingUrl")), organisation: text(body, "organisation").trim().slice(0, 120), protection: asked === "password" || asked === "code" ? asked : box.settings.protection ?? "code", keepDonorEmail: typeof body["keepDonorEmail"] === "boolean" ? (body["keepDonorEmail"] as boolean) : box.settings.keepDonorEmail === true };
    for (const [label, u] of [["The report page address", s.baseUrl], ["The giving page address", s.givingUrl]] as const) if (u !== "" && !/^https:\/\/[^\s"'<>]+$/i.test(u)) return { error: `${label} must start with https:// and hold no spaces.` };
    return { value: { ...box, settings: s }, changed: 1, message: "Saved." };
  }
  return null;
}

export { emptyOutbox };
