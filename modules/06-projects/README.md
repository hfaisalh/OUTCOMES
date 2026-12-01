# Module 6: Partners (the code calls them Projects)

## Purpose
On screen this is **Partners** (DECISIONS 68): whoever implements the job of a gift, an institute, a contractor or another charity. The code and folder still say Project.

Where gifts can go (DECISIONS 65). A project is somewhere that sponsors people or things, such as an orphan home. Each project defines its own structure, says who lives at each level and how they are sponsored, and holds the beneficiaries. The beneficiaries are the outcomes of Module 5, each tied to a place in the structure.

## Inputs
Framework templates (Module 2), outcomes and allocations (Module 5), commitments (Module 4b), and the person's requests.

## Outputs
- Projects with their levels and types of beneficiary, and the places (nodes) in them.
- Numbered beneficiaries added to a place.
- A roll-up for every place and project: beneficiaries, units, and how many are sponsored.

## Rules
- A partner defines its own levels (up to 8). The first is the place (a branch or site, and there may be many). The others sit under a level as ways of grouping people inside it (Class, House, School) and are not a chain (DECISIONS 71). A level can be moved while it has no places, and cannot be removed while it is in use.
- A place or group sits at one level, inside a place of the level above (or at the top for the first level). Its profile fields, such as a branch's Location, are free text for now.
- A type of beneficiary (child, teacher, warden) belongs to one level, is grouped by some levels under it, and has one framework. Two types in one partner sharing a framework give a warning, because a gift could land on either.
- Beneficiaries are added with only a name, a number and how they are sponsored (the name is the kind). The place and groups are optional and can come later (DECISIONS 72). When a place is given they are added to a place of the level their type belongs to, in the groups they are in (at most one of each kind, inside that place), as numbered test records (profile fields come later). They take the type's framework.
- A gift's project name is matched to a project by its name or an alias. No match means a general gift.
- A partner's profile is one record with the groups of decision 69. Only the name and the type are required. Types and extra fields are the organisation's own lists. A partner can be active only while its due diligence is approved and in date, and only active partners that deliver a gift's item are offered the gift.
- Nothing is removed while it is in use: a place with places or beneficiaries, a type with beneficiaries.

- A gift's project (the CRM's Project on the line) decides where it can go: a match makes it directed, anything else is general. Projects (what a donor chooses) are separate from partners: a project carries CRM names and the partners that deliver it, and a gift goes to the partners of its project (DECISIONS 76). A name the CRM uses is in one project only. A suggestion is offered for a name that shares a whole word with a project (DECISIONS 67).
- General gifts are spread across places, and a directed gift whose project is full waits for a person (DECISIONS 66).
- The summary per project (beneficiaries, units, sponsored, free, in buffer, waiting, surplus or deficit), suggestions, and placing a gift by hand into a place are pure functions here too.

## Gift projects and clusters (DECISIONS 154 to 162)
Two different things in this module share the word "project", which is confusing and will be renamed:
- **Partner** (called `Project` in `projects.ts`, an older name): who delivers. Profile, benefits it offers, capacity and cost per benefit. Its old Structure tab (levels, types, places) is being replaced by clusters and will be removed once the beneficiary register exists.
- **Gift project** (`GiftProject`): what a donor chooses. A shell: Display Name, Original Name (the CRM's, fixed), the benefits it offers, the partners that deliver it in priority order, and its clusters. Its progress is rolled up from its gifts and outcomes, not stored.
- **Clusters** (`clusters.ts`): the master distribution of a gift project (a school, a university, a home) with sub clusters to any depth. Each has its own name, label, place, status and roles. There is no shared chain of levels. Capacity is set on the master cluster only and shared evenly down as a guide (`evenShare`). Older projects that saved levels are read through `clusterStateOf`.
- Screens: `app/projects/clusters-tab.ts` (the tree with hierarchy lines, and one cluster's details) inside `app/projects/project-form.ts`.

## Not built yet
- Activities (one-offs with stages and reports), profile fields, vendor updates and the vendor portal.

## Files
| File | What it does |
|---|---|
| `projects.ts` | All the rules above as pure functions, and `applyProjectAction`, which the server and the demo both use |
| `projects.test.ts` | Tests and examples on invented data |
| `clusters.ts` | Clusters and sub clusters of a gift project: add, change, remove, the tree for drawing lines, the even share of capacity, and the page requests (pure functions) |
| `clusters.test.ts` | Tests and examples: a university with faculties and departments, a school |
| `readiness.ts` | Whether a benefit is ready to receive gifts (workflow, type and an eligible partner) |

The screens are `app/projects/projects-page.ts` and `app/projects/project-form.ts` (Projects), `app/partners/partners-page.ts`, `app/partners/partner-window.ts` and `app/partners/partner-form.ts` (Partners: profile and structure), `app/beneficiaries/beneficiaries-page.ts` (Beneficiaries) and `app/allocation-page.ts` (Allocation, Place gifts). The server actions are on `/api/outcomes` (Vercel's Hobby plan allows only 12 functions).

## How to test
`npm test`. To try it: Partners, New partner (name and type), Save. Then on its Structure tab add the levels (Branch, then Class and House under it), a type (Child, belongs to Branch, grouped by Class and House, sponsored as shared parts) and a place (Branch 1) with its groups (Class 5A, Rose House). Then on its Beneficiaries tab add 20 to Branch 1 in Class 5A and Rose House.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| allocation-summary.ts | the older allocation summary, placing a gift by hand, and records made before partners existed |
| clusters.ts | the clusters of a project (DECISIONS 152, 158, 161) |
| gift-projects.ts | projects a donor chooses: their CRM names, the partners that deliver them, and making them from gifts |
| institutes.ts | names an institute (a home, a school, a Hifz centre) across projects (DECISIONS 375) |
| model.ts | the shapes of a partner, its levels and places, and the small helpers the project files share |
| partner-profile.ts | a partner's profile: saving it, whether it can take work, its capacity and the sample profile |
| places.ts | the older beneficiary types, the places in a partner's structure, and the numbered records kept in them |
| placing.ts | putting a record in a place or group afterwards, its own ID, and the roll-up of how full each place is |
| projects.ts | projects, the structure each one defines for itself (levels such as Branch, Block, Class), the places in that structure (nodes), the types of beneficiary... |
| readiness.ts | checks that each gift item is connected end to end before Assignment is built on top (DECISIONS 156): it has a workflow, a type, at least one partner that... |
| requests.ts | the one function that applies a request about projects and partners, and removing a partner |
| runner.ts | says which partner runs the place a beneficiary is enrolled in (DECISIONS 373) |
| structure.ts | a partner's own structure: adding partners, matching a CRM name, and its levels |
<!-- files:end -->
