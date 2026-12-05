# Knowledge base

Short articles on how AMAL Platform, the MWF CRM and Salesforce work and how they connect. Written for two readers: a person on the team, and the help agent that will be built into AMAL Platform later (it will answer from these).

## Rules for an article

1. **One question an article.** Its title is the question a person would ask.
2. **The answer first**, in two or three sentences. Detail after.
3. **Plain words.** Where a system has its own word, give it once in brackets.
4. **Say how sure it is.** "Confirmed" means read in the code, the setup or the data. Anything else says where it came from.
5. **Name the source**: a decision number, a file, or a document in `docs/`.
6. **No personal data.** No donor, no beneficiary, no key, no password. Invented names only.
7. **Keep it current.** When the product changes, the article changes in the same piece of work.

## Articles

| Article | Question it answers |
|---|---|
| [three-systems.md](three-systems.md) | What are the three systems and what is each one for? |
| [words-across-systems.md](words-across-systems.md) | What is this thing called in the CRM, in Salesforce and in AMAL Platform? |
| [recurring-gift-total.md](recurring-gift-total.md) | Why does a recurring gift show one total, and where do its payments come from? |
| [missing-instalments.md](missing-instalments.md) | What does "Missing instalments" mean, and when is it a false alarm? |
| [salesforce-cause-and-project.md](salesforce-cause-and-project.md) | Why did a Salesforce gift show the cause and the project as one name? |
| [gift-held-by-rep.md](gift-held-by-rep.md) | What does "Held by a rep" mean and does it stop the work? |
| [crm-outcomes-api.md](crm-outcomes-api.md) | How does the CRM give gifts to AMAL Platform, and what does it hold back? |
| [beneficiary-remove-and-keep.md](beneficiary-remove-and-keep.md) | What happens when a beneficiary is removed, and can their record be deleted? |
| [governance.md](governance.md) | What is Governance in AMAL Platform, and what do I fill in first? |
| [document-store-google-setup.md](document-store-google-setup.md) | How do we connect AMAL Platform to our Google Drive, so it can file documents? |
| [funder-payment-from-crm.md](funder-payment-from-crm.md) | How does a funder's lump sum become work? |
| [salesforce-code-map.md](salesforce-code-map.md) | What does Salesforce's own code do? |
| [salesforce-donation-intake.md](salesforce-donation-intake.md) | How does a CRM donation get into Salesforce? |
| [salesforce-water-funding.md](salesforce-water-funding.md) | How does Salesforce decide a water pump is funded? |
| [salesforce-what-it-refuses.md](salesforce-what-it-refuses.md) | What will Salesforce refuse to save? |
| [salesforce-reading-notes.md](salesforce-reading-notes.md) | The raw notes: field names, picklist values and rules as read |

To add: one article for each misalignment in [SALESFORCE-MISALIGNMENT-BRIEF.md](../SALESFORCE-MISALIGNMENT-BRIEF.md) as it is confirmed, and one for each screen of AMAL Platform.
