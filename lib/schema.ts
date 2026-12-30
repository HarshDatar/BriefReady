import { z } from "zod";

export const CATEGORIES = ["pages","features","content","deadline","definition_of_done","responsibilities","budget"] as const;

export const Item = z.object({
  category: z.enum([...CATEGORIES, "constraints"]),
  text: z.string(),
  status: z.enum(["confirmed","unclear","missing"]),
  quote: z.string().nullable(),
});
export const LLMOutput = z.object({
  items: z.array(Item),
  questions: z.array(z.string()).describe("Highest impact first"),
});
export const AuditRequest = z.object({
  request: z.string().trim().min(1, "Paste a client request first.").max(8000, "Request is too long."),
  reply: z.string().trim().max(4000, "Reply is too long.").optional(),
  previousItems: z.array(Item).optional(),
});

export type Item = z.infer<typeof Item>;
export type AuditedItem = Item & { source: "client_request" | "client_reply" | "to_be_confirmed" };
export type AuditResponse = { items: AuditedItem[]; questions: string[]; changes: string[] };
