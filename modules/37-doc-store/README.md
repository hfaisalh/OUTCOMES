# 37 Document store

**Purpose:** where an organisation's documents are kept (DECISIONS 520). A document is uploaded in OUTCOMES and filed by OUTCOMES in the organisation's own store, Google Drive first, under one structure. OUTCOMES keeps the facts and a pointer, never the file.

**Built so far (step A):** the settings of the store, the test of the connection, and the filing rules (folder path and file name). **Not built yet:** uploading a document (DOC2), a folder for each partner and funder (DOC3), versions and giving a document to a partner (DOC4).

**Inputs:** the requests `store-save` and `store-test`; the key of the connection from the host, by name.

**Outputs:** the saved settings (`config.docStore`), whether the key is on the host, and the result of a test in words.

**Decisions:** DECISIONS 520.
- The key lives on the host under a name. OUTCOMES stores the name only and never shows or logs the key.
- Google Drive must be a shared drive: a service account has no storage of its own.
- The test only reads.
- A file is named by what it is, its version and its date. Identity documents have a folder of their own.

**How to test:** `npx vitest run modules/37-doc-store`. The tests use an invented key and a pretend Google.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| filing.ts | where a document is filed in the organisation's document store, and what its file is called (DECISIONS 520) |
| google-drive-files.ts | files one document in a Google shared drive (DECISIONS 520, 521): finds or makes each folder of its path, uploads the file under its given name, and moves... |
| google-drive.ts | the Google Drive kind of document store (DECISIONS 520): signs in as the service account whose key is on the host, and tests that the shared drive and the... |
| settings.ts | the settings of an organisation's document store (DECISIONS 520): which kind it is (Google Drive first), the shared drive and master folder OUTCOMES files... |
<!-- files:end -->
