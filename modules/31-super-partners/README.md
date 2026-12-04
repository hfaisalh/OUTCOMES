# 31 Super partners

**Purpose:** an organisation can fund another organisation that delivers through its own partners (DECISIONS 436). That organisation is a **super partner**: a partner that runs its own OUTCOMES organisation. Gifts assigned to it are handed over; it accepts them, they become work orders in its own Gifts, and it assigns them to its own partners with everything OUTCOMES offers. It needs no CRM and no catalogue.

**Words:** the **funding organisation** hands gifts over (it is upstream). The **super partner** receives them (downstream). A **link** joins the two: the super partner is a partner in the funding organisation, and the funding organisation is a funder in the super partner's organisation. A chain is several links in a row.

**Inputs:** the links (kept in the platform's own saved setup, `links`), the funding organisation's assignments, answers, work orders, agreed rates and setup, and the requests: `super-make`, `super-request`, `super-accept`, `super-decline` (the link), `cnf-delegate` and `sup-accept` (delegating), `sup-refuse`, and `switch-side`.

**Outputs:** what is waiting for a super partner (`incomingOf`), the lines its work orders are made from (`handoverLines`), and the setup it inherits for the items handed over (`inheritSetup`).

**Rules:**
- The new organisation is Internal or External, chosen in the same window (DECISIONS 501, `modules/20-platform/org-relations.ts`). Only an internal organisation makes an internal one.
- A link can also start from a funder's profile (DECISIONS 503, `modules/00-platform/super-funder.ts`): the funder is given its own organisation, which funds this one.
- A link starts from the partner's profile (DECISIONS 437): the funding organisation gives the partner its own organisation, or asks one that exists, whose administrator accepts. A link only asked for hands nothing over. The platform administrator watches every link and can remove one. Links never make a circle.
- The super partner chooses for each batch: Accept (it delivers the work itself, as an ordinary partner, and nothing leaves the funding organisation) or Delegate (the gifts become work orders in its own organisation, and its answer is marked delegated).
- One sign-in, two views: a person with the same email on both sides switches between the partner's view and its organisation.
- Nothing about a donor crosses. The funding organisation is the supporter of every work order made, and the price is the rate it agreed with the super partner.
- A work order is keyed by the link and the payment it mirrors, so a handover done twice makes nothing twice. Each carries where it came from (`upstream`), so its progress can be reported back.
- A recurring gift stays one plan, with its status, paid count and next due date.
- The super partner inherits the category, workflow and settings of an item only where it has none. After that they are its own to organise.
- The funding organisation does not see the super partner's own partners: the super partner registers them and approves their due diligence. A switch on the link, set only by the platform administrator, is kept for later.

**Not built yet:** progress, the beneficiary and the report flowing back to the funding organisation's gift; later payments, pauses and stops of a recurring gift reaching the super partner; proposals on the transfer; taking a gift back after it was accepted; what the "sees its partners" switch shows.

**How to test:** `npx vitest run modules/31-super-partners modules/00-platform/super-handler.test.ts app/super`. Invented organisations only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| handover.ts | the handover of gifts to a super partner (DECISIONS 436) |
| inherit.ts | gives a super partner's organisation the setup of the items it is handed (DECISIONS 436): the category each item is sorted into, its workflow, and its own... |
| links.ts | the links between organisations for super partners (DECISIONS 436) |
<!-- files:end -->
