import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { AuditRequest, type AuditResponse } from "./lib/schema.ts";
import { extract } from "./lib/llm.ts";
import { diff, verify } from "./lib/verify.ts";

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

app.disable("x-powered-by");
app.set("trust proxy", true);

// Lightweight in-memory rate limit for POST /api/audit (30 requests/min per IP)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const hits = (rateBuckets.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    res.status(429).json({ error: "Too many audit requests. Please wait a moment and try again." });
    return;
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
  next();
}

app.use(express.json({ limit: "100kb" }));

// Handle malformed JSON request bodies cleanly
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({ error: "Invalid JSON payload." });
    return;
  }
  if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.too.large") {
    res.status(413).json({ error: "Request body is too large." });
    return;
  }
  next(err);
});

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post("/api/audit", checkRateLimit, async (req: Request, res: Response) => {
  const parsed = AuditRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid audit request." });
    return;
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    res.status(503).json({
      error: "The server AI key is not configured yet. Add GEMINI_API_KEY in Secrets and try again.",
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
    res.json(result);
  } catch (err) {
    console.error("POST /api/audit failed:", err instanceof Error ? err.message : err);
    res.status(502).json({ error: "The AI service failed. Please try again." });
  }
});

// Unknown API routes return clean JSON 404
app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ error: "API route not found." });
});

async function startServer() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start BriefReady server:", err);
  process.exit(1);
});
