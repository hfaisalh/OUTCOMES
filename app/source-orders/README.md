# Source orders (screens)

**Purpose:** the screens of Sources and Source orders (DECISIONS 531): work paid from the organisation's own money, tied to no gift. They are two tabs of the Proposals page, and a window for an order.

**Inputs:** the View (`sourceOrders`, `giftProjects`) and the page state in `source-ui.ts`.

**Outputs:** HTML for the two tabs and the windows; requests named `so-*` sent through `outcomeChange`.

**Decisions:** DECISIONS 531. The rules are in `modules/39-source-orders`; nothing here decides anything.

**How to test:** `npx vitest run app/source-orders`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| source-events.ts | the buttons and forms of Sources and Source orders (DECISIONS 531): add, rename and retire a Source; raise, change, approve, copy and remove an order; add... |
| source-order-window.ts | the two windows of a Source order (DECISIONS 531) |
| source-orders-tab.ts | the two Source tabs of the Proposals page (DECISIONS 531) |
| source-ui.ts | the screen state of Source orders (DECISIONS 531): which window is open (an order, or a new order), the order shown, and the last refusal to show inside the... |
<!-- files:end -->
