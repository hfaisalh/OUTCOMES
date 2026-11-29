/**
 * communications-email.ts
 *
 * What it does: draws the "Email sending" card of the Communications page (DECISIONS 357): the organisation's mail server, where the password lives on the host, whether sending is on and ready, and a test email.
 * Who calls it: communications-page.ts. Depends on: esc from app/shared/pages.ts and the email settings type. Pure: the host's answer in, HTML out.
 * Data flow: the saved settings and the host's status in; HTML out. Save and the test are handled by communications-events.ts.
 *
 * Rules:
 * - Rule (privacy): the card never asks for the password. It names the host setting (such as EMAIL_PASSWORD) where whoever runs the server puts it, and says whether the host has found it.
 * - Rule: the page says in words whether sending is ready and what is missing, so nobody has to guess why a button is off.
 */

import type { Outbox } from "../../modules/23-outbox/types";
import { emptyEmailSettings } from "../../modules/27-email/types";
import { esc } from "../shared/pages";

export function emailCard(host: Outbox["host"]): string {
  const e = host?.email ?? emptyEmailSettings();
  const status = host?.ready ? `<p class="note" role="status">Ready: messages can be sent by email.</p>`
    : `<p class="note obx-err" role="status">Not ready. ${[!e.enabled ? "Sending is switched off." : "", e.host === "" || e.username === "" ? "The server or user name is empty." : "", e.enabled && host?.secretFound !== true ? `The host has no ${esc(e.secretName)} setting yet.` : ""].filter(Boolean).join(" ")}</p>`;
  return `<div class="card obx-set" id="obx-email"><h2>Email sending</h2>
    <p class="muted">Messages are sent through your own mail server (SMTP), such as the one from your email provider. The password is never typed here: whoever runs the OUTCOMES server adds it to the host as a setting named below, and OUTCOMES reads it from there.</p>
    <div class="obx-fields">
      <label>Mail server<input data-obx-eml="host" type="text" value="${esc(e.host)}" placeholder="smtp.example.com" autocomplete="off"></label>
      <label>Port<input data-obx-eml="port" type="number" min="1" max="65535" value="${e.port}"></label>
      <label>User name<input data-obx-eml="username" type="text" value="${esc(e.username)}" autocomplete="off"></label>
      <label>Password setting on the host<input data-obx-eml="secretName" type="text" value="${esc(e.secretName)}" autocomplete="off"></label>
      <label class="obx-check"><input data-obx-eml="secure" type="checkbox"${e.secure ? " checked" : ""}> Secure connection from the start (port 465). Leave off for port 587.</label>
      <label class="obx-check"><input data-obx-eml="enabled" type="checkbox"${e.enabled ? " checked" : ""}> Sending is switched on</label>
    </div>${status}
    <p><button type="button" data-obx="save-email">Save mail server</button></p>
    <div class="obx-fields"><label>Send a test email to<input data-obx-eml="testTo" type="email" placeholder="you@example.org" autocomplete="off"></label></div>
    <p><button type="button" data-obx="test-email"${host?.ready ? "" : " disabled"}>Send a test email</button></p>
    <p class="muted">The test comes from your first Confirmed sender. Codes for the report page are sent the same way, which makes "A code emailed to the donor" work.</p></div>`;
}
