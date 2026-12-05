# app/draw

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| build-label.ts | the version label shown in the top bar |
| draw.ts | draws the whole shell again from the state: the sign-in, password or console screens until a session is found, otherwise the app, then everything that sits... |
| mapping.ts | the Other sources page (field mapping) |
| menu-scroll.ts | on a phone, where the menu is one row that scrolls sideways, keeps the entry of the page a person is on in view (DECISIONS 542) |
| page-body.ts | picks the page to draw for the page the person is on |
| platform-shell.ts | the platform console's own screen (DECISIONS 336), outside any organisation: a top bar with the account menu (switch organisation, sign out) over the console |
| shell-html.ts | the frame around a page: the side menu (the journey of a gift, collapsible), the top bar with the settings and account menus, the module tabs and the page... |
<!-- files:end -->
