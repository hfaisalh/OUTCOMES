/**
 * shared-crm.ts
 *
 * What it does: the shared CRM connection (DECISIONS 502). The group's CRM is one CRM, so its address and keys are kept once, in the
 * platform's own place, and every internal organisation that is set to use them reads through them. No key is typed again.
 * Who calls it: the pick-up (handlers.ts), the connection's requests (crm-connection.ts) and the catalogue read (crm-catalogue.ts).
 * Depends on: store.ts (the shapes), the Internal and External rule (modules/20-platform/org-relations.ts) and the site lock
 * (modules/01c-crm-connector/site-lock.ts). Pure, except usedConfig, which reads the platform's saved setup.
 *
 * Rules:
 * - Rule: only an internal organisation reads the shared connection. One made External afterwards stops reading at once.
 * - Rule: the shared connection sends every site's gifts, so an organisation reads it only with its site lock set. With no sites
 *   listed nothing is read, and the person is told what to set.
 * - Rule: the keys stay locked and in one place. An organisation on the shared connection holds no key of its own, and the screen is
 *   told only that the shared connection is in use.
 * - Rule: nothing here is ever saved back: the organisation's own setup keeps the word "shared", never the address or a key.
 */

import { cleanSites } from "../01c-crm-connector/site-lock.js";
import { relationOf } from "../20-platform/org-relations.js";
import { PLATFORM_ORG } from "./logins.js";
import type { CrmSetting, OrgConfig } from "./store.js";

type Api = Extract<CrmSetting, { kind: "api" }>;
export const sharedOf = (platform: OrgConfig | null | undefined): Api | undefined => (platform?.crm.kind === "api" ? platform.crm : undefined);

/** "" when this organisation may read the shared connection now, else why not, in words a person can act on. */
export function sharedBlock(config: OrgConfig, platform: OrgConfig | null | undefined): string {
  if (relationOf(config.orgRelation) !== "internal") return "Only an internal organisation can use the shared CRM connection.";
  if (!sharedOf(platform)) return "No shared CRM connection is saved yet. An Amal Platform administrator shares one from an internal organisation's connection.";
  if (cleanSites(config.orgProfile?.sites).length === 0) return "Set the CRM sites this organisation takes first (Organisation, Profile). The shared connection carries every country's gifts.";
  return "";
}

/** The setup to connect with: the organisation's own, with the shared address and keys in place of the word "shared". Never saved. */
export function withShared(config: OrgConfig, platform: OrgConfig | null | undefined): OrgConfig {
  if (config.crm.kind !== "shared") return config;
  const shared = sharedOf(platform);
  return sharedBlock(config, platform) === "" && shared ? { ...config, crm: shared } : { ...config, crm: { kind: "none" } };
}

/** As withShared, reading the platform's setup only when it is needed. */
export async function usedConfig(getConfig: (org: string) => Promise<OrgConfig | null>, config: OrgConfig): Promise<OrgConfig> {
  return config.crm.kind === "shared" ? withShared(config, await getConfig(PLATFORM_ORG)) : config;
}
