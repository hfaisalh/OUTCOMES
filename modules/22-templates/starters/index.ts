/**
 * index.ts
 *
 * What it does: the library of starter templates (DECISIONS 351): one file for each template, gathered into one list. Together they cover every moment of the flows where a donor hears from the organisation: four reports (a sponsorship that repeats, something delivered once, work in phases, an activity), three notes about payments and renewal (a missed payment, a sponsorship released, a renewal invitation) and two for the end (a feedback request, an invitation to continue giving).
 * Who calls it: templates.ts (adding the starters and resetting one), defaults.ts (which starter a workflow gets) and the Templates page. Depends on: the starter files in this folder. Pure: static text out.
 *
 * Rules:
 * - Rule: the wording is neutral and holds no organisation's name, so any organisation can use it as it is. The organisation's own name is a field.
 * - Rule: one template, one file. Adding a starter is a new file here and one line in the list below.
 * - Rule: a key is never renamed once shipped, because a workflow finds its default by it.
 */

import { activityReport } from "./activity-report.js";
import { deliveredReport } from "./delivered-report.js";
import { feedbackRequest } from "./feedback-request.js";
import { invitationToContinue } from "./invitation-to-continue.js";
import { milestoneReport } from "./milestone-report.js";
import { missedPayment } from "./missed-payment.js";
import { renewalInvitation } from "./renewal-invitation.js";
import { sponsorshipReleased } from "./sponsorship-released.js";
import { sponsorshipReport } from "./sponsorship-report.js";
import type { Starter } from "./types.js";

export type { Starter } from "./types.js";

// In the order a donor meets them: the reports, then the notes about payments, then the end.
export const STARTERS: Starter[] = [sponsorshipReport, deliveredReport, milestoneReport, activityReport, missedPayment, sponsorshipReleased, renewalInvitation, feedbackRequest, invitationToContinue];

export const starterByKey = (key: string): Starter | undefined => STARTERS.find((s) => s.key === key);
