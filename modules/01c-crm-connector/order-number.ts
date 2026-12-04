/**
 * order-number.ts
 *
 * What it does: finds the CRM's order number on a row of the feed. Another system's copy of the same gift
 * (a Salesforce gift for a website order) is recognised by this number (DECISIONS 386, 499).
 * Who calls it: feed.ts, for every line it reads.
 * Depends on: nothing. Pure rule, no database, no UI.
 */

// --- The rule ---

/**
 * Rule: the order number is the row's own column where the feed has one (the CRM's files call it order_no,
 * its API may call it receipt_no). Where it has neither, the number is inside the order reference:
 * the CRM builds the reference as a site prefix, a hyphen and the order number ("MWFUK-123456"),
 * and sends the order number alone for an order that has no reference ("123456").
 * A reference of any other shape gives no order number.
 */
export function orderNumberOf(row: Record<string, string>): string {
  const own = (row["order_no"] ?? "").trim() || (row["receipt_no"] ?? "").trim();
  if (own !== "") return own.slice(0, 60);
  return orderNumberInReference(row["transaction_ref"] ?? "");
}

/** The order number carried by an order reference: the digits after its last hyphen, or the whole of it when it is digits only. */
export function orderNumberInReference(reference: string): string {
  const found = /^(?:.*-)?(\d+)$/.exec(reference.trim());
  return found ? found[1]!.slice(0, 60) : "";
}
