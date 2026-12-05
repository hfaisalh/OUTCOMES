/** doc-store.test.ts: the document store's settings, filing rules and the Google test (decision 520), with an invented key and a pretend Google. Doubles as an example. */
import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ALLOWED_ENDINGS, evidenceName, fileName, folderPath, projectPath, safeName, TOP_FOLDERS, uploadRefusal } from "./filing";
import { accountOf, readKey, testGoogleDrive } from "./google-drive";
import { fileInGoogleDrive } from "./google-drive-files";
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
    expect(TOP_FOLDERS).toEqual(["Our organisation", "Partners", "Funders", "Other organisations", "Projects"]);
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
const DRIVE = { status: 200, body: { id: S.driveId, name: "AMAL Platform documents", capabilities: { canAddChildren: true } } };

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
    expect(await testGoogleDrive(S, KEY, google(DRIVE).fetch, 1)).toEqual({ ok: true, message: 'Connected. Documents will be filed at the top of the shared drive "AMAL Platform documents".', drive: "AMAL Platform documents" });
    const withFolder = { ...S, folderId: "1xyzXYZ_abc-123" };
    const folder = (over: Record<string, unknown>) => ({ status: 200, body: { name: "Master", mimeType: "application/vnd.google-apps.folder", driveId: S.driveId, trashed: false, capabilities: { canAddChildren: true }, ...over } });
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({})).fetch, 1)).message).toBe('Connected. Documents will be filed in "Master" in the shared drive "AMAL Platform documents".');
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({ trashed: true })).fetch, 1)).message).toContain("in the bin");
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({ driveId: "another" })).fetch, 1)).message).toContain("not inside that shared drive");
    expect((await testGoogleDrive(withFolder, KEY, google(DRIVE, folder({ mimeType: "application/pdf" })).fetch, 1)).message).toContain("a file, not a folder");
  });
  it("never puts the key or the token in what it says", async () => {
    const r = await testGoogleDrive(S, KEY, google({ status: 500 }).fetch, 1);
    expect(JSON.stringify(r)).not.toMatch(/PRIVATE KEY|pretend-token/);
  });
});

// A pretend drive that remembers its folders and files, to follow one upload through.
function pretendDrive() {
  const folders = new Map<string, string>(); // "parent/name" -> id
  const files: { id: string; name: string; parents: string[]; body: string }[] = [];
  const moves: string[] = [];
  let n = 0;
  const fetch = async (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    if (url.includes("/token")) return ok({ access_token: "pretend-token" });
    const u = new URL(url);
    if (u.pathname.endsWith("/upload/drive/v3/files")) { const meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n--/s.exec(init?.body ?? "")?.[1] ?? "{}") as { name: string; parents: string[] }; const id = `file${++n}`; files.push({ id, name: meta.name, parents: meta.parents, body: init?.body ?? "" }); return ok({ id, name: meta.name, webViewLink: `https://drive.example.org/file/${id}` }); }
    if (u.pathname.endsWith("/files") && init?.method === "POST") { const b = JSON.parse(init.body ?? "{}") as { name: string; parents: string[] }; const id = `folder${++n}`; folders.set(`${b.parents[0]}/${b.name}`, id); return ok({ id }); }
    if (u.pathname.endsWith("/files")) { const q = u.searchParams.get("q") ?? ""; const name = /name = '(.*?)' and/.exec(q)?.[1] ?? "", parent = /'([^']+)' in parents/.exec(q)?.[1] ?? ""; const id = folders.get(`${parent}/${name}`); return ok({ files: id ? [{ id }] : [] }); }
    if (init?.method === "PATCH") { moves.push(`${u.pathname.split("/").pop()} -> ${u.searchParams.get("addParents")}`); return ok({}); }
    const id = u.pathname.split("/").pop() ?? ""; const f = files.find((x) => x.id === id);
    return f ? ok({ parents: f.parents }) : { ok: false, status: 404, json: async () => ({}) };
  };
  return { fetch, folders, files, moves };
}

describe("filing a document in the store (decision 521)", () => {
  const doc = { path: folderPath("own", "", "Documents"), name: fileName("Registration certificate", 1, "2026-03-01", "scan.pdf"), mime: "application/pdf", base64: "SGVsbG8=" };
  it("makes the folders once, uploads under AMAL Platform' own name, and gives back the file's ID and link", async () => {
    const drive = pretendDrive();
    const first = await fileInGoogleDrive(S, KEY, drive.fetch, 1, doc);
    expect(first).toEqual({ value: { id: "file3", link: "https://drive.example.org/file/file3", name: "Registration certificate v1 2026-03-01.pdf" } });
    expect([...drive.folders.keys()]).toEqual([`${S.driveId}/Our organisation`, "folder1/Documents"]);
    await fileInGoogleDrive(S, KEY, drive.fetch, 2, { ...doc, name: "Finance policy v1.pdf" });
    expect(drive.folders.size).toBe(2); // the same folders are found, not made again
    expect(drive.files[0]?.body).toContain("content-transfer-encoding: base64");
  });
  it("moves the version it replaces into Superseded, and never deletes it", async () => {
    const drive = pretendDrive();
    const v1 = await fileInGoogleDrive(S, KEY, drive.fetch, 1, doc);
    const id = "value" in v1 ? v1.value.id : "";
    await fileInGoogleDrive(S, KEY, drive.fetch, 2, { ...doc, name: fileName("Registration certificate", 2, "2027-03-01", "new.pdf"), replaces: id });
    expect(drive.folders.has("folder2/Superseded")).toBe(true);
    expect(drive.moves).toEqual([`${id} -> ${drive.folders.get("folder2/Superseded")}`]);
    expect(drive.files).toHaveLength(2);
  });
  it("says in words when the key is missing, and never shows it", async () => {
    expect(await fileInGoogleDrive(S, undefined, pretendDrive().fetch, 1, doc)).toEqual({ error: "The document store's key is not on the host. Set it up under Data, Document store." });
  });
});

describe("a project's evidence (DECISIONS 533)", () => {
  it("is filed in the project's own Evidence folder, whatever the project is called", () => {
    expect(projectPath("Winter appeal 2027")).toEqual(["Projects", "Winter appeal 2027", "Evidence"]);
    expect(projectPath("Wells: north/east")).toEqual(["Projects", "Wells north east", "Evidence"]);
  });
  it("is named by its day, what it belongs to and the time it was filed, never by what the phone called it", () => {
    expect(evidenceName("Distribution Sample Town", "2027-01-20", "2027-01-22T10:15:30.000Z", "IMG_0042.JPG")).toBe("2027-01-20 Distribution Sample Town 101530.jpg");
    expect(evidenceName("Update", "", "2027-01-22T10:15:31.000Z", "scan.pdf")).toBe("2027-01-22 Update 101531.pdf");
  });
  it("goes into the drive under Projects, the project, Evidence, with the folders made once", async () => {
    const drive = pretendDrive();
    const photo = { path: projectPath("Winter appeal"), name: evidenceName("Update", "2027-01-20", "2027-01-22T10:15:30.000Z", "IMG_1.jpg"), mime: "image/jpeg", base64: "SGVsbG8=" };
    const filed = await fileInGoogleDrive(S, KEY, drive.fetch, 1, photo);
    expect(filed).toMatchObject({ value: { name: "2027-01-20 Update 101530.jpg" } });
    expect([...drive.folders.keys()]).toEqual([`${S.driveId}/Projects`, "folder1/Winter appeal", "folder2/Evidence"]);
    await fileInGoogleDrive(S, KEY, drive.fetch, 2, { ...photo, name: evidenceName("Update", "2027-01-20", "2027-01-22T10:15:40.000Z", "IMG_2.jpg") });
    expect(drive.folders.size).toBe(3);
    expect(drive.files).toHaveLength(2);
  });
});
