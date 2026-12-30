import { AuditRequest, type AuditResponse } from "../lib/schema";
import { extract } from "../lib/llm";
import { diff, verify } from "../lib/verify";

type VercelLikeRequest = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};

type VercelLikeResponse = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
};

// Best-effort in-memory rate limit per warm serverless instance (30 req/min per IP)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(req: VercelLikeRequest): boolean {
  const forwarded = req.headers?.["x-forwarded-for"];
  const firstIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === "string"
      ? forwarded.split(",")[0]?.trim()
      : undefined;
  const key = firstIp || req.socket?.remoteAddress || "unknown";
  const now = Date.now();
  const hits = (rateBuckets.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    return true;
  }
  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 500) {
    for (const [bucketKey, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(bucketKey);
      else rateBuckets.set(bucketKey, fresh);
    }
  }
  return false;
}

function parseBody(raw: unknown): unknown {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (isRateLimited(req)) {
    res.status(429).json({ error: "Too many audit requests. Please wait a moment and try again." });
    return;
  }

  const parsed = AuditRequest.safeParse(parseBody(req.body));
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid audit request." });
    return;
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    res.status(503).json({
      error: "The server AI key is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables and redeploy.",
    });
    return;
  }

  const { request, reply, previousItems } = parsed.data;

  try {
    const out = await extract(request, reply ?? "");
    const items = verify(out.items, request, reply ?? "");
    const result: AuditResponse = {
      items,
      questions: out.questions.slice(0, 5),
      changes: previousItems ? diff(previousItems, items) : [],
    };
    res.status(200).json(result);
  } catch (err) {
    console.error("Vercel /api/audit failed:", err instanceof Error ? err.message : err);
    res.status(502).json({ error: "The AI service failed. Please try again." });
  }
}
