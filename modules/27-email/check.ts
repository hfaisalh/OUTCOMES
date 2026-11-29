/**
 * check.ts
 *
 * What it does: reads the mail server settings typed on the Communications page and either cleans them or says in words what is wrong (DECISIONS 357).
 * Who calls it: the server (modules/00-platform/outcomes/outbox-send.ts). Depends on: types.ts. Pure.
 * Data flow: what the page sent in; clean settings, or one sentence, out.
 *
 * Rules:
 * - Rule (safety): the password setting name must start with EMAIL_ and use capitals, digits and underscores, so a setting can never name another secret of the host (the database address, the session secret).
 * - Rule: the server name is a plain host name, never an address with a path, a user name or a port inside it.
 */

import { emptyEmailSettings, providerOf, type EmailSettings } from "./types.js";

const HOST = /^(?=.{1,200}$)[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/;
const SECRET = /^EMAIL_[A-Z0-9_]{1,40}$/;
const TENANT = /^(?:[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}|[A-Za-z0-9]([A-Za-z0-9.-]{0,98}[A-Za-z0-9])?\.[A-Za-z]{2,})$/; // a directory ID or a verified domain such as example.onmicrosoft.com
const CLIENT = /^[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$/;

export function cleanEmailSettings(body: Record<string, unknown>, before: EmailSettings = emptyEmailSettings()): { value: EmailSettings } | { error: string } {
  const host = typeof body["host"] === "string" ? body["host"].trim() : before.host;
  const port = body["port"] === undefined ? before.port : Number(body["port"]);
  const username = typeof body["username"] === "string" ? body["username"].trim() : before.username;
  const secretName = typeof body["secretName"] === "string" ? body["secretName"].trim() : before.secretName;
  const provider = body["provider"] === "graph" || body["provider"] === "smtp" ? body["provider"] : providerOf(before);
  const tenantId = typeof body["tenantId"] === "string" ? body["tenantId"].trim() : before.tenantId ?? "";
  const clientId = typeof body["clientId"] === "string" ? body["clientId"].trim() : before.clientId ?? "";
  const enabled = typeof body["enabled"] === "boolean" ? body["enabled"] : before.enabled;
  const secure = typeof body["secure"] === "boolean" ? body["secure"] : before.secure;
  if (host !== "" && !HOST.test(host)) return { error: "The mail server must be a host name such as smtp.example.com, with no https://, path, user name or port." };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: "The port must be a number from 1 to 65535 (587 is usual, or 465 for a secure connection)." };
  if (/[\r\n\0]/.test(username) || username.length > 200) return { error: "The user name is not valid." };
  if (!SECRET.test(secretName)) return { error: "The password setting name must start with EMAIL_ and use capital letters, digits and underscores, for example EMAIL_PASSWORD." };
  if (tenantId !== "" && !TENANT.test(tenantId)) return { error: "The tenant ID is the Directory (tenant) ID from Azure, a long code with dashes, or your domain such as example.onmicrosoft.com." };
  if (clientId !== "" && !CLIENT.test(clientId)) return { error: "The client ID is the Application (client) ID from Azure, a long code with dashes." };
  if (enabled && provider === "smtp" && (host === "" || username === "")) return { error: "Fill in the mail server and the user name before switching sending on." };
  if (enabled && provider === "graph" && (tenantId === "" || clientId === "")) return { error: "Fill in the tenant ID and the client ID from Azure before switching sending on." };
  return { value: { enabled, provider, host, port, secure, username, secretName, tenantId, clientId } };
}
