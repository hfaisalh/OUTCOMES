/**
 * guide-view.ts
 *
 * What it does: draws one guide of the Home page (DECISIONS 328, 359, 451): a wizard with the steps down the side, under a heading for each part, and one step at a time in full, with why it matters, what to have ready, what to do, the words it uses, how it stands now, a button to the page where it is done, and Back and Next. The Set up, Work today and See how it is going doors all use it, so they look and behave the same.
 * Who calls it: app/home/setup-guide.ts, app/home/today-guide.ts and app/home/health-guide.ts. Depends on: GuideStep (setup-steps.ts), esc from app/shared/pages.ts. Pure: a guide and the step shown in, HTML out.
 * Data flow: the step shown is kept in the screen state (app/home/home-events.ts); every mark and count comes from the data on each draw, so nothing here is stored.
 *
 * Rules:
 * - Rule: the rail is a list of real buttons. A mark is a tick with a word (never colour alone), the current step has aria-current, and a count beside a title is read out with it.
 * - Rule: the guide opens on the first step that is not done, and a step id that is not in this guide (left over from another door) is treated as none.
 * - Rule: one clear action per step; Back and Next never lose where you are.
 * - Rule (DECISIONS 451): a word the step uses is explained on the step itself, so a new person never has to look it up.
 */

import { esc } from "../shared/pages";
import type { GuideStep } from "./setup-steps";

export interface Guide {
  id: string; // the door it belongs to
  title: string; // the heading
  lead: string; // one line under the heading, "" for none
  steps: GuideStep[];
  doneWord: string; // the word on a finished step: Done, Clear, Fine
  openWord: string; // the word on an unfinished step: Not done yet, Needs you, Take a look
  summary: (done: number, total: number) => string; // "3 of 8 steps done"
  finished: string; // what to say when every step is done, "" for nothing
  intro?: string; // ready-made HTML shown above the steps, such as the picture of how it works (the Set up guide)
}

export function guideHtml(g: Guide, stepId: string): string {
  const steps = g.steps;
  if (steps.length === 0) return "";
  const firstOpen = steps.findIndex((s) => !s.done);
  const found = steps.findIndex((s) => s.id === stepId);
  const i = found >= 0 ? found : (firstOpen < 0 ? 0 : firstOpen);
  const s = steps[i] as GuideStep;
  const done = steps.filter((x) => x.done).length;
  // Rule (DECISIONS 451): a part's name is shown once, above its first step. The steps stay one numbered list.
  const rail = steps.map((x, k) => `${x.phase && x.phase !== steps[k - 1]?.phase ? `<li class="sg-phase" aria-hidden="true">${esc(x.phase)}</li>` : ""}<li><button type="button" class="sg-tab${k === i ? " on" : ""}${x.done ? " done" : ""}" data-guide="${esc(x.id)}"${k === i ? ' aria-current="step"' : ""}${x.phase ? ` title="${esc(x.phase)}"` : ""}><span class="sg-mark" aria-hidden="true">${x.done ? "✓" : k + 1}</span><span class="sg-t">${esc(x.title)}</span>${x.badge ? `<span class="sg-badge">${esc(x.badge)}</span>` : ""}${x.done ? `<span class="sr-only">${esc(g.doneWord)}</span>` : ""}</button></li>`).join("");
  const ready = s.ready ? `<p class="sg-ready"><b>Have ready:</b> ${esc(s.ready)}</p>` : "";
  const words = s.words?.length ? `<h4>Words on this step</h4><dl class="sg-words">${s.words.map(([w, m]) => `<div><dt>${esc(w)}</dt><dd>${esc(m)}</dd></div>`).join("")}</dl>` : "";
  const finish = done === steps.length && g.finished !== "" ? `<div class="note" role="status">${esc(g.finished)}</div>` : "";
  return `<section class="card sg" id="home-${esc(g.id)}" aria-labelledby="sg-h-${esc(g.id)}"><div class="sg-top"><h2 id="sg-h-${esc(g.id)}">${esc(g.title)}</h2><span class="muted">${esc(g.summary(done, steps.length))}</span>
      <div class="su-bar" role="progressbar" aria-label="${esc(g.title)} progress" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${done}"><i style="width:${Math.round((done / steps.length) * 100)}%"></i></div></div>
    ${g.lead ? `<p class="muted sg-lead">${esc(g.lead)}</p>` : ""}${g.intro ?? ""}${finish}
    <div class="sg-grid"><nav aria-label="${esc(g.title)} steps"><ol class="sg-rail">${rail}</ol></nav>
      <div class="sg-step" role="region" aria-label="${esc(s.title)}"><div class="sg-kicker">${s.phase ? `${esc(s.phase)}, step` : "Step"} ${i + 1} of ${steps.length}${s.done ? ` <span class="pill ready">${esc(g.doneWord)}</span>` : ` <span class="pill">${esc(g.openWord)}</span>`}</div>
        <h3>${esc(s.title)}</h3><p class="sg-why">${esc(s.why)}</p>${ready}
        <h4>What you do</h4><ol class="sg-todo">${s.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>${words}
        <p class="sg-found"><b>Now:</b> ${esc(s.found)}</p>
        <div class="sg-actions"><button type="button" class="primary" data-page="${esc(s.page)}">${esc(s.open)}</button>
          <button type="button" data-guide="${esc((steps[i - 1] ?? s).id)}"${i === 0 ? " disabled" : ""}>Back</button><button type="button" data-guide="${esc((steps[i + 1] ?? s).id)}"${i === steps.length - 1 ? " disabled" : ""}>Next step</button></div></div></div></section>`;
}
