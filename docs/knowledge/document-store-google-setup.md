# How do we connect AMAL Platform to our Google Drive, so it can file documents?

**Short answer.** A Google Workspace administrator makes one shared drive and one service account, and adds the service account to that drive. Whoever looks after the hosting puts the service account's key on the host. Then an AMAL Platform administrator pastes the drive's address under Data, Document store, and presses Test.

Written for: the Google Workspace administrator and whoever manages the hosting. It takes about 20 minutes.

## What you are setting up

| Thing | What it is |
|---|---|
| A shared drive | Where the documents live. It belongs to the organisation, not to a person |
| A service account | A robot Google account that AMAL Platform signs in as. It can reach only what it is added to |
| Its key | A small file that proves AMAL Platform is that account. Treat it like a password |

## Part 1. The shared drive (Workspace administrator)

1. In Google Drive, open **Shared drives** and choose **New**. Name it, for example, "AMAL Platform documents".
2. Add only the people who should see every document in it. Keep the list short.
3. Open the drive. Copy its address from the browser. The last part is the drive's ID.
4. Leave it empty. AMAL Platform makes the folders.

It must be a shared drive. A folder in someone's My Drive will not work: a service account has no storage of its own there.

## Part 2. The service account (Workspace administrator)

1. Go to the Google Cloud console and make a project, for example "AMAL Platform document store".
2. In **APIs and services**, switch on the **Google Drive API** for that project.
3. In **IAM and admin, Service accounts**, make a service account, for example "outcomes-store". It needs no project role.
4. Open the service account, go to **Keys**, choose **Add key, Create new key, JSON**. A file downloads. This is the key.
5. Copy the service account's address (it ends in `gserviceaccount.com`).
6. Back in the shared drive, choose **Manage members**, add that address, and make it a **Content manager**.

Give the key file to whoever manages the hosting by a safe route (not by email or chat). Delete your own copy afterwards.

## Part 3. The key on the host (whoever manages the hosting)

1. In the hosting's settings for AMAL Platform, add an environment setting named `DOC_STORE_KEY`.
2. Paste the whole contents of the key file as its value, and save.
3. Redeploy, so the new setting is read.

The name must start with `DOC_STORE`. A second organisation with its own drive uses its own name, such as `DOC_STORE_KEY_2`.

## Part 4. In AMAL Platform (an AMAL Platform administrator)

1. Open **Data**, then **Document store**.
2. It should say **Key found on the host**, and show the service account's address. Check it is the one you added to the drive.
3. Paste the shared drive's address. A master folder inside it is optional.
4. Press **Test the connection**. It only reads; it changes nothing.
5. When it says Connected, switch **Document store on** and Save.

## If the test does not connect

| It says | Do this |
|---|---|
| The key is not on the host | Part 3: check the setting's name, and redeploy |
| Google did not accept the key | The key was not pasted whole, or the service account was deleted. Make a new key |
| The shared drive was not found, or the address has not been added | Part 2, step 6. Check it is a shared drive and not a folder in My Drive |
| It can read but cannot add files | Make the service account a Content manager |
| Google answered another number | Part 2, step 2: switch on the Google Drive API for the project |

## Keeping it safe

- The key is never typed into AMAL Platform, never shown by it, and never written to its logs. AMAL Platform stores only the setting's name.
- The service account reaches only the one shared drive it was added to.
- To cut the connection at once, remove the service account from the drive, or delete its key in the Cloud console.

**How sure.** The steps on the AMAL Platform side are built and tested with a pretend Google. The Google side follows Google's published way of working with service accounts and shared drives, but has not yet been run against MWF's own Workspace: the names of menus in Google's consoles may differ a little.

**Sources.** DECISIONS 520; `modules/37-doc-store/`.
