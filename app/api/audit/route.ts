import { NextResponse } from "next/server";
import { AuditRequest, type AuditResponse } from "../../../lib/schema";
import { extract } from "../../../lib/llm";
import { verify, diff } from "../../../lib/verify";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = AuditRequest.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 });
  const { request, reply, previousItems } = body.data;
  try {
    const out = await extract(request, reply);
    const items = verify(out.items, request, reply);
    const result: AuditResponse = {
      items,
      questions: out.questions.slice(0, 5),
      changes: previousItems ? diff(previousItems, items) : [],
    };
    return NextResponse.json(result);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "The AI service failed. Please try again." }, { status: 502 });
  }
}
