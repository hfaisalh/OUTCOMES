# app/proposals

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| arrival-window-session.ts | opens and closes the window of one waiting funder payment (DECISIONS 513) and draws it outside the page, so it eases in once and a redraw does not lose it |
| arrival-window.ts | the window of one funder payment that is waiting (DECISIONS 513): who paid, when, the order and the amount; the proposal OUTCOMES suggests and why; where... |
| arrivals-card.ts | the "Funder payments waiting" list (DECISIONS 505, a list since DECISIONS 513): one line for each gift that arrived from the CRM on a funder's own price... |
| funder-window.ts | a funder's profile (DECISIONS 414, laid out as a profile in DECISIONS 421), in four tabs: Details (name, currency, the other names its payments come from,... |
| proposal-close.ts | the "Close and log" tab of a proposal (DECISIONS 414): closing it (each partner's actual cost and admin charge from its completion report, and what happens... |
| proposal-items.ts | the Items tab of a proposal (DECISIONS 414): its lines (transactional, delivered once; or living, running monthly), what each is worth, how much is... |
| proposal-overview.ts | the Overview tab of a proposal (DECISIONS 414): its name and dates, the funder's approval (send the version, then record the funder's answer, with the... |
| proposal-partners.ts | the Partners tab of a proposal (DECISIONS 414): ask partners to price lines, see their prices side by side against the funder's price, and choose who... |
| proposal-payments.ts | the Payments tab of a proposal (DECISIONS 414): what is agreed, received and still due; the payment terms (what each payment releases, and any milestone... |
| proposal-progress.ts | the Progress tab of a proposal (DECISIONS 414): for each line, what is agreed, released and made into work orders, which partner they are assigned to, and... |
| proposal-window.ts | the proposal window (DECISIONS 414) in six tabs: Overview, Items, Partners, Payments, Progress, and Close and log; and the small window that makes a new... |
| proposals-demo.ts | Proposals in the demo (not signed in, DECISIONS 414): the same pure rules the server runs, applied to the shell state in the browser, including releasing... |
| proposals-events.ts | puts the Proposals windows on the screen and handles their buttons and forms (DECISIONS 414): each one sends one prp-* request (server when signed in, the... |
| proposals-page.ts | the Proposals page (DECISIONS 414, tabs in DECISIONS 421) |
| proposals-ui.ts | the screen state of Proposals (DECISIONS 414): which window is open (a proposal, the funders, or a new proposal), its tab, the funder being looked at, and... |
<!-- files:end -->
