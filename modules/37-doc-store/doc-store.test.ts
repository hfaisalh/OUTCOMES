/** doc-store.test.ts: the document store's settings, filing rules and the Google test (decision 520), with an invented key and a pretend Google. Doubles as an example. */
import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ALLOWED_ENDINGS, fileName, folderPath, safeName, TOP_FOLDERS, uploadRefusal } from "./filing";
import { accountOf, readKey, testGoogleDrive } from "./google-drive";
import { cleanDocStore, emptyDocStore, idFrom } from "./settings";

describe("the settings", () => {
  it("takes an ID, or the address pasted from the browser", () => {
    expect(idFrom("https://drive.google.com/drive/folders/0ABcdEFghIJkLMNop")).toBe("0ABcdEFghIJkLMNop");
    expect(idFrom("https://drive.google.com/drive/u/0/folders/1xyzXYZ_abc-123")).toBe("1xyzXYZ_abc-123");
    expect(idFrom("  0ABcdEFghIJkLMNop ")).toBe("0ABcdEFghIJkLMNop");
  });
  it("keeps only the NAME of the host setting, which must start with DOC_STORE", () => {
    const ok = cleanDocStore({ driveId: "0ABcdEFghIJkLMNop", enabled: true }, emptyDocStore());
    expect(ok).toEqual({ value: { enabled: true, kind: "google-drive", driveId: "0ABcdEFghIJkLMNop", folderId: "", secretName: "DOC_STORE_KEY" } });
    expect(cleanDocStore({ secretName: "DATABASE_URL" }, emptyDocStore())).toHaveProperty("error");
    expect(cleanDocStore({ enabled: true }, emptyDocStore())).toEqual({ error: "Give the shared drive before switching the document store on." });
    expect(cleanDocStore({ kind: "a-shoebox" }, emptyDocStore())).toEqual({ error: "That kind of document store is not known." });
  });
});

describe("filing", () => {
  it("puts each document in one known place under the master folder", () => {
    expect(TOP_FOLDERS).toEqual(["Our organisation", "Partners", "Funders", "Other organisations"]);
    expect(folderPath("own", "", "Policies")).toEqual(["Our organisation", "Policies"]);
    expect(folderPath("partner", "Sample Field Partner", "Due diligence received")).toEqual(["Partners", "Sample Field Partner", "Due diligence received"]);
    expect(folderPath("funder", "Sample / Funder: Ltd", "MoU", true)).toEqual(["Funders", "Sample Funder Ltd", "MoU", "Superseded"]);
    expect(folderPath("own", "", "Identity (restricted)")).toEqual(["Our organisation", "Identity (restricted)"]);
  });
  it("names a file by what it is, its version and its date, never by what the computer called it", () => {
    expect(fileName("Registration certificate", 2, "2026-03-01", "scan0001 FINAL(3).PDF")).toBe("Registration certificate v2 2026-03-01.pdf");
    expect(fileName("Safeguarding policy (children and adults at risk)", 1, "", "policy.docx")).toBe("Safeguarding policy (children and adults at risk) v1.docx");
    expect(safeName('..a/b\\c:d*e?"f<g>h|  ')).toBe("a b c d e f g h");
  });
  it("takes papers and scans only, up to 25 MB", () => {
    expect(uploadRefusal("accounts.pdf", 1000)).toBe("");
    expect(uploadRefusal("virus.exe", 1000)).toContain("not taken (.exe)");
    expect(uploadRefusal("big.pdf", 26 * 1024 * 1024)).toContain("larger than 25 MB");
    expect(uploadRefusal("empty.pdf", 0)).toBe("The file is empty.");
    expect(ALLOWED_ENDINGS).toContain(".pdf");
  });
});

// A pretend Google: an invented key signs in, and the drive and folder answer as asked.
const KEY = JSON.stringify({ client_email: "outcomes-store@sample-project.example", private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }) });
const google = (drive: { status: number; body?: unknown }, folder?: { status: number; body?: unknown }) => {
  const calls: string[] = [];
  const fetch = async (url: string, init?: { headers?: Record<string, string>; body?: string }) => {
    calls.push(url.includes("/token") ? "token" : url.includes("/drives/") ? "drive" : "folder");
    const answer = url.includes("/token") ? { status: 200, body: { access_token: "pretend-token" } } : url.includes("/drives/") ? drive : folder ?? { status: 404 };
    if (!url.includes("/token")) expect(init?.headers?.["authorization"]).toBe("Bearer pretend-token");
    return { ok: answer.status === 200, status: answer.status, json: async () => answer.body ?? {} };
  };
  return { fetch, calls };
};
const S = { ...emptyDocStore(), driveId: "0ABcdEFghIJkLMNop" };
const DRIVE = { status: 200, body: { id: S.driveId, name: "OUTCOMES documents", capabilities: { canAddChildren: true } } };

describe("testing the Google Drive connection", () => {
  it("reads the key only if it is a service account's key, and gives its address", () => {
    expect(readKey("not json")).toBeNull();
    expect(readKey(JSON.stringify({ client_email: "x" }))).toBeNull();
    expect(accountOf(KEY)).toBe("outcomes-store@sample-project.example");
  });
  it("says in words what is wrong: no key, drive not shared, cannot add files", async () => {
    expect(await testGoogleDrive(S, undefined, google(DRIVE).fetch, 1)).toMatchObject({ ok: false, message: expect.stringContaining("not on the host under the name DOC_STORE_KEY") });
    expect((await testGoogleDrive(S, KEY, google({ status: 404 }).fetch, 1)).message).toContain("Add that address to the shared drive as a Content manager");
    expect((await testGoogleDrive(S, KEY, google({ status: 200, body: { name: "D", capabilities: { canAddChildren: false } } }).fetch, 1)).message).toContain("cannot add files");
  });
  it("connects to the top of the drive, or to a master folder that is a folder, in that drive, and not in the bin", async () => {
    expect(await testGoogleDrive(S, KEY, google(DRIVE).fetch, 1)).toEqual({ ok: true, message: 'Connected. Documents will be filed at the top of the shared drive "OUTCOMES documents".', drive: "OUTCOMES documents" });
    const withFolder = { ...S, folderId: "1xyzXYZ_abc-123" };
    const folder = (over: Record<string, unknown>) => ({ status: 200, body: { name: "Master", mimeType: "application/vnd.google-apps.folder", driveId: S.driveId, trashed: false, capabilities: { canAddChildren: true }, ...over } });
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({})).fetch, 1)).message).toBe('Connected. Documents will be filed in "Master" in the shared drive "OUTCOMES documents".');
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({ trashed: true })).fetch, 1)).message).toContain("in the bin");
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({ driveId: "another" })).fetch, 1)).message).toContain("not inside that shared drive");
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({ mimeType: "application/pdf" })).fetch, 1)).message).toContain("a file, not a folder");
  });
  it("never puts the key or the token in what it says", async () => {
    const r = await testGoogleDrive(S, KEY, google({ status: 500 }).fetch, 1);
    expect(JSON.stringify(r)).not.toMatch(/PRIVATE KEY|pretend-token/);
  });
});
