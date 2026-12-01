# Design ideas for OUTCOMES (and the CRM)

Looked at 01/12/26: the Code and Chill template shop (codeandchill.store, 231 templates, 88 of them dashboards or work apps). Seen through the moving tiles of Accord, Walto, Plotra, Kurato, Rapport, Invelo, Daylo, Zelvo, Olvara, Wynlo and Cohora, then the live previews of Accord, Walto, Kurato and Wynlo (Daylo's asks for a demo password and was not entered). Nothing was bought or downloaded.

**Rule:** we borrow ideas and layouts only. No code, pictures, icons or styles are copied; those are the shop's to sell.

## 1. Patterns worth taking, best first

| # | Pattern (where seen) | What it looks like | Where it fits in OUTCOMES | Effort |
|---|---|---|---|---|
| 1 | **Done message with Undo** (nearly all) | A dark pill at the bottom: "Joined 3 gifts. Undo" | Every answer, assign, allocate, move | Small |
| 2 | **Side panel instead of a window** (Cohora) | A profile slides in from the right; the list stays visible | Gift, donor, beneficiary, partner | Medium |
| 3 | **Stage tracker** (Invelo, Rapport) | Draft, Sent, Viewed, Paid as dots on a line, with dates | Top of the gift and beneficiary windows: Assigned, Confirmed, Allocated, Reported | Small |
| 4 | **Board by stage with a total on each column** (Accord, Olvara, Wynlo) | Cards you drag; the column shows count and money; the target column lights up | Progress: batches by workflow stage. Suits the drag and drop rule | Medium |
| 5 | **Filter chips with counts** (Daylo, Invelo, Wynlo) | "All 12, Late 3, Paused 1" as pills above the list | Gifts, Needs attention, Beneficiaries | Small |
| 6 | **Summary strip, then the list** (Walto, Wynlo) | Four figures that answer "how are we doing", then the rows | Partners, Projects, Outcomes | Small |
| 7 | **Approval cards** (Invelo) | One card per decision: what, why, who, Reject and Approve | Needs attention and releases | Small |
| 8 | **Budget cards with a status word** (Walto) | Each pot: amount of target, bar, "On track / Nearly there / Over" | **Fund buckets:** pump saving up (£120 of £180), project funding pools | Medium |
| 9 | **One timeline for one person** (Kurato) | A year left to right, with cards for payments, visits, reports | Beneficiary profile and donor profile history | Large |
| 10 | **Tick grid for regular things** (Kurato) | Rows are items, columns are months, a tick, cross or clock | Sponsorship payments by month, and reports due by round. Shows a missed payment at a glance | Medium |
| 11 | **Workload grid** (Plotra) | People down, days across, colour for free, full, over | Partner capacity: places filled by month | Medium |
| 12 | **Month calendar with coloured days** (Daylo) | Today, deadlines and done days marked | Reports and renewals due | Medium |

## 2. Charts

| You asked about | Seen | Advice for OUTCOMES |
|---|---|---|
| Two measures in one chart | Invelo: solid line "collected", dashed line "invoiced", one hover box for both | Yes: gifts received against gifts delivered, by month |
| Several amounts in one bar | Wynlo: stacked bar by channel, legend with totals, hover shows the split | Yes: by programme or by country. At most four colours |
| Target line | Rapport: dashed line across the chart | Yes: reports due against reports sent |
| Gauges and scales | Accord: a ticked half dial. Cohora: small rings with a percent | Rings for batch progress. Avoid large dials |
| Maps | Wynlo: countries as equal squares, darker means more, ranked list beside it | Yes: beneficiaries and pumps by country. Simpler and clearer than a drawn map |
| Radar charts | Not seen | Not advised: hard to read and compare |
| River (stream) charts | Not seen | Built as a flow river on the Dashboard at Faisal's request (DECISIONS 406) |
| Fund buckets | Walto budgets and savings goals | Yes, see pattern 8 |

## 3. Look and feel

| Area | What they do well | Our choice |
|---|---|---|
| Colour | One dark ink, one accent, soft tints for status. Few colours | Keep the OUTCOMES blue. Use tints only for status, always with a word |
| Layout | A greeting or title, the figures, then work. Cards line up on one grid | Already close. Make Home show what is due today |
| Icons | One thin line set, same size everywhere | Already so. Keep one set |
| Avatars | Round pictures stacked, "+3" | Initials by default. **No child photograph in a list**: only inside a profile, to people allowed to see it |
| Profiles | Picture or initials, name, three figures, then tabs | Same shape for donor, beneficiary and partner |
| Popups | Short form, two columns, one main button, background blurred | Our windows match. Use them for quick adds only; use the side panel for reading |
| Animation | Figures count up, bars grow, the moved card settles, quick fade between tabs | Under a third of a second, and none when the device asks for less motion |
| Dark mode | Most offer it | Not now |

## 4. Added from the live previews

| Pattern (where) | What it does | Where it fits in OUTCOMES |
|---|---|---|
| **One filter panel** (Accord) | People with pictures, projects as tick boxes, "Overdue / Next 7 days" as one choice, "Clear all" and "Done" at the foot | Gifts, Allocation, Beneficiaries: one Filters button in place of several boxes |
| **Short add window** (Accord) | Two columns, the first box already focused, Cancel and one main button | Our add windows |
| **One bar, two amounts** (Walto) | A single bar split in two with both percentages above | Allocated against unallocated, reported against due |
| **Goal dial with three parts** (Walto) | Saved, this month, to go | A pump or project fund: received, expected this month, still needed |
| **Next up list** (Wynlo) | Today's tasks with a circle to tick and the overdue ones marked | Home, "Work today" |
| **Just in feed** (Wynlo) | Newest orders with initials, place and time | Home or Dashboard: newest gifts |
| **Target card in the side menu** (Wynlo) | "87% there, 4 days left" | Reports due this month |
| **Initials in coloured circles** (Wynlo) | No photographs needed | Donors, partners, beneficiaries in lists |

**Motion, measured on Wynlo:** 0.35 seconds, easing `cubic-bezier(0.22, 1, 0.36, 1)` (quick start, soft landing), and a reduced-motion rule.

## 5. Suggested order

1. Done message with Undo, filter chips with counts, stage tracker (patterns 1, 5, 3). Small, and felt everywhere.
2. Side panel for profiles, and one profile shape (pattern 2).
3. Fund buckets for pumps and projects (pattern 8), once the saving-up decision is made.
4. Sponsorship month grid (pattern 10).
5. Dashboard: received against delivered, stacked by programme, country squares.

## 6. Built

| Batch | Date | What |
|---|---|---|
| 1 | 01/12/26 | Patterns 1, 3 and 5 (DECISIONS 404): Undo on the done message, stage tracker on the gift, chips in Needs attention |
| 1b | 01/12/26 | Colour blends, river chart of how gifts flow, monthly stacked bars (DECISIONS 406) |
