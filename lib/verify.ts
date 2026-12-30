import { CATEGORIES, type Item, type AuditedItem } from "./schema";

const norm = (s: string) =>
  s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
const numbers = (s: string): string[] => s.replace(/,/g, "").match(/\d+(\.\d+)?/g) ?? [];

// Date words ("may" is left out because it is usually a verb).
const dates = (s: string): string[] =>
  s.match(/\b(january|february|march|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow)\b/g) ?? [];

export function verify(items: Item[], request: string, reply = ""): AuditedItem[] {
  const checked: AuditedItem[] = items.map((item) => {
    const quote = item.quote ? norm(item.quote) : "";
    const inReply = quote !== "" && norm(reply).includes(quote);
    const inRequest = quote !== "" && norm(request).includes(quote);
    // No real quote means we cannot trust the item.
    if (item.status === "missing" || (!inReply && !inRequest))
      return { ...item, text: `${item.category.replace(/_/g, " ")}: To be confirmed`, status: "missing", quote: null, source: "to_be_confirmed" };
    // Every number and date word in the text must appear in the quote.
    const facts = (t: string) => [...numbers(t), ...dates(t)];
    const allowed = facts(quote);
    const invented = facts(norm(item.text)).some((f) => !allowed.includes(f));
    return {
      ...item,
      text: invented ? item.quote! : item.text,
      status: invented ? "unclear" : item.status,
      source: inReply ? "client_reply" : "client_request",
    };
  });
  for (const category of CATEGORIES)
    if (!checked.some((i) => i.category === category))
      checked.push({ category, text: `${category.replace(/_/g, " ")}: To be confirmed`, status: "missing", quote: null, source: "to_be_confirmed" });
  return checked;
}

export function diff(before: Item[], after: Item[]): string[] {
  const key = (i: Item) => `${i.category}|${i.status}|${norm(i.text)}`;
  const old = new Set(before.map(key));
  return after.filter((i) => !old.has(key(i))).map((i) => `${i.category}: ${i.text} (${i.status})`);
}
