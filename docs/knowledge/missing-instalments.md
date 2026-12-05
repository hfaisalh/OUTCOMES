# What does "Missing instalments" mean, and when is it a false alarm?

**Short answer.** It means a payment number is absent between two that are present, for example 1, 2, 5: instalments 3 and 4 are missing. Either the donor missed those payments, or they were not sent to Amal Platform. Check the plan in the CRM.

**What to do.** Open the gift. The box at the top says what is missing and what to check. If the plan is right as it is, press **I have checked, it is right**. It stays marked as checked until something new turns up.

**Why a number, not a date.** Each system numbers a plan's payments. A hole in the numbers is the clearest sign a payment did not arrive.

**The rule that prevents false alarms.** A hole is only looked for inside one system's own numbering:

- Payments that came through **Salesforce** are numbered by Amal Platform across the whole plan, 1 to the last. They are one run.
- Payments from the **CRM** keep the CRM's numbers. Each CRM plan is its own run, so a plan that carried on under a new CRM number is not compared with the old one.
- A Salesforce run and a CRM run are never compared with each other.

**Two false alarms that were fixed on 04/12/2026.**

1. A plan with Salesforce payments 1 to 8 and CRM payments 27 to 29 was said to be missing 5 to 28. The newest CRM payment had lost its plan number when it joined.
2. A plan made of two Salesforce chains, numbered 1 to 12 as one, was said to be missing 5 to 11. Each chain had been treated as its own run.

**How sure.** Confirmed: built and tested, with both cases as tests.

**Sources.** DECISIONS 86, 397, 484, 497; `modules/04b-commitments/commitments.ts`.
