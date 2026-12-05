# Why did a Salesforce gift show the cause and the project as one name?

**Short answer.** Salesforce stores them together. A gift line in Salesforce points to one "Outcome Activity", and the activity's name is the benefit followed by where it goes: "Orphan Sponsorship Aghosh Lahore". AMAL Platform now cuts the name apart: the cause is Orphan Sponsorship and the project is Aghosh Lahore.

**The rule.**

| Salesforce activity | Its benefit | Cause | Project |
|---|---|---|---|
| Orphan Sponsorship Aghosh Lahore | Orphan Sponsorship | Orphan Sponsorship | Aghosh Lahore |
| Orphan Sponsorship Where Most Needed | Orphan Sponsorship | Orphan Sponsorship | none: the gift is general |
| Sadqah General Aid | Sadaqah | Sadqah General Aid | none, not guessed |

The name is cut only when it begins with its benefit's name. Otherwise it is left whole.

**What follows from it.**

- A gift for a named project goes to that project's partners in Assignment.
- The AMAL Platform project must answer to that name: its Original Name, or an alias. If it does not, the gift waits for a person.
- Gifts loaded before 04/12/2026 keep the joined name until the Salesforce files are loaded again.

**Why Salesforce does it.** Salesforce's gift line can hold one activity and nothing else from the catalogue. So the activity has to stand for the whole combination of cause, project, item and segment. This is the root of several misalignments.

**How sure.** The joined name is seen in the exported data. Whether the activity's Program field holds the project cleanly has not been read yet.

**Sources.** DECISIONS 497; `modules/28-salesforce-import/cause-project.ts`; [SALESFORCE-MISALIGNMENT-BRIEF.md](../SALESFORCE-MISALIGNMENT-BRIEF.md) finding 17.
