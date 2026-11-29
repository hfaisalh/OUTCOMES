/**
 * build-label.ts
 *
 * What it does: the version label shown in the top bar. The build sets it (vite.config.ts); without a build it reads "dev".
 * Who calls it: app/draw/draw.ts, app/draw/shell-html.ts, app/draw/platform-shell.ts.
 * Depends on: the build constant only.
 */

declare const __BUILD_LABEL__: string; // set at build time in vite.config.ts: version, commit and build time

export const buildLabel = (): string => (typeof __BUILD_LABEL__ === "string" ? __BUILD_LABEL__ : "dev");
