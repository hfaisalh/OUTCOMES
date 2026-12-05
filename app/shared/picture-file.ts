/**
 * picture-file.ts
 *
 * What it does: makes a chosen picture small and square in the browser (DECISIONS 535), so a profile photo or an organisation's mark is a few kilobytes whatever the camera made.
 * Who calls it: the photo window (app/account/photo-events.ts) and the Profile card of the Organisation page (app/setup/profile-events.ts). Depends on: the browser's canvas, and the size rule in modules/43-pictures.
 * Data flow: a file, or a picture already held as a data URL -> a square picture as a data URL. Nothing is sent from here.
 *
 * Rules:
 * - Rule: a photo of a person fills the square, cut from its middle ("cover"). A logo is kept whole on white with a little room around it ("contain"), so nothing of it is cut by the circle.
 * - Rule: the picture never leaves the browser until the person presses Save.
 */

import { MAX_PICTURE_CHARS, PICTURE_SIZE } from "../../modules/43-pictures/picture";

const load = (src: string): Promise<HTMLImageElement> => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("That file is not a picture this browser can read.")); img.src = src; });
const read = (file: File): Promise<string> => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result ?? "")); r.onerror = () => reject(new Error("The file could not be read.")); r.readAsDataURL(file); });

export async function squareFromSource(src: string, fit: "cover" | "contain"): Promise<string> {
  const img = await load(src), size = PICTURE_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx || img.width === 0 || img.height === 0) throw new Error("That picture could not be made smaller.");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size);
  if (fit === "cover") { const side = Math.min(img.width, img.height); ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size); }
  else { const room = size * 0.84, scale = Math.min(room / img.width, room / img.height), w = img.width * scale, h = img.height * scale; ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h); }
  // WebP where the browser can make it, JPEG otherwise; a second, lighter try if the first is over the limit.
  for (const quality of [0.86, 0.6]) for (const type of ["image/webp", "image/jpeg"]) { const out = canvas.toDataURL(type, quality); if (out.startsWith(`data:${type}`) && out.length <= MAX_PICTURE_CHARS) return out; }
  throw new Error("That picture could not be made small enough. Try another.");
}

export const squareFromFile = async (file: File, fit: "cover" | "contain"): Promise<string> => squareFromSource(await read(file), fit);
