# What is this thing called in the CRM, in Salesforce and in AMAL Platform?

**Short answer.** The same thing has three names. Use this table to translate. AMAL Platform' own words are the generic ones; the CRM's and Salesforce's words live only in their presets.

| Meaning | CRM | Salesforce | AMAL Platform |
|---|---|---|---|
| A person or body that gives | Donor | Account | Supporter (shown as Donor) |
| One donation | Order (transaction) | Gift Transaction | Transaction |
| One thing bought on a donation | Order line | Gift Transaction Designation | Line. A line that needs feedback is a **work order** (shown as a Gift) |
| What can be bought | Item | Benefit Type | Item, also called a Benefit |
| What the money is for, broadly | Cause | Outcome | Cause |
| Where it goes | Project | Program | Project |
| A price variation of an item | Segment | Program Cohort | Differentiator |
| Several of an item sold as one | Bundle | Outcome Activity (bundle fields) | Bundle quantity |
| A gift that repeats | Subscription | Gift Commitment | Plan (a recurring gift) |
| The fund a gift is booked to | (none) | Gift Designation | Fund |
| Who delivers | (none) | Account, record type Vendor Account | Partner |
| Who receives | (none) | Program Enrollment (not in use) | Beneficiary |
| This gift pays for this child | (none) | Benefit Assignment (not in use) | Allocation |
| A piece of delivery work | (none) | Case (water only) | Work order, then its phases in Progress |
| A group of work handed over together | (none) | Case, record type Water4All Batch | Batch |

**Words that mislead.**

- **Outcome** in Salesforce is the CRM's *cause*. In AMAL Platform an **outcome** is the delivered thing (a pump, a camp), with its own reference such as OUT-0001.
- **Program Cohort** in Salesforce sounds like a group of people. Here it holds a price segment.
- **Program** in Salesforce holds both the CRM's project and the CRM's post (an appeal page).

**How sure.** Confirmed from the ID fields on each Salesforce object and from the CRM's tables.

**Sources.** [SYSTEMS-COMPARISON.md](../SYSTEMS-COMPARISON.md) section 2; [DATA-DICTIONARY.md](../DATA-DICTIONARY.md); DECISIONS 26.
