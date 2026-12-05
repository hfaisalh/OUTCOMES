# app/shared

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| api.ts | the page's calls to the OUTCOMES server (modules/00-platform/handlers.ts) |
| ask.ts | asks "are you sure" inside the page, in place of the browser's own box (DECISIONS 466, 480) |
| avatar.ts | draws the small round picture of a person or an organisation (DECISIONS 535): the picture when there is one, otherwise its initials on a colour worked out... |
| chips.ts | a row of filter chips, each with the number behind it (DECISIONS 404) |
| col-resize.ts | lets a person drag the edge of a column heading to make the column wider or narrower (DECISIONS 494), and puts the widths back the next time the list is drawn |
| currency-field.ts | makes any currency box a checked, searchable list (DECISIONS 488) |
| dates.ts | how dates are shown everywhere in OUTCOMES (DECISIONS 120): day, month and year in two digits each, 22/11/26, and 22/11/26 21:21 with a time |
| dialog-focus.ts | the keyboard rules every window shares, in one place (DECISIONS 400): when a window opens, the keyboard moves into it; when it is redrawn and the keyboard... |
| icons.ts | the icon set for items and outcomes (DECISIONS 107): an orphan, a student, a Hifz student, an Aalim, a university student, a small pump, a large pump, a... |
| info.ts | the small "i" button that holds a longer explanation (DECISIONS 485), so a screen shows the fact and keeps the explanation one press away |
| intro.ts | the line under a page's title (DECISIONS 363) |
| level-icons.ts | shows a level of an area of the work (None, View, Edit, Delete; DECISIONS 435) as three small icons, an eye, a pencil and a bin, lit up to the level held,... |
| list-controls.ts | the controls shared by the lists (DECISIONS 214, 215, 217): sorting by a column heading, the funnel that filters a column by its values, the column chooser... |
| list-events.ts | the clicks, changes and keys of the lists' shared tools (DECISIONS 222, 224, 226, 229, 231, 232): sort by a heading, filter by value, choose columns, the... |
| list-frames.ts | gives every list in a page the same frame (DECISIONS 208): the heading row stays in view while the rows scroll inside a framed box, and the box is a white... |
| list-height.ts | makes a long list scroll inside its own frame, from where it starts to the bottom of the screen (DECISIONS 493), so its column headings stay in view and the... |
| menu-icons.ts | the small line icons of the account menu (DECISIONS 535): one beside each item that is not an organisation, so the menu reads like the account menus people... |
| nav-icons.ts | the icons of the side menu and the Settings menu (DECISIONS 349) |
| page-tabs.ts | Purpose: tabs inside a page (Assignment, Allocate), so one table is on screen at a time and nobody scrolls past the others. |
| pages.ts | what the pages share: the View they are given, escaping, small pieces (pickers, metrics), the gift line list with its filters, and a few Data cards |
| people-card.ts | the "Your people" card a partner's or funder's administrator uses to manage its own people (DECISIONS 417, 421): each person with their role, pause or... |
| person-prefs.ts | remembers how each person likes their lists (DECISIONS 494): which columns are hidden, how each list is sorted, how wide each column was dragged, and... |
| picture-file.ts | makes a chosen picture small and square in the browser (DECISIONS 535), so a profile photo or an organisation's mark is a few kilobytes whatever the camera made |
| place-picker.ts | the Area field with place suggestions (DECISIONS 274) |
| popover.ts | the one drop-down panel the lists use for "filter this column by its values" and "choose the columns" (DECISIONS 229) |
| required-mark.ts | the one mark for a field that must be filled: a red star after its label (DECISIONS 538) |
| save-as-new.ts | shows what a save answered in a window's message box |
| site-chip.ts | the small country code chip (GB, US, NO) that shows where a gift came from (DECISIONS 261), so the flow of a gift can be followed by country |
| square-button.ts | the small square icon buttons of a row (DECISIONS 421): pause, resume, reset password and delete |
| sub-tabs.ts | splits a long form into sections shown one at a time, as a row of small tabs above the form (DECISIONS 369) |
| switch.ts | the one on/off switch used everywhere a setting or a mark can be on or off (DECISIONS 285), first for every Priority control, so they look and behave the... |
| symbols.ts | the one set of small icons the lists use for what a gift is and what state it is in (DECISIONS 216) |
| table-tools.ts | gives every list in OUTCOMES the tools the Gifts list has (DECISIONS 222): click a heading to sort, a funnel in a heading to keep only some values, and a... |
| toast.ts | a short message that appears at the bottom of the screen after something is done (DECISIONS 364), such as "Saved." or "3 gifts assigned", and goes by itself... |
| trouble.ts | tells a person, in one line at the top of the screen, when the product cannot do its job for a reason outside the page they are on (DECISIONS 543): the... |
| window-tabs-events.ts | what happens when a person uses the tabs of a pop-up window (DECISIONS 354): a click or an arrow key shows one panel and hides the others, in the page,... |
| window-tabs.ts | the tab strip and the panels inside a pop-up window (the gift details and the beneficiary window, DECISIONS 354), built with the accessible tabs pattern: a... |
| windows.ts | opens and closes the pop-up windows (DECISIONS 225, 220): a window eases in when it opens (not when it is redrawn after a change inside it) and out when it... |
<!-- files:end -->
