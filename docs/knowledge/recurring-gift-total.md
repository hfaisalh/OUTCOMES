# Why does a recurring gift show one total, and where do its payments come from?

**Short answer.** A recurring gift's payments can reach AMAL Platform through three systems: the CRM, Salesforce, and the old website. AMAL Platform adds them up behind the scenes and shows one figure: every payment the plan has made, counted once. Press the **i** beside Paid to see where they came from.

**How the total is made.**

1. The payments held in AMAL Platform (listed under Payments).
2. Plus the payments found on the old website, when the plan was carried over from it.
3. Less any payment that is in both. A payment held here and dated on or before the old website's last payment is the same payment.

**Example.** 27 payments on the old website up to 02/01/26. 11 held here from 02/01/26. The January payment is in both. Total: 27 + 11 - 1 = **37 payments**, since 02/11/23.

**What the list shows.** Its heading says "Payments held here (11) and 26 earlier, 37 in all", so the list and the total agree. Where payments came through more than one system, each is numbered in the whole plan (27, 28 ... 37).

**The CRM's own number.** The CRM keeps its own count of instalments, which may start again when a plan is carried over. It is never added to anything. The note mentions it only when it differs.

**When nothing was found on the old website** but the CRM numbers the first payment above 1, the CRM's number stands in for the earlier payments, and the note says so.

**Value** follows the same total. It is for reference only: AMAL Platform does not manage money.

**How sure.** Confirmed: this is how AMAL Platform is built and tested.

**Sources.** DECISIONS 484, 268, 269; `modules/04b-commitments/plan-totals.ts`; `app/gifts/gift-totals.ts`.
