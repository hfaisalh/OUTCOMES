/**
 * file.test.ts
 *
 * What it does: tests the download and the results upload of the outbox (DECISIONS 352): the fixed columns, the empty email, correct escaping, the guard against a cell running as a formula, the two modes and two formats, and the round trip of export, upload results and statuses. Invented data only.
 * Who calls it: vitest. Depends on: file.ts, results.ts, outbox.ts, build.ts and fixture.ts.
 */
import { describe, expect, it } from "vitest";
import { parseCsv } from "../01-data-mapping/csv";
import { buildInstructions } from "./build";
import { BASE_COLUMNS, columnsFor, csvCell, exportFile } from "./file";
import { FULL_LIBRARY, NOW, world } from "./fixture";
import { addInstructions, markExported } from "./outbox";
import { applyResults, parseResults } from "./results";
import { emptyOutbox, type Instruction } from "./types";

const built = (): Instruction[] => buildInstructions(world({ behind: { "sub:601": 3 } }), []).fresh;
const rows = built();
const csv = (mode: "fields" | "ready" = "fields", list = rows) => exportFile({ rows: list, format: "csv", mode, library: FULL_LIBRARY.records, at: NOW });

describe("the CSV", () => {
  it("starts with a byte order mark, has the fixed columns in order, and one row for each message", () => {
    const f = csv();
    expect(f.content.charCodeAt(0)).toBe(0xfeff);
    expect(f.filename).toBe("outcomes-communications-2026-11-29-fields.csv");
    const table = parseCsv(f.content.slice(1));
    expect(table[0]!.slice(0, BASE_COLUMNS.length)).toEqual([...BASE_COLUMNS]);
    expect(table[0]).toEqual(columnsFor("fields"));
    expect(table.length - 1).toBe(rows.length);
    expect(table[0]).toContain("if_behind");
    expect(table[0]!.filter((c) => c === "report_link")).toHaveLength(1);
    expect(new Set(table[0]).size).toBe(table[0]!.length); // no column name appears twice
  });

  it("leaves the email empty and gives the condition flags as yes or no", () => {
    const table = parseCsv(csv().content.slice(1));
    const h = table[0]!;
    const reminder = table.find((r) => r[h.indexOf("kind")] === "reminder")!;
    expect(reminder[h.indexOf("email")]).toBe("");
    expect(reminder[h.indexOf("if_behind")]).toBe("yes");
    expect(reminder[h.indexOf("if_has_photo")]).toBe("no");
    expect(reminder[h.indexOf("report_link")]).toMatch(/^https:\/\/reports\.example\.org\/r\//);
  });

  it("escapes commas, quotes and line breaks, and ends each row with a carriage return and line feed", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
    expect(csvCell("plain")).toBe("plain");
    expect(csv().content).toContain("\r\n");
  });

  it("makes a cell that could run as a formula safe", () => {
    for (const bad of ["=1+1", "+44 700", "-2+3", "@SUM(A1)", "\tx", "=HYPERLINK(\"http://x\")"]) expect(csvCell(bad).replace(/^"/, "")[0]).toBe("'");
    const evil = [{ ...rows[0]!, donorName: "=cmd|' /C calc'!A0" }];
    const table = parseCsv(csv("fields", evil).content.slice(1));
    expect(table[1]![table[0]!.indexOf("donor_name")]).toBe("'=cmd|' /C calc'!A0");
  });

  it("ready to send adds the finished html and the plain text, merged and escaped", () => {
    const evil = [{ ...rows[0]!, mergeValues: { ...rows[0]!.mergeValues, supporter: "<b>Mallory</b>" } }];
    const f = csv("ready", evil);
    const table = parseCsv(f.content.slice(1));
    const h = table[0]!;
    expect(h.slice(-2)).toEqual(["html", "plain_text"]);
    expect(table[1]![h.indexOf("html")]).toContain("&lt;b&gt;Mallory&lt;/b&gt;");
    expect(table[1]![h.indexOf("html")]).not.toContain("{{");
    expect(table[1]![h.indexOf("plain_text")]).toContain("<b>Mallory</b>"); // text is text: the escaped name reads as typed
    const plain = parseCsv(csv("ready").content.slice(1));
    expect(plain[1]![plain[0]!.indexOf("plain_text")]).not.toMatch(/<[a-z/]/); // and a normal message has no markup left in it
    expect(f.filename).toContain("-ready.csv");
  });
});

describe("a link that is not complete", () => {
  it("is said in the file's problems when the report page address is not set", () => {
    const open = [{ ...rows[0]!, reportLink: "/r/abc" }];
    expect(exportFile({ rows: open, format: "csv", mode: "fields", library: FULL_LIBRARY.records, at: NOW }).problems[0]).toContain("report page address is not set");
    expect(csv().problems).toEqual([]);
  });
});

describe("the JSON", () => {
  it("has the same data, the values and flags together, and the finished email in ready mode", () => {
    const f = exportFile({ rows, format: "json", mode: "ready", library: FULL_LIBRARY.records, at: NOW });
    const j = JSON.parse(f.content);
    expect(j).toMatchObject({ generated: NOW, mode: "ready", count: rows.length });
    expect(j.instructions[0]).toMatchObject({ instruction_id: rows[0]!.id, email: "" });
    expect(j.instructions[0].merge.supporter).toBe("Sample Supporter A");
    expect(j.instructions[0].flags).toHaveProperty("behind");
    expect(j.instructions[0].html).toContain("Sample Supporter A");
    expect(JSON.parse(exportFile({ rows, format: "json", mode: "fields", library: [], at: NOW }).content).instructions[0]).not.toHaveProperty("html");
  });

  it("says which message has no finished email when its template is gone", () => {
    const f = exportFile({ rows, format: "csv", mode: "ready", library: [], at: NOW });
    expect(f.problems).toHaveLength(rows.length);
    expect(f.problems[0]).toContain("not in your templates");
  });
});

describe("export, then the results file, then the statuses", () => {
  it("round trips: a downloaded row becomes exported, a results file marks it sent or failed, unknown IDs are listed, sent is kept", () => {
    const box = addInstructions(emptyOutbox(), rows, NOW).value;
    const exported = markExported(box, rows.map((i) => i.id), NOW);
    expect(exported.records.every((i) => i.status === "exported")).toBe(true);
    const file = `instruction_id,status,sent_at,note\r\n${rows[0]!.id},sent,2026-11-29 10:30,ok\r\n${rows[1]!.id},failed,,bounced\r\nNOPE,sent,,\r\n${rows[0]!.id},failed,,later\r\n`;
    const parsed = parseResults(file);
    expect(parsed.problems).toEqual([]);
    const r = applyResults(exported, parsed.rows, "2026-11-30T08:00:00.000Z");
    expect(r.unknown).toEqual(["NOPE"]);
    const by = Object.fromEntries(r.value.records.map((i) => [i.id, i]));
    expect(by[rows[0]!.id]).toMatchObject({ status: "sent", statusAt: "2026-11-29T10:30", statusNote: "ok" }); // a later "failed" does not undo sent
    expect(by[rows[1]!.id]).toMatchObject({ status: "failed", statusNote: "bounced", statusAt: "2026-11-30T08:00:00.000Z" });
    expect(r.message).toBe("2 updated, 1 not found in the outbox.");
    const again = applyResults(r.value, [{ id: rows[1]!.id, status: "sent", sentAt: "", note: "retried" }], "2026-12-01T08:00:00.000Z");
    expect(again.value.records.find((i) => i.id === rows[1]!.id)!.status).toBe("sent"); // a failed one can be marked sent later
  });

  it("refuses a file without the two columns and lists a status it does not understand", () => {
    expect(parseResults("id,state\r\n1,sent").problems[0]).toContain("instruction_id");
    const p = parseResults("instruction_id,status\r\nX,delivered\r\nY,SENT");
    expect(p.rows).toEqual([{ id: "Y", status: "sent", sentAt: "", note: "" }]);
    expect(p.problems[0]).toContain("delivered");
  });

  it("reads a results file saved by Excel (with the byte order mark and capital headings)", () => {
    expect(parseResults("﻿Instruction_ID,Status\r\nA,sent\r\n").rows).toHaveLength(1);
  });
});
