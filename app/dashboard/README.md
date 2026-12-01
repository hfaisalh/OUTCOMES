# app/dashboard

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| areas-map.ts | puts a real map (Leaflet, with OpenStreetMap tiles) under the Dashboard's "Where beneficiaries are" card (DECISIONS 279) |
| areas-page.ts | draws "Where beneficiaries are" on the Dashboard and the pop-up window that fixes anomalies (DECISIONS 275, 276): how many beneficiaries have a checked... |
| areas-session.ts | what happens in the Dashboard's areas card and its fix window (DECISIONS 275, 276): "Fix anomalies" opens the window, "Find place" searches for the typed... |
| areas-window.ts | the pop-up window that fixes typed areas on the Dashboard (DECISIONS 276), and the project choice of the areas card |
| costs-card.ts | the "Partner costs" card under the staff Dashboard (DECISIONS 280): what partners recorded as spent on running their work, added up by partner and by... |
| dash-charts.ts | the small pieces the Dashboard is made of (DECISIONS 301): a progress ring, a donut with its legend and a table view, a figure tile with an icon, and the icons |
| dashboard-data.ts | gathers, from what the screens already hold (the View), the counts and splits the Dashboard draws (DECISIONS 301): the journey of a gift, the figure tiles... |
| dashboard-page.ts | draws the Dashboard (DECISIONS 301): the journey of a gift from payment to delivered outcome with one fulfilment score and how much is late at each stage,... |
| dashboard-readonly.ts | the Dashboard for a person who may only see dashboards (DECISIONS 379): the same figures, with nothing that leads to a page or a change they may not open |
| flow-open.ts | a click (or Enter, or Space) on a part of the two Dashboard charts opens the Gifts list with only the gifts in that part (DECISIONS 412) |
| line-chart.ts | a line chart for the Dashboard's trends (DECISIONS 304), drawn as SVG with no library: one or more lines over months, with a hairline grid, a value at the... |
| month-bars.ts | draws payments received each month as one straight bar for the month, coloured by benefit in soft blends, with a legend, totals and a table (DECISIONS 406, 408) |
| orders-card.ts | the "Orders won each month" card of the Dashboard: three switches (new recurring, new one-off, ongoing payments), how the last month compares, and the... |
| river-chart.ts | draws the river chart (DECISIONS 406, 408, 411): three columns joined by flowing bands, thick in proportion to the number of gifts or to their value, with a... |
| scatter-chart.ts | "Gift age against stage" on the Dashboard (DECISIONS 311): a scatter of numbers |
| scatter-open.ts | a click (or Enter, or Space) on a bubble of the "Gift age against stage" chart opens the Gifts list with only the gifts counted in that bubble (DECISIONS 312) |
| setup-card.ts | the "Getting started" card at the top of the Dashboard (DECISIONS 296): six steps from an empty organisation to gifts reaching beneficiaries, each ticked... |
| trends-card.ts | the "Is delivery improving?" part of the Dashboard (DECISIONS 304): what changed since last month in five measures, and four monthly charts (the fulfilment... |
| trends-data.ts | builds each gift's dates from what the screens already hold (when it was paid, assigned, answered, allocated, delivered and completed) and hands them to the... |
| trends-session.ts | what happens on the trends part of the Dashboard (DECISIONS 304): choosing 6 or 12 months and choosing a benefit |
<!-- files:end -->
